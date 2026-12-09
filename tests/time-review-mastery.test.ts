import { describe, expect, it } from 'vitest';
import { addLocalDays, elapsedHours, localDateDiff, localDateOf } from '../src/domain/dates';
import { applyReviewResult, classifyForReview, createCard, dueCards, recordExposure } from '../src/domain/review';
import { summarizeSkill, transferStats } from '../src/domain/mastery';
import { finalizeAttempt, type AttemptDraft } from '../src/services/storage/repo';
import type { Attempt } from '../src/domain/types';
import { getCurriculum } from '../src/content/loader';
import { computeBadges, meaningfulDays, welcomeBack } from '../src/domain/badges';
import { initialSpeechState, speechReducer } from '../src/domain/speech-machine';

const cfg = getCurriculum().gameConfig;
const RV = getCurriculum().ruleVersion;

function att(p: Partial<Attempt>): Attempt {
  return {
    id: Math.random().toString(36),
    sessionId: 's',
    missionId: 'M06',
    variantId: 'M06-C1',
    variantPool: 'checkpoint',
    turnId: 't1',
    skillId: 'order_drink',
    context: 'mission',
    contentVersion: 'v',
    ruleVersion: RV,
    createdAtUtc: '2026-12-01T00:00:00.000Z',
    timezone: 'Asia/Seoul',
    localDate: '2026-12-01',
    inputMode: 'stt',
    originalTranscript: 'x',
    submittedText: 'x',
    transcriptEdited: false,
    hintUsed: false,
    englishSubtitleUsed: false,
    translationUsed: false,
    ttsAvailable: true,
    outcome: 'supported_match',
    firstSubmission: true,
    evidenceEligible: true,
    exposureBeforeAt: null,
    elapsedHoursSinceExposure: null,
    retentionQualified: false,
    ...p,
  };
}

describe('dates: local calendar vs elapsed time', () => {
  it('UTC 15:00 is already the next day in Korea', () => {
    expect(localDateOf('2026-12-09T14:59:59Z', 'Asia/Seoul')).toBe('2026-12-09');
    expect(localDateOf('2026-12-09T15:00:00Z', 'Asia/Seoul')).toBe('2026-12-10');
    expect(localDateOf('2026-12-09T15:00:00Z', 'UTC')).toBe('2026-12-09');
    expect(localDateOf('2026-12-10T03:00:00Z', 'America/Los_Angeles')).toBe('2026-12-09');
  });
  it('local midnight boundary and day diff', () => {
    expect(localDateDiff('2026-12-31', '2027-01-01')).toBe(1);
    expect(addLocalDays('2026-12-30', 3)).toBe('2027-01-02');
  });
});

describe('mastery: 2 distinct variants, >=24h and different local date', () => {
  const mk = (variantId: string, at: string, tz = 'Asia/Seoul') => att({ variantId, createdAtUtc: at, localDate: localDateOf(at, tz), timezone: tz });
  it('23h59m apart is not enough; 24h apart on different dates is', () => {
    const a = mk('M06-C1', '2026-12-01T01:00:00.000Z');
    expect(summarizeSkill('order_drink', [a, mk('M10-C1', '2026-12-02T00:59:00.000Z')], RV, cfg).confirmed).toBe(false);
    expect(summarizeSkill('order_drink', [a, mk('M10-C1', '2026-12-02T01:00:00.000Z')], RV, cfg).confirmed).toBe(true);
  });
  it('same variant twice never confirms', () => {
    expect(summarizeSkill('order_drink', [mk('M06-C1', '2026-12-01T01:00:00Z'), mk('M06-C1', '2026-12-05T01:00:00Z')], RV, cfg).confirmed).toBe(false);
  });
  it('>=24h but same local date (different timezone record) is not enough', () => {
    // 2026-12-01 00:30 LA and 2026-12-01 23:45 LA... 23h15m: still <24h; use a 25h gap crossing DST-free zone with same date impossible -> check date rule independently
    const a = att({ variantId: 'M06-C1', createdAtUtc: '2026-12-01T00:00:00Z', localDate: '2026-12-01' });
    const b = att({ variantId: 'M10-C1', createdAtUtc: '2026-12-02T01:00:00Z', localDate: '2026-12-01' }); // traveller: recorded with a far-west timezone
    expect(summarizeSkill('order_drink', [a, b], RV, cfg).confirmed).toBe(false);
  });
  it('text / hint records count as practice only', () => {
    const s = summarizeSkill('order_drink', [att({ inputMode: 'typed', evidenceEligible: false })], RV, cfg);
    expect(s.status).toBe('practicing');
    expect(s.eligibleSuccesses).toBe(0);
  });
  it('recognition errors and unsupported are not learner failures', () => {
    const s = summarizeSkill('order_drink', [att({ outcome: 'technical_error', technicalError: 'network', evidenceEligible: false })], RV, cfg);
    expect(s.totalAttempts).toBe(0);
    expect(s.mismatches).toBe(0);
    expect(s.technical).toBe(1);
  });
  it('records from another rule version are not silently re-scored', () => {
    const old = [att({ ruleVersion: 'phrase-set-0', variantId: 'M06-C1' }), att({ ruleVersion: 'phrase-set-0', variantId: 'M10-C1', createdAtUtc: '2026-12-03T00:00:00Z', localDate: '2026-12-03' })];
    const s = summarizeSkill('order_drink', old, RV, cfg);
    expect(s.confirmed).toBe(false);
    expect(s.otherRuleVersion).toBe(2);
  });
  it('a solved variant is not re-counted in first-try transfer stats', () => {
    const t = transferStats([att({}), att({ createdAtUtc: '2026-12-05T00:00:00Z' })], RV);
    expect(t).toEqual({ firstTrySuccess: 1, firstTries: 1 });
  });
});

