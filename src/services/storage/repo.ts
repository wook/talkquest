import { getCurriculum, getMission, getVariant } from '../../content/loader';
import { computeBadges } from '../../domain/badges';
import { elapsedHours } from '../../domain/dates';
import { isEvidenceEligible, isRetentionQualified } from '../../domain/evidence';
import { gateResult, sessionAssisted, type MissionSession } from '../../domain/mission-machine';
import { applyReviewResult, classifyForReview, createCard, recordExposure } from '../../domain/review';
import { explorerTier, extraPracticeKey, missionReward, missionRewardKey, nextExtraSlot, purchaseKey, reviewRewardKey, totals } from '../../domain/rewards';
import type { Attempt, ReviewCard, RewardEntry } from '../../domain/types';
import { getDB, type SpeakQuestDB } from './db';
import { APP_CONFIG } from '../../domain/game-config';

export type AttemptDraft = Omit<Attempt, 'evidenceEligible' | 'exposureBeforeAt' | 'elapsedHoursSinceExposure' | 'retentionQualified'>;

export interface CommitTurnResult {
  attempt: Attempt;
  rewards: RewardEntry[];
  newBadges: string[];
  stampEarned: boolean;
}

function cfg() {
  return getCurriculum().gameConfig;
}

/** Freeze evidence + retention classification against the exposure snapshot read BEFORE this attempt. */
export function finalizeAttempt(draft: AttemptDraft, card: ReviewCard | undefined): Attempt {
  const evidenceEligible = isEvidenceEligible(draft);
  const exposureBeforeAt = card?.lastExposureAt ?? null;
  const elapsed = exposureBeforeAt ? elapsedHours(exposureBeforeAt, draft.createdAtUtc) : null;
  return {
    ...draft,
    evidenceEligible,
    exposureBeforeAt,
    elapsedHoursSinceExposure: elapsed,
    retentionQualified: isRetentionQualified(evidenceEligible, elapsed, cfg().retentionMinElapsedHoursFromLastExposure),
  };
}

async function addRewardOnce(db: SpeakQuestDB, entry: RewardEntry): Promise<RewardEntry | null> {
  // rewardKey is the primary key; inside a rw transaction get+add is atomic, across tabs too.
  const exists = await db.rewards.get(entry.rewardKey);
  if (exists) return null;
  await db.rewards.add(entry);
  return entry;
}

async function refreshBadges(db: SpeakQuestDB, nowIso: string, today: string): Promise<string[]> {
  const [attempts, progress, dues, stamps, sessions, owned] = await Promise.all([
    db.attempts.toArray(),
    db.progress.toArray(),
    db.dueCompletions.toArray(),
    db.stamps.toArray(),
    db.sessions.where('status').equals('completed').toArray(),
    db.badges.toArray(),
  ]);
  const completionDates = [
    ...sessions.map((s) => s.completedLocalDate).filter((x): x is string => !!x),
    ...((await db.meta.get('reviewSessionDates'))?.value as string[] | undefined ?? []),
  ];
  const earned = computeBadges({
    attempts,
    missionCompletions: progress.flatMap((p) => p.completionDates.map((d) => ({ missionId: p.missionId, localDate: d }))),
    dueReviewCompletions: dues.map((d) => ({ localDate: d.localDate, dueEventId: d.dueEventId })),
    sessionCompletionDates: completionDates,
    stamps,
    today,
  });
  const have = new Set(owned.map((b) => b.id));
  const fresh = [...earned].filter((b) => !have.has(b));
  for (const id of fresh) await db.badges.put({ id, awardedAtUtc: nowIso });
  return fresh;
}

export async function recordExposureNow(skillId: string, nowIso: string): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.cards, async () => {
    const card = await db.cards.get(skillId);
    await db.cards.put(recordExposure(card, skillId, nowIso, cfg()));
  });
}

export async function saveSession(session: MissionSession): Promise<void> {
  await getDB().sessions.put(session);
}

export async function getActiveSession(missionId: string): Promise<MissionSession | undefined> {
  const list = await getDB().sessions.where('missionId').equals(missionId).toArray();
  return list.filter((s) => s.status === 'active').sort((a, b) => b.updatedAtUtc.localeCompare(a.updatedAtUtc))[0];
}

export async function abandonSession(id: string): Promise<void> {
  const db = getDB();
  const s = await db.sessions.get(id);
  if (s && s.status === 'active') await db.sessions.put({ ...s, status: 'abandoned' });
}

/**
 * Save one mission-turn attempt, the session state, and (when the session just finished)
 * mission progress, reward ledger, gate stamp and badges — in ONE Dexie transaction.
 */
