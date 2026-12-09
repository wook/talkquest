import { z } from 'zod';
import { getCurriculum } from '../../content/loader';
import { APP_CONFIG } from '../../domain/game-config';
import type { Attempt, BadgeAward, MissionProgress, ReviewCard, RewardEntry, Stamp } from '../../domain/types';
import { DB_SCHEMA_VERSION, getDB, type DueCompletion, type InventoryItem } from './db';

/**
 * Backup = full learning record as JSON (no raw audio — none is ever stored).
 * Restore: size limit, schemaVersion check, only known fields parsed (unknown keys stripped),
 * duplicates removed by primary key (UUID / rewardKey), summary before apply, one transaction.
 * The file is parsed as data only; nothing in it is executed or rendered as HTML.
 */

const iso = z.string().min(10).max(40);
const slot = z.union([z.string().max(200), z.number(), z.boolean()]);
const slots = z.record(z.string().max(60), slot);

const AttemptZ = z.object({
  id: z.string().min(1).max(80),
  sessionId: z.string().max(80),
  missionId: z.string().max(10),
  variantId: z.string().max(20),
  variantPool: z.enum(['learning', 'checkpoint']),
  turnId: z.string().max(10),
  skillId: z.string().max(60),
  context: z.enum(['mission', 'review', 'practice']),
  contentVersion: z.string().max(60),
  ruleVersion: z.string().max(60),
  createdAtUtc: iso,
  timezone: z.string().max(80),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inputMode: z.enum(['stt', 'typed', 'self_report', 'demo']),
  originalTranscript: z.string().max(500).optional(),
  submittedText: z.string().max(500).optional(),
  transcriptEdited: z.boolean(),
  hintUsed: z.boolean(),
  englishSubtitleUsed: z.boolean(),
  translationUsed: z.boolean(),
  ttsAvailable: z.boolean(),
  technicalError: z.string().max(60).optional(),
  outcome: z.enum(['supported_match', 'supported_mismatch', 'inconclusive', 'repair_request', 'technical_error', 'self_reported']),
  firstSubmission: z.boolean(),
  matchedIntent: z.string().max(60).optional(),
  matchedSlots: slots.optional(),
  evidenceEligible: z.boolean(),
  exposureBeforeAt: iso.nullable(),
  elapsedHoursSinceExposure: z.number().nullable(),
  retentionQualified: z.boolean(),
  dueEventId: z.string().max(120).optional(),
});

const ProgressZ = z.object({
  missionId: z.string().max(10),
  firstCompletedAtUtc: iso,
  firstCompletedLocalDate: z.string().max(10),
  completionDates: z.array(z.string().max(10)).max(5000),
  completions: z.number().int().nonnegative(),
  lastCompletedAtUtc: iso,
  contentVersion: z.string().max(60),
  lastCompletionAssisted: z.boolean(),
  lastSlots: slots.optional(),
  npcId: z.string().max(40).optional(),
});

const CardZ = z.object({
  skillId: z.string().max(60),
  intervalStep: z.number().int().min(0).max(20),
  lastExposureAt: iso,
  dueAt: iso,
  dueEventId: z.string().max(120),
  createdAtUtc: iso,
  lastResult: z.enum(['unassisted_success', 'assisted', 'mismatch', 'neutral']).optional(),
});

const RewardZ = z.object({
  rewardKey: z.string().max(160),
  kind: z.enum(['lesson_first', 'gate_first', 'due_review', 'extra_practice', 'purchase']),
  xp: z.number().int(),
  coins: z.number().int(),
  createdAtUtc: iso,
  localDate: z.string().max(10),
  ref: z.string().max(200).optional(),
});

const BadgeZ = z.object({ id: z.string().max(40), awardedAtUtc: iso });
const StampZ = z.object({ id: z.string().max(120), missionId: z.string().max(10), sessionId: z.string().max(80), createdAtUtc: iso, localDate: z.string().max(10), ruleVersion: z.string().max(60) });
const InventoryZ = z.object({ id: z.string().max(40), purchasedAtUtc: iso, slot: z.number().int().min(0).max(2).nullable(), updatedAtUtc: iso.optional() });
const DueZ = z.object({ dueEventId: z.string().max(120), skillId: z.string().max(60), localDate: z.string().max(10), completedAtUtc: iso });