describe('retention snapshot (7 days)', () => {
  const draft = (createdAtUtc: string): AttemptDraft => {
    const { evidenceEligible: _a, exposureBeforeAt: _b, elapsedHoursSinceExposure: _c, retentionQualified: _d, ...rest } = att({ createdAtUtc });
    return rest;
  };
  it('reads the exposure BEFORE the current attempt (not 0h)', () => {
    const card = createCard('order_drink', '2026-12-01T00:00:00.000Z', cfg);
    const a = finalizeAttempt(draft('2026-12-08T00:00:00.000Z'), card);
    expect(a.elapsedHoursSinceExposure).toBe(168);
    expect(a.retentionQualified).toBe(true);
    // if exposure were written first (the classic bug), elapsed would be 0
    const after = recordExposure(card, 'order_drink', '2026-12-08T00:00:00.000Z', cfg);
    expect(finalizeAttempt(draft('2026-12-08T00:00:00.000Z'), after).retentionQualified).toBe(false);
  });
  it('7 days minus 1 minute is not retention', () => {
    const card = createCard('order_drink', '2026-12-01T00:00:00.000Z', cfg);
    expect(finalizeAttempt(draft('2026-12-07T23:59:00.000Z'), card).retentionQualified).toBe(false);
  });
  it('a later hint exposure moves the baseline', () => {
    let card = createCard('order_drink', '2026-12-01T00:00:00.000Z', cfg);
    card = recordExposure(card, 'order_drink', '2026-12-05T00:00:00.000Z', cfg);
    const a = finalizeAttempt(draft('2026-12-08T00:00:00.000Z'), card);
    expect(a.elapsedHoursSinceExposure).toBe(72);
    expect(a.retentionQualified).toBe(false);
  });
  it('elapsed hours are UTC differences, independent of timezone', () => {
    expect(elapsedHours('2026-12-01T15:00:00Z', '2026-12-02T15:00:00Z')).toBe(24);
  });
});

describe('review scheduling', () => {
  const t0 = '2026-12-01T00:00:00.000Z';
  it('unassisted success -> next step; hint/mismatch -> short step; inconclusive -> same step', () => {
    const c0 = createCard('greet', t0, cfg);
    expect(c0.dueAt).toBe('2026-12-02T00:00:00.000Z');
    const c1 = applyReviewResult(c0, 'unassisted_success', '2026-12-02T00:00:00.000Z', false, cfg);
    expect(c1.intervalStep).toBe(1);
    expect(c1.dueAt).toBe('2026-12-05T00:00:00.000Z');
    expect(c1.dueEventId).not.toBe(c0.dueEventId);
    const c2 = applyReviewResult(c1, 'mismatch', '2026-12-05T00:00:00.000Z', false, cfg);
    expect(c2.intervalStep).toBe(0);
    const c3 = applyReviewResult(c1, 'neutral', '2026-12-05T00:00:00.000Z', false, cfg);
    expect(c3.intervalStep).toBe(1);
    expect(c3.dueAt).toBe(c1.dueAt);
    const c4 = applyReviewResult(c1, 'neutral', '2026-12-05T00:00:00.000Z', true, cfg);
    expect(c4.lastExposureAt).toBe('2026-12-05T00:00:00.000Z'); // example shown -> exposure refreshed
  });
  it('classify: hint, demo and retries are assisted; technical is neutral', () => {
    const b = { outcome: 'supported_match' as const, hintUsed: false, englishSubtitleUsed: false, translationUsed: false, firstSubmission: true, inputMode: 'stt' as const, technicalError: undefined };
    expect(classifyForReview(b)).toBe('unassisted_success');
    expect(classifyForReview({ ...b, hintUsed: true })).toBe('assisted');
    expect(classifyForReview({ ...b, inputMode: 'demo' })).toBe('assisted');
    expect(classifyForReview({ ...b, outcome: 'technical_error', technicalError: 'network' })).toBe('neutral');
    expect(classifyForReview({ ...b, outcome: 'inconclusive' })).toBe('neutral');
  });
  it('session shows at most 5 due cards, oldest first, overdue without penalty', () => {
    const cards = Array.from({ length: 8 }, (_, i) => ({ ...createCard(`s${i}`, `2026-11-0${i + 1}T00:00:00.000Z`, cfg) }));
    const due = dueCards(cards, '2026-12-09T00:00:00.000Z', cfg.sessionReviewLimit);
    expect(due).toHaveLength(5);
    expect(due[0]!.skillId).toBe('s0');
  });
});

