import { describe, expect, it } from 'vitest';
import { computeMastery, DELAYED_RECHECK_MS } from '../shared/license/mastery.ts';
import { scoreScenario, pickVariant } from '../shared/license/recommend.ts';
import type { Evidence } from '../shared/license/types.ts';
import { pack } from './helpers.ts';

const ev = (o: Partial<Evidence>): Evidence => ({ scenarioId: 's', familyId: 'f1', at: 0, actionCorrect: true, reasonCorrect: true, hintUsed: false, afterWrong: false, certainty: 'sure', ...o });

describe('mastery states (guide §8)', () => {
  it('처음 만남 → 연습 중 after one independent correct', () => {
    expect(computeMastery([], 0).state).toBe('new');
    expect(computeMastery([ev({})], 0).state).toBe('practicing');
  });
  it('hint-assisted and right-after-wrong answers are not independent evidence', () => {
    expect(computeMastery([ev({ hintUsed: true })], 0).state).toBe('new');
    expect(computeMastery([ev({ actionCorrect: false, at: 0 }), ev({ afterWrong: true, at: 1 })], 1).state).toBe('new');
  });
  it('최근 오답 → 다시 확인', () => {
    expect(computeMastery([ev({ at: 0 }), ev({ actionCorrect: false, at: 1 })], 1).state).toBe('recheck');
  });
  it('확인 중 needs a second scenario family with a correct reason; same family twice is not enough', () => {
    expect(computeMastery([ev({ familyId: 'f1', at: 0 }), ev({ familyId: 'f1', at: 1 })], 1).state).toBe('practicing');
    expect(computeMastery([ev({ familyId: 'f1', at: 0 }), ev({ familyId: 'f2', at: 1 })], 1).state).toBe('checking');
    expect(computeMastery([ev({ familyId: 'f1', at: 0 }), ev({ familyId: 'f2', at: 1, reasonCorrect: false })], 1).state).toBe('practicing');
  });
  it('"잘 모르겠지만 맞힘" counts for 연습 중 only', () => {
    expect(computeMastery([ev({ familyId: 'f1', certainty: 'unsure' }), ev({ familyId: 'f2', certainty: 'unsure', at: 1 })], 1).state).toBe('practicing');
  });
  it('익숙함 needs 3 independent corrects, 2+ families and a delayed re-check', () => {
    const quick = [ev({ familyId: 'f1', at: 0 }), ev({ familyId: 'f2', at: 1000 }), ev({ familyId: 'f1', at: 2000 })];
    expect(computeMastery(quick, 2000).state).toBe('checking');
    const delayed = [ev({ familyId: 'f1', at: 0 }), ev({ familyId: 'f2', at: 1000 }), ev({ familyId: 'f1', at: DELAYED_RECHECK_MS + 1 })];
    expect(computeMastery(delayed, DELAYED_RECHECK_MS + 1).state).toBe('familiar');
  });
});

describe('recommendation', () => {
  const scs = pack().scenarios;
  it('recent wrong + critical concept outranks a seen family', () => {
    const sc = scs.find((s) => s.id === 'sig-red-right-stopped-clear')!;
    const ctx = { now: 10, progress: new Map([['right_turn_red', { conceptId: 'right_turn_red', state: 'recheck' as const, evidence: [], nextReviewAt: 5, updatedAt: 0 }]]), attempted: new Set<string>(), recentFamilies: [], confidentWrong: new Set<string>() };
    const a = scoreScenario(sc, ctx);
    const b = scoreScenario(sc, { ...ctx, recentFamilies: [sc.familyId] });
    expect(a.reasons).toEqual(expect.arrayContaining(['recent_wrong', 'critical_safety', 'review_due']));
    expect(b.score).toBeLessThan(a.score);
  });
  it('variant for 재도전 shares a concept but comes from a different family', () => {
    const base = scs.find((s) => s.id === 'sig-red-right-moving')!;
    const v = pickVariant(scs, base, new Set([base.id]))!;
    expect(v.familyId).not.toBe(base.familyId);
    expect(v.conceptIds.some((c) => base.conceptIds.includes(c))).toBe(true);
  });
});