export const BackupZ = z.object({
  app: z.literal('speakquest'),
  schemaVersion: z.literal(APP_CONFIG.backupSchemaVersion),
  dbSchemaVersion: z.number().int(),
  contentVersion: z.string().max(60),
  ruleVersion: z.string().max(60),
  exportedAtUtc: iso,
  data: z.object({
    attempts: z.array(AttemptZ).max(100_000).default([]),
    progress: z.array(ProgressZ).max(1000).default([]),
    rewards: z.array(RewardZ).max(100_000).default([]),
    cards: z.array(CardZ).max(1000).default([]),
    badges: z.array(BadgeZ).max(100).default([]),
    stamps: z.array(StampZ).max(10_000).default([]),
    inventory: z.array(InventoryZ).max(100).default([]),
    dueCompletions: z.array(DueZ).max(100_000).default([]),
  }),
});

export type Backup = z.infer<typeof BackupZ>;

export interface RestoreSummary {
  counts: Record<keyof Backup['data'], { inFile: number; new: number }>;
  contentVersion: string;
  ruleVersion: string;
  versionNote: string | null;
  exportedAtUtc: string;
}

export async function exportBackup(): Promise<Backup> {
  const db = getDB();
  const c = getCurriculum();
  return {
    app: 'speakquest',
    schemaVersion: APP_CONFIG.backupSchemaVersion,
    dbSchemaVersion: DB_SCHEMA_VERSION,
    contentVersion: c.contentVersion,
    ruleVersion: c.ruleVersion,
    exportedAtUtc: new Date().toISOString(),
    data: {
      attempts: await db.attempts.toArray(),
      progress: await db.progress.toArray(),
      rewards: await db.rewards.toArray(),
      cards: await db.cards.toArray(),
      badges: await db.badges.toArray(),
      stamps: await db.stamps.toArray(),
      inventory: await db.inventory.toArray(),
      dueCompletions: await db.dueCompletions.toArray(),
    },
  };
}

export class BackupError extends Error {}

/** Parse untrusted backup text. Throws BackupError with a Korean message. */
export function parseBackup(text: string, byteLength = new TextEncoder().encode(text).length): Backup {
  if (byteLength > APP_CONFIG.backupMaxBytes) throw new BackupError('파일이 5MiB보다 커요.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('JSON 형식이 아니에요.');
  }
  if (typeof raw === 'object' && raw && (raw as { schemaVersion?: unknown }).schemaVersion !== APP_CONFIG.backupSchemaVersion) {
    throw new BackupError('지원하지 않는 백업 버전이에요.');
  }
  const r = BackupZ.safeParse(raw);
  if (!r.success) throw new BackupError(`백업 내용을 확인하지 못했어요 (${r.error.issues[0]?.path.join('.') ?? ''}).`);
  return r.data;
}

export async function summarizeRestore(b: Backup): Promise<RestoreSummary> {
  const db = getDB();
  const c = getCurriculum();
  const countNew = async <T>(rows: T[], key: (r: T) => string, table: { bulkGet: (keys: string[]) => Promise<(unknown | undefined)[]> }) => {
    const unique = [...new Map(rows.map((r) => [key(r), r])).keys()];
    const existing = await table.bulkGet(unique);
    return { inFile: rows.length, new: existing.filter((x) => x === undefined).length };
  };
  const d = b.data;
  return {
    counts: {
      attempts: await countNew(d.attempts, (r) => r.id, db.attempts),
      progress: await countNew(d.progress, (r) => r.missionId, db.progress),
      rewards: await countNew(d.rewards, (r) => r.rewardKey, db.rewards),
      cards: await countNew(d.cards, (r) => r.skillId, db.cards),
      badges: await countNew(d.badges, (r) => r.id, db.badges),
      stamps: await countNew(d.stamps, (r) => r.id, db.stamps),
      inventory: await countNew(d.inventory, (r) => r.id, db.inventory),
      dueCompletions: await countNew(d.dueCompletions, (r) => r.dueEventId, db.dueCompletions),
    },
    contentVersion: b.contentVersion,
    ruleVersion: b.ruleVersion,
    versionNote:
      b.contentVersion !== c.contentVersion || b.ruleVersion !== c.ruleVersion
        ? `다른 버전(${b.contentVersion} / ${b.ruleVersion})의 기록이에요. 원래 판정 그대로 보존되고 새 규칙으로 다시 판정하지 않아요.`
        : null,
    exportedAtUtc: b.exportedAtUtc,
  };
}

