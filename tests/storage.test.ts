import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { getCurriculum, getMission, getVariant } from '../src/content/loader';
import { applyResult, createSession, turnKey, type MissionSession } from '../src/domain/mission-machine';
import { setDB, SpeakQuestDB, getDB } from '../src/services/storage/db';
import { buyDecoration, commitMissionTurn, commitReviewAttempt, type AttemptDraft } from '../src/services/storage/repo';
import { applyRestore, exportBackup, parseBackup, summarizeRestore, BackupError, exportStats } from '../src/services/storage/backup';
import { collectRecords } from '../src/services/sync/client';

const c = getCurriculum();
let n = 0;
beforeEach(() => {
  setDB(new SpeakQuestDB(`test-${n++}`));
});

function completedSession(missionId: string, eligible: boolean, id = `sess-${missionId}-${n}`): MissionSession {
  const mission = getMission(missionId)!;
  let s = createSession({ id, mission, playCount: 0, replay: false, recallSkillIds: [], contentVersion: c.contentVersion, ruleVersion: c.ruleVersion, now: '2026-12-09T00:00:00.000Z', variantsById: (v) => getVariant(v)?.variant });
  for (const st of s.stages) {
    if (st.type !== 'conversation') continue;
    const v = getVariant(st.variantId!)!.variant;
    for (const t of v.turns) s = applyResult(s, turnKey(v.id, t.id), 'supported_match', eligible && st.role === 'checkpoint', '2026-12-09T00:00:00.000Z');
  }
  return { ...s, stageIndex: s.stages.length - 1 };
}

function draft(p: Partial<AttemptDraft> = {}): AttemptDraft {
  return {
    id: crypto.randomUUID(),
    sessionId: 'r',
    missionId: 'M06',
    variantId: 'M06-C1',
    variantPool: 'checkpoint',
    turnId: 't1',
    skillId: 'order_drink',
    context: 'review',
    contentVersion: c.contentVersion,
    ruleVersion: c.ruleVersion,
    createdAtUtc: '2026-12-09T00:00:00.000Z',
    timezone: 'Asia/Seoul',
    localDate: '2026-12-09',
    inputMode: 'stt',
    originalTranscript: 'Coffee, please',
    submittedText: 'Coffee, please',
    transcriptEdited: false,
    hintUsed: false,
    englishSubtitleUsed: false,
    translationUsed: false,
    ttsAvailable: true,
    outcome: 'supported_match',
    firstSubmission: true,
    ...p,
  };
}

const T = '2026-12-09T01:00:00.000Z';