export async function commitMissionTurn(args: {
  draft: AttemptDraft | null;
  session: MissionSession;
  completeNow: boolean;
  nowIso: string;
  localDate: string;
}): Promise<CommitTurnResult | { attempt: null; rewards: RewardEntry[]; newBadges: string[]; stampEarned: boolean }> {
  const db = getDB();
  const c = getCurriculum();
  return db.transaction('rw', [db.attempts, db.sessions, db.progress, db.rewards, db.cards, db.badges, db.stamps, db.dueCompletions, db.meta], async () => {
    let attempt: Attempt | null = null;
    if (args.draft) {
      const dup = await db.attempts.get(args.draft.id);
      if (dup) return { attempt: dup, rewards: [], newBadges: [], stampEarned: false };
      const card = await db.cards.get(args.draft.skillId);
      attempt = finalizeAttempt(args.draft, card);
      await db.attempts.add(attempt);
      if (attempt.outcome !== 'technical_error' && attempt.outcome !== 'repair_request') {
        // practising the skill is an exposure; written AFTER the snapshot was taken above
        await db.cards.put(card ? recordExposure(card, attempt.skillId, args.nowIso, cfg()) : createCard(attempt.skillId, args.nowIso, cfg()));
      }
    }
    const rewards: RewardEntry[] = [];
    let stampEarned = false;
    let session = args.session;
    const stored = await db.sessions.get(session.id);
    const alreadyCompleted = stored?.status === 'completed';
    if (args.completeNow && !alreadyCompleted) {
      const mission = getMission(session.missionId);
      if (!mission) throw new Error(`unknown mission ${session.missionId}`);
      const lastConv = [...session.stages].reverse().find((s) => s.type === 'conversation');
      const variant = lastConv?.variantId ? getVariant(lastConv.variantId)?.variant : undefined;
      const gate = variant ? gateResult(session, variant) : { stampEarned: false, unmeasuredTurns: 0, requiredTurns: 0 };
      const assisted = sessionAssisted(session);
      session = { ...session, status: 'completed', result: { ...gate, assisted }, updatedAtUtc: args.nowIso, completedLocalDate: args.localDate };
      const prev = await db.progress.get(mission.id);
      const completionDates = [...(prev?.completionDates ?? []), args.localDate];
      const lastSlots = variant ? Object.assign({}, variant.taskValues) : undefined;
      await db.progress.put({
        missionId: mission.id,
        firstCompletedAtUtc: prev?.firstCompletedAtUtc ?? args.nowIso,
        firstCompletedLocalDate: prev?.firstCompletedLocalDate ?? args.localDate,
        completions: (prev?.completions ?? 0) + 1,
        lastCompletedAtUtc: args.nowIso,
        contentVersion: c.contentVersion,
        lastCompletionAssisted: assisted,
        lastSlots,
        npcId: variant?.npcId,
        completionDates,
      });
      const r = missionReward(mission.kind, c.gameConfig);
      const first = await addRewardOnce(db, {
        rewardKey: missionRewardKey(c.courseId, mission.id),
        kind: r.kind,
        xp: r.xp,
        coins: r.coins,
        createdAtUtc: args.nowIso,
        localDate: args.localDate,
        ref: `${session.id}|${c.contentVersion}`,
      });
      if (first) rewards.push(first);
      else {
        // replay of a completed mission = extra practice (2 XP, max 3 per local day)
        const all = await db.rewards.where('localDate').equals(args.localDate).toArray();
        const slot = nextExtraSlot(all, args.localDate, c.gameConfig);
        if (slot !== null) {
          const e = await addRewardOnce(db, {
            rewardKey: extraPracticeKey(args.localDate, slot),
            kind: 'extra_practice',
            xp: c.gameConfig.extraPracticeXp,
            coins: 0,
            createdAtUtc: args.nowIso,
            localDate: args.localDate,
            ref: session.id,
          });
          if (e) rewards.push(e);
        }
      }
      if (mission.kind === 'gate' && gate.stampEarned) {
        const stampId = `${mission.id}:${session.id}`;
        if (!(await db.stamps.get(stampId))) {
          await db.stamps.add({ id: stampId, missionId: mission.id, sessionId: session.id, createdAtUtc: args.nowIso, localDate: args.localDate, ruleVersion: c.ruleVersion });
        }
        stampEarned = true;
      }
    }
    if (!alreadyCompleted) await db.sessions.put(session);
    const newBadges = await refreshBadges(db, args.nowIso, args.localDate);
    return { attempt: attempt as Attempt, rewards, newBadges, stampEarned } as CommitTurnResult;
  });
}

/**
 * Review card answer. Reads the card snapshot, saves the attempt, reschedules the card and grants
 * the due-review reward at most once per dueEventId.
 */