describe('badges', () => {
  it('meaningful days: mission or 3 distinct turns/due cards; visits do not count', () => {
    const days = meaningfulDays({
      attempts: [att({ localDate: '2026-12-01', turnId: 't1' }), att({ localDate: '2026-12-01', turnId: 't2' }), att({ localDate: '2026-12-02', turnId: 't1' })],
      missionCompletions: [],
      dueReviewCompletions: [{ localDate: '2026-12-01', dueEventId: 'x' }],
    });
    expect(days.has('2026-12-01')).toBe(true);
    expect(days.has('2026-12-02')).toBe(false);
  });
  it('weekly rhythm 5 of 7 local dates', () => {
    const mc = ['2026-12-03', '2026-12-04', '2026-12-06', '2026-12-08', '2026-12-09'].map((d) => ({ missionId: 'M01', localDate: d }));
    const b = computeBadges({ attempts: [], missionCompletions: mc, dueReviewCompletions: [], sessionCompletionDates: [], stamps: [], today: '2026-12-09' });
    expect(b.has('weekly_rhythm')).toBe(true);
    const b2 = computeBadges({ attempts: [], missionCompletions: mc.slice(1), dueReviewCompletions: [], sessionCompletionDates: [], stamps: [], today: '2026-12-09' });
    expect(b2.has('weekly_rhythm')).toBe(false);
  });
  it('welcome back after >= 3 inactive days', () => {
    expect(welcomeBack(['2026-12-01', '2026-12-05'], ['2026-12-05'])).toBe(true);
    expect(welcomeBack(['2026-12-01', '2026-12-04'], ['2026-12-04'])).toBe(false);
  });
  it('first voice needs a real STT submission; text does not count', () => {
    const t = computeBadges({ attempts: [att({ inputMode: 'typed' })], missionCompletions: [], dueReviewCompletions: [], sessionCompletionDates: [], stamps: [], today: '2026-12-09' });
    expect(t.has('first_voice')).toBe(false);
    const v = computeBadges({ attempts: [att({ inputMode: 'stt', evidenceEligible: false, outcome: 'inconclusive' })], missionCompletions: [], dueReviewCompletions: [], sessionCompletionDates: [], stamps: [], today: '2026-12-09' });
    expect(v.has('first_voice')).toBe(true);
  });
});

describe('speech state machine', () => {
  it('drops late recognition results from an old token', () => {
    let s = speechReducer(initialSpeechState, { type: 'LISTEN_START', token: 1 });
    s = speechReducer(s, { type: 'NPC_START', token: 2 }); // user moved on
    s = speechReducer(s, { type: 'RESULT', token: 1, transcript: 'Hello' });
    expect(s.phase).toBe('npcSpeaking');
    expect(s.transcript).toBeUndefined();
  });
  it('ignores a duplicate start while listening', () => {
    let s = speechReducer(initialSpeechState, { type: 'LISTEN_START', token: 1 });
    s = speechReducer(s, { type: 'LISTEN_START', token: 2 });
    expect(s.token).toBe(1);
  });
  it('error returns to ready and counts consecutive failures (aborted excluded)', () => {
    let s = speechReducer(initialSpeechState, { type: 'LISTEN_START', token: 1 });
    s = speechReducer(s, { type: 'ERROR', token: 1, code: 'no_speech' });
    expect(s).toMatchObject({ phase: 'ready', consecutiveFailures: 1 });
    s = speechReducer(s, { type: 'LISTEN_START', token: 2 });
    s = speechReducer(s, { type: 'ERROR', token: 2, code: 'aborted' });
    expect(s.consecutiveFailures).toBe(1);
  });
  it('full happy path', () => {
    let s = speechReducer(initialSpeechState, { type: 'NPC_START', token: 1 });
    s = speechReducer(s, { type: 'NPC_END', token: 1 });
    s = speechReducer(s, { type: 'LISTEN_START', token: 2 });
    s = speechReducer(s, { type: 'RESULT', token: 2, transcript: 'Hello' });
    expect(s.phase).toBe('confirming');
    s = speechReducer(s, { type: 'SUBMIT' });
    s = speechReducer(s, { type: 'FEEDBACK' });
    expect(s.phase).toBe('feedback');
  });
});