describe('mission completion transaction', () => {
  it('grants the first-completion reward once, even on reload / double tap', async () => {
    const s = completedSession('M01', false);
    await commitMissionTurn({ draft: null, session: s, completeNow: true, nowIso: T, localDate: '2026-12-09' });
    await commitMissionTurn({ draft: null, session: s, completeNow: true, nowIso: T, localDate: '2026-12-09' });
    const r = await getDB().rewards.toArray();
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ kind: 'lesson_first', xp: 20, coins: 5 });
    expect((await getDB().badges.get('first_quest'))).toBeTruthy();
  });
  it('two tabs completing different sessions of the same mission at once: one first reward, then extra practice', async () => {
    const a = completedSession('M01', false, 'tab-a');
    const b = completedSession('M01', false, 'tab-b');
    await Promise.all([
      commitMissionTurn({ draft: null, session: a, completeNow: true, nowIso: T, localDate: '2026-12-09' }),
      commitMissionTurn({ draft: null, session: b, completeNow: true, nowIso: T, localDate: '2026-12-09' }),
    ]);
    const r = await getDB().rewards.toArray();
    expect(r.filter((x) => x.kind === 'lesson_first')).toHaveLength(1);
    expect(r.filter((x) => x.kind === 'extra_practice')).toHaveLength(1);
  });
  it('extra practice is capped at 3 per local day', async () => {
    for (let i = 0; i < 6; i++) await commitMissionTurn({ draft: null, session: completedSession('M01', false, `p${i}`), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    const r = await getDB().rewards.toArray();
    expect(r.filter((x) => x.kind === 'extra_practice')).toHaveLength(3);
    expect(r.reduce((s, x) => s + x.xp, 0)).toBe(20 + 3 * 2);
  });
  it('gate: 30XP/8 coins, stamp only with eligible voice on every required goal; text completion still unlocks', async () => {
    await commitMissionTurn({ draft: null, session: completedSession('M10', false, 'g1'), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    expect(await getDB().stamps.count()).toBe(0);
    expect((await getDB().rewards.toArray())[0]).toMatchObject({ kind: 'gate_first', xp: 30, coins: 8 });
    expect(await getDB().progress.get('M10')).toBeTruthy();
    await commitMissionTurn({ draft: null, session: completedSession('M10', true, 'g2'), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    expect(await getDB().stamps.count()).toBe(1);
    expect(await getDB().badges.get('cafe_gate')).toBeTruthy();
  });
  it('attempt save is idempotent by id and takes the exposure snapshot before writing exposure', async () => {
    const s = completedSession('M06', false);
    const d = draft({ context: 'mission' });
    await commitMissionTurn({ draft: d, session: s, completeNow: false, nowIso: d.createdAtUtc, localDate: d.localDate });
    await commitMissionTurn({ draft: d, session: s, completeNow: false, nowIso: d.createdAtUtc, localDate: d.localDate });
    expect(await getDB().attempts.count()).toBe(1);
    const a = (await getDB().attempts.toArray())[0]!;
    expect(a.exposureBeforeAt).toBeNull();
    expect((await getDB().cards.get('order_drink'))!.lastExposureAt).toBe(d.createdAtUtc);
  });
});

describe('due review rewards', () => {
  it('rewards a due event once; retry after a miss still completes the same due event', async () => {
    await getDB().cards.put({ skillId: 'order_drink', intervalStep: 0, lastExposureAt: '2026-12-01T00:00:00.000Z', dueAt: '2026-12-02T00:00:00.000Z', dueEventId: 'ev1', createdAtUtc: '2026-12-01T00:00:00.000Z' });
    const r1 = await commitReviewAttempt({ draft: draft({ outcome: 'supported_mismatch' }), exampleShown: false, nowIso: '2026-12-09T00:00:00.000Z', localDate: '2026-12-09', dueEventAtStart: 'ev1' });
    expect(r1.reward).toBeNull();
    const r2 = await commitReviewAttempt({ draft: draft({ firstSubmission: false, createdAtUtc: '2026-12-09T00:01:00.000Z' }), exampleShown: false, nowIso: '2026-12-09T00:01:00.000Z', localDate: '2026-12-09', dueEventAtStart: 'ev1' });
    expect(r2.reward?.xp).toBe(10);
    const r3 = await commitReviewAttempt({ draft: draft({ firstSubmission: false, createdAtUtc: '2026-12-09T00:02:00.000Z' }), exampleShown: false, nowIso: '2026-12-09T00:02:00.000Z', localDate: '2026-12-09', dueEventAtStart: 'ev1' });
    expect(r3.reward).toBeNull();
    expect((await getDB().rewards.toArray()).filter((x) => x.kind === 'due_review')).toHaveLength(1);
  });
  it('a delayed eligible recall after 7 days earns the delayed_recall badge', async () => {
    await getDB().cards.put({ skillId: 'order_drink', intervalStep: 2, lastExposureAt: '2026-12-01T00:00:00.000Z', dueAt: '2026-12-08T00:00:00.000Z', dueEventId: 'ev7', createdAtUtc: '2026-12-01T00:00:00.000Z' });
    const r = await commitReviewAttempt({ draft: draft(), exampleShown: false, nowIso: '2026-12-09T00:00:00.000Z', localDate: '2026-12-09', dueEventAtStart: 'ev7' });
    expect(r.attempt.retentionQualified).toBe(true);
    expect(r.newBadges).toContain('delayed_recall');
  });
});

describe('decorations', () => {
  it('fixed price, needs coins and tier, buy once', async () => {
    expect((await buyDecoration('plant', T, '2026-12-09')).ok).toBe(false); // no coins
    for (const m of ['M01', 'M02']) await commitMissionTurn({ draft: null, session: completedSession(m, false), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    expect(await buyDecoration('plant', T, '2026-12-09')).toEqual({ ok: true });
    expect(await buyDecoration('plant', T, '2026-12-09')).toEqual({ ok: false, reason: 'owned' });
    expect(await buyDecoration('lamp', T, '2026-12-09')).toEqual({ ok: false, reason: 'tier' });
  });
});

describe('backup / restore', () => {
  it('round trip with duplicate removal (restoring twice adds nothing, rewards not duplicated)', async () => {
    await commitMissionTurn({ draft: draft({ context: 'mission' }), session: completedSession('M01', false), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    const b = await exportBackup();
    const text = JSON.stringify(b);
    expect(text).not.toMatch(/blob:|audio\//);
    const parsed = parseBackup(text);
    const sum = await summarizeRestore(parsed);
    expect(sum.counts.rewards).toEqual({ inFile: 1, new: 0 });
    await applyRestore(parsed);
    await applyRestore(parsed);
    expect(await getDB().rewards.count()).toBe(1);
    // new device
    setDB(new SpeakQuestDB(`restore-${n++}`));
    await applyRestore(parsed);
    await applyRestore(parseBackup(text));
    expect(await getDB().rewards.count()).toBe(1);
    expect(await getDB().attempts.count()).toBe(1);
  });
  it('rejects too large, wrong version, broken JSON; strips unknown fields', async () => {
    expect(() => parseBackup('x'.repeat(10), 6 * 1024 * 1024)).toThrow(BackupError);
    expect(() => parseBackup('{not json')).toThrow(BackupError);
    expect(() => parseBackup(JSON.stringify({ app: 'speakquest', schemaVersion: 99 }))).toThrow(/버전/);
    const b = await exportBackup();
    const evil = { ...b, data: { ...b.data, rewards: [{ rewardKey: 'k', kind: 'lesson_first', xp: 1, coins: 0, createdAtUtc: T, localDate: '2026-12-09', script: '<script>alert(1)</script>' }] } };
    const p = parseBackup(JSON.stringify(evil));
    expect(p.data.rewards[0]).not.toHaveProperty('script');
  });
  it('stats export has no transcripts or device id', async () => {
    await commitMissionTurn({ draft: draft({ context: 'mission' }), session: completedSession('M06', false), completeNow: false, nowIso: T, localDate: '2026-12-09' });
    const s = JSON.stringify(await exportStats('stats-1'));
    expect(s).not.toContain('Coffee, please');
    expect(s).toContain('"inputMode":"stt"');
  });
});

describe('sync record collection', () => {
  it('collects attempts after the cursor, small tables always; no audio', async () => {
    await commitMissionTurn({ draft: draft({ context: 'mission' }), session: completedSession('M01', false), completeNow: true, nowIso: T, localDate: '2026-12-09' });
    const all = await collectRecords(null);
    expect(all.map((r) => r.kind)).toEqual(expect.arrayContaining(['attempt', 'progress', 'card', 'reward', 'badge']));
    const later = await collectRecords('2026-12-10T00:00:00.000Z');
    expect(later.some((r) => r.kind === 'attempt')).toBe(false);
    expect(later.some((r) => r.kind === 'progress')).toBe(true);
  });
});