export async function commitReviewAttempt(args: {
  draft: AttemptDraft;
  exampleShown: boolean;
  nowIso: string;
  localDate: string;
  /** the due event the card had when the learner opened it (retries after a miss still complete it) */
  dueEventAtStart: string | null;
}): Promise<{ attempt: Attempt; card: ReviewCard; reward: RewardEntry | null; completedDue: boolean; newBadges: string[] }> {
  const db = getDB();
  const c = getCurriculum();
  return db.transaction('rw', [db.attempts, db.cards, db.rewards, db.dueCompletions, db.badges, db.progress, db.stamps, db.sessions, db.meta], async () => {
    const before = await db.cards.get(args.draft.skillId);
    const attempt = finalizeAttempt({ ...args.draft, dueEventId: args.dueEventAtStart ?? undefined }, before);
    const dup = await db.attempts.get(attempt.id);
    if (dup) return { attempt: dup, card: before!, reward: null, completedDue: false, newBadges: [] };
    await db.attempts.add(attempt);
    const kind = classifyForReview(attempt);
    const base = before ?? createCard(attempt.skillId, args.nowIso, c.gameConfig);
    const card = applyReviewResult(base, kind, args.nowIso, args.exampleShown, c.gameConfig);
    await db.cards.put(card);
    let reward: RewardEntry | null = null;
    let completedDue = false;
    const resolved = attempt.outcome === 'supported_match' || attempt.outcome === 'self_reported';
    const dueId = args.dueEventAtStart;
    if (dueId && resolved) {
      if (!(await db.dueCompletions.get(dueId))) {
        await db.dueCompletions.add({ dueEventId: dueId, skillId: attempt.skillId, localDate: args.localDate, completedAtUtc: args.nowIso });
        completedDue = true;
      }
      reward = await addRewardOnce(db, {
        rewardKey: reviewRewardKey(dueId),
        kind: 'due_review',
        xp: c.gameConfig.dueReviewXp,
        coins: 0,
        createdAtUtc: args.nowIso,
        localDate: args.localDate,
        ref: attempt.id,
      });
    }
    const newBadges = await refreshBadges(db, args.nowIso, args.localDate);
    return { attempt, card, reward, completedDue, newBadges };
  });
}

/** A review session (2~3 min mode or mission recall) finished: counts for the welcome-back badge. */
export async function markReviewSessionComplete(localDate: string, nowIso: string): Promise<string[]> {
  const db = getDB();
  return db.transaction('rw', [db.meta, db.attempts, db.progress, db.dueCompletions, db.stamps, db.sessions, db.badges], async () => {
    const row = await db.meta.get('reviewSessionDates');
    const dates = new Set((row?.value as string[] | undefined) ?? []);
    dates.add(localDate);
    await db.meta.put({ key: 'reviewSessionDates', value: [...dates].sort() });
    return refreshBadges(db, nowIso, localDate);
  });
}

export async function buyDecoration(id: string, nowIso: string, localDate: string): Promise<{ ok: true } | { ok: false; reason: 'owned' | 'coins' | 'tier' | 'unknown' }> {
  const db = getDB();
  const c = getCurriculum();
  const deco = c.decorations.find((d) => d.id === id);
  if (!deco) return { ok: false, reason: 'unknown' };
  const unlockTier = APP_CONFIG.decorationUnlockTier[id] ?? 1;
  return db.transaction('rw', [db.rewards, db.inventory], async () => {
    if (await db.inventory.get(id)) return { ok: false as const, reason: 'owned' as const };
    const all = await db.rewards.toArray();
    const t = totals(all);
    if (explorerTier(t.xp, c.gameConfig) < unlockTier) return { ok: false as const, reason: 'tier' as const };
    if (t.coins < deco.priceCoins) return { ok: false as const, reason: 'coins' as const };
    const added = await addRewardOnce(db, { rewardKey: purchaseKey(id), kind: 'purchase', xp: 0, coins: -deco.priceCoins, createdAtUtc: nowIso, localDate, ref: id });
    if (!added) return { ok: false as const, reason: 'owned' as const };
    const used = new Set((await db.inventory.toArray()).map((i) => i.slot));
    const slot = [0, 1, 2].find((s) => !used.has(s)) ?? null;
    await db.inventory.put({ id, purchasedAtUtc: nowIso, slot, updatedAtUtc: nowIso });
    return { ok: true as const };
  });
}

export async function placeDecoration(id: string, slot: number | null, nowIso = new Date().toISOString()): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.inventory, async () => {
    const item = await db.inventory.get(id);
    if (!item) return;
    if (slot !== null) {
      const occupant = (await db.inventory.toArray()).find((i) => i.slot === slot && i.id !== id);
      if (occupant) await db.inventory.put({ ...occupant, slot: null, updatedAtUtc: nowIso });
    }
    await db.inventory.put({ ...item, slot, updatedAtUtc: nowIso });
  });
}


export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await getDB().meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await getDB().meta.put({ key, value });
}

export async function clearAll(): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
}
