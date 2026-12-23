import type { ConceptProgress, Scenario } from './types.ts';

export interface RecommendContext {
  now: number;
  progress: Map<string, ConceptProgress>;
  /** scenario ids attempted by this learner (any session) */
  attempted: Set<string>;
  /** families of the last few scenes in this session, newest last */
  recentFamilies: string[];
  /** misconceptions the learner got wrong while saying "확신해요" */
  confidentWrong: Set<string>;
  /** concepts the 초기 진단 found weak (optional) */
  diagnosed?: Set<string>;
}

export const WEIGHTS = { recentWrong: 4, critical: 2, overdue: 1.5, unseenConcept: 2, confidentWrong: 2, diagnosed: 2, recentFamily: 5, attempted: 3 };

/**
 * 우선순위 = 최근 오답 + 핵심 안전 개념 + 복습 예정 시각 초과 + 아직 만나지 않은 개념 − 최근 같은 장면군 노출
 * Explainable rule, no ML (guide §8). Returns the reasons too so they can be logged / shown.
 */
export function scoreScenario(s: Scenario, ctx: RecommendContext): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const states = s.conceptIds.map((c) => ctx.progress.get(c));
  if (states.some((p) => p?.state === 'recheck')) {
    score += WEIGHTS.recentWrong;
    reasons.push('recent_wrong');
  }
  if (s.criticalSafety) {
    score += WEIGHTS.critical;
    reasons.push('critical_safety');
  }
  if (states.some((p) => p?.nextReviewAt != null && p.nextReviewAt <= ctx.now)) {
    score += WEIGHTS.overdue;
    reasons.push('review_due');
  }
  if (states.some((p) => !p)) {
    score += WEIGHTS.unseenConcept;
    reasons.push('unseen_concept');
  }
  if (s.misconceptionId && ctx.confidentWrong.has(s.misconceptionId)) {
    score += WEIGHTS.confidentWrong;
    reasons.push('confident_wrong');
  }
  if (ctx.diagnosed && s.conceptIds.some((c) => ctx.diagnosed!.has(c))) {
    score += WEIGHTS.diagnosed;
    reasons.push('diagnosis_weak');
  }
  if (ctx.recentFamilies.slice(-3).includes(s.familyId)) {
    score -= WEIGHTS.recentFamily;
    reasons.push('recent_family');
  }
  if (ctx.attempted.has(s.id)) {
    score -= WEIGHTS.attempted;
    reasons.push('already_seen');
  }
  return { score, reasons };
}

export function pickNext(candidates: Scenario[], ctx: RecommendContext): Scenario | null {
  let best: Scenario | null = null;
  let bestScore = -Infinity;
  for (const s of candidates) {
    const { score } = scoreScenario(s, ctx);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

/**
 * 재도전 variant: same concept, DIFFERENT scenario family (changed conditions, not just a new car colour).
 * Prefers scenes the learner has not seen yet.
 */
export function pickVariant(all: Scenario[], base: Scenario, attempted: Set<string>): Scenario | null {
  const pool = all.filter((s) => s.status === 'published' && s.familyId !== base.familyId && s.conceptIds.some((c) => base.conceptIds.includes(c)));
  if (!pool.length) return null;
  const fresh = pool.filter((s) => !attempted.has(s.id));
  return (fresh[0] ?? pool[0]) || null;
}