/** Merge into local DB in one transaction. Existing rows win except where newer data is clearly newer. */
export async function applyRestore(b: Backup): Promise<void> {
  const db = getDB();
  const d = b.data;
  await db.transaction('rw', [db.attempts, db.progress, db.rewards, db.cards, db.badges, db.stamps, db.inventory, db.dueCompletions], async () => {
    const addMissing = async <T>(rows: T[], key: (r: T) => string, table: { bulkGet: (k: string[]) => Promise<(T | undefined)[]>; bulkAdd: (r: T[]) => Promise<unknown> }) => {
      const uniq = [...new Map(rows.map((r) => [key(r), r])).values()];
      const existing = await table.bulkGet(uniq.map(key));
      const fresh = uniq.filter((_, i) => existing[i] === undefined);
      if (fresh.length) await table.bulkAdd(fresh);
    };
    await addMissing(d.attempts as Attempt[], (r) => r.id, db.attempts);
    await addMissing(d.rewards as RewardEntry[], (r) => r.rewardKey, db.rewards);
    await addMissing(d.badges as BadgeAward[], (r) => r.id, db.badges);
    await addMissing(d.stamps as Stamp[], (r) => r.id, db.stamps);
    await addMissing(d.dueCompletions as DueCompletion[], (r) => r.dueEventId, db.dueCompletions);
    await addMissing(d.inventory as InventoryItem[], (r) => r.id, db.inventory);
    for (const p of d.progress as MissionProgress[]) {
      const cur = await db.progress.get(p.missionId);
      if (!cur) await db.progress.add(p);
      else {
        const dates = [...new Set([...cur.completionDates, ...p.completionDates])].sort();
        await db.progress.put({
          ...cur,
          firstCompletedAtUtc: cur.firstCompletedAtUtc < p.firstCompletedAtUtc ? cur.firstCompletedAtUtc : p.firstCompletedAtUtc,
          firstCompletedLocalDate: [cur.firstCompletedLocalDate, p.firstCompletedLocalDate].sort()[0]!,
          completionDates: dates,
          completions: Math.max(cur.completions, p.completions, dates.length),
        });
      }
    }
    for (const card of d.cards as ReviewCard[]) {
      const cur = await db.cards.get(card.skillId);
      if (!cur || Date.parse(card.lastExposureAt) > Date.parse(cur.lastExposureAt)) await db.cards.put(card);
    }
  });
}

/**
 * Anonymous statistics export for consenting pilot participants: no transcripts, no nickname,
 * no audio, no device/restore ID. Only a separate random stats ID, local dates, versions, modes, counts.
 */
export async function exportStats(statsId: string) {
  const db = getDB();
  const attempts = await db.attempts.toArray();
  const progress = await db.progress.toArray();
  return {
    app: 'speakquest-stats',
    schemaVersion: APP_CONFIG.statsSchemaVersion,
    statsId,
    exportedLocalDate: new Date().toISOString().slice(0, 10),
    attempts: attempts.map((a) => ({
      localDate: a.localDate,
      contentVersion: a.contentVersion,
      ruleVersion: a.ruleVersion,
      missionId: a.missionId,
      skillId: a.skillId,
      variantPool: a.variantPool,
      context: a.context,
      inputMode: a.inputMode,
      outcome: a.outcome,
      firstSubmission: a.firstSubmission,
      hintUsed: a.hintUsed,
      subtitleUsed: a.englishSubtitleUsed,
      evidenceEligible: a.evidenceEligible,
      retentionQualified: a.retentionQualified,
      technical: a.outcome === 'technical_error',
    })),
    missionCompletions: progress.flatMap((p) => p.completionDates.map((d) => ({ missionId: p.missionId, localDate: d }))),
  };
}
