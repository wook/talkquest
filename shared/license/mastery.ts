import type { Evidence, MasteryState } from './types.ts';

/** Minimum gap for a "delayed" re-check that counts toward 익숙함. */
export const DELAYED_RECHECK_MS = 5 * 60 * 1000;
const REVIEW_AFTER: Record<MasteryState, number> = {
  new: 0,
  practicing: 5 * 60 * 1000,
  checking: 20 * 60 * 1000,
  familiar: 60 * 60 * 1000,
  recheck: 5 * 60 * 1000,
};

/** 약점 정비소 복습 간격: +5분 / +20분 / +60분 (같은 학습 흐름 안에서) */
export const REVIEW_STEP_LABEL: Record<MasteryState, string> = {
  new: '',
  practicing: '+5분 확인',
  checking: '+20분 확인',
  familiar: '+60분 확인',
  recheck: '+5분 다시 확인',
};
export const REVIEW_AFTER_MS = REVIEW_AFTER;

/**
 * Independent evidence = no hint, not "the right answer pressed right after a wrong one".
 * A correct answer given with "잘 모르겠어요" counts for 연습 중 but not toward 확인 중 / 익숙함.
 */
export const isIndependent = (e: Evidence) => e.actionCorrect && !e.hintUsed && !e.afterWrong;

/**
 * Mastery rules (guide §8). These are product design rules, not a certification of driving ability.
 *  처음 만남  saw the concept
 *  연습 중    one independent correct
 *  확인 중    independent correct with a correct reason in a second scenario family
 *  익숙함     3+ independent corrects across 2+ families incl. a delayed re-check
 *  다시 확인  most recent attempt wrong (or a confident wrong)
 */
export function computeMastery(evidence: Evidence[], now: number): { state: MasteryState; nextReviewAt: number | null } {
  if (evidence.length === 0) return { state: 'new', nextReviewAt: null };
  const sorted = [...evidence].sort((a, b) => a.at - b.at);
  const last = sorted[sorted.length - 1]!;
  if (!last.actionCorrect) return { state: 'recheck', nextReviewAt: now + REVIEW_AFTER.recheck };

  const indep = sorted.filter(isIndependent);
  const solid = indep.filter((e) => e.certainty === 'sure' && e.reasonCorrect);
  const families = new Set(solid.map((e) => e.familyId));
  let state: MasteryState = 'new';
  if (indep.length >= 1) state = 'practicing';
  if (solid.length >= 2 && families.size >= 2) state = 'checking';
  const first = solid[0];
  const delayed = first ? solid.some((e) => e.at - first.at >= DELAYED_RECHECK_MS) : false;
  if (solid.length >= 3 && families.size >= 2 && delayed) state = 'familiar';
  return { state, nextReviewAt: state === 'new' ? null : now + REVIEW_AFTER[state] };
}
