import { addDaysIso } from './dates';
import type { Attempt, ReviewCard, ReviewResultKind } from './types';

export interface ReviewConfig {
  reviewIntervalsDays: number[];
  sessionReviewLimit: number;
}

export function newDueEventId(skillId: string, dueAt: string): string {
  return `${skillId}@${dueAt}`;
}

export function createCard(skillId: string, exposureAt: string, cfg: ReviewConfig): ReviewCard {
  const dueAt = addDaysIso(exposureAt, cfg.reviewIntervalsDays[0] ?? 1);
  return { skillId, intervalStep: 0, lastExposureAt: exposureAt, dueAt, dueEventId: newDueEventId(skillId, dueAt), createdAtUtc: exposureAt };
}

/** A real exposure (answer shown, hint, practice of the skill) moves the interval base. */
export function recordExposure(card: ReviewCard | undefined, skillId: string, at: string, cfg: ReviewConfig): ReviewCard {
  if (!card) return createCard(skillId, at, cfg);
  if (Date.parse(at) <= Date.parse(card.lastExposureAt)) return card;
  const dueAt = addDaysIso(at, cfg.reviewIntervalsDays[card.intervalStep] ?? 1);
  return { ...card, lastExposureAt: at, dueAt, dueEventId: dueAt === card.dueAt ? card.dueEventId : newDueEventId(skillId, dueAt) };
}

/** Classify a review/mission attempt for scheduling (not for evidence). */
export function classifyForReview(a: Pick<Attempt, 'outcome' | 'hintUsed' | 'englishSubtitleUsed' | 'translationUsed' | 'firstSubmission' | 'inputMode' | 'technicalError'>): ReviewResultKind {
  if (a.technicalError || a.outcome === 'technical_error' || a.outcome === 'inconclusive' || a.outcome === 'repair_request') return 'neutral';
  if (a.outcome === 'supported_mismatch') return 'mismatch';
  if (a.outcome === 'self_reported') return 'assisted';
  if (a.outcome === 'supported_match') {
    const assisted = a.hintUsed || a.englishSubtitleUsed || a.translationUsed || !a.firstSubmission || a.inputMode === 'demo';
    return assisted ? 'assisted' : 'unassisted_success';
  }
  return 'neutral';
}

/**
 * successful unassisted -> next step; hint/mismatch -> back to the short step;
 * inconclusive/technical -> same step (exposure still refreshed if an example was really shown).
 */
export function applyReviewResult(card: ReviewCard, kind: ReviewResultKind, now: string, exampleShown: boolean, cfg: ReviewConfig): ReviewCard {
  const max = cfg.reviewIntervalsDays.length - 1;
  let step = card.intervalStep;
  let exposed = exampleShown;
  if (kind === 'unassisted_success') {
    step = Math.min(step + 1, max);
    exposed = true;
  } else if (kind === 'assisted' || kind === 'mismatch') {
    step = 0;
    exposed = true;
  }
  if (!exposed) return { ...card, lastResult: kind };
  const dueAt = addDaysIso(now, cfg.reviewIntervalsDays[step] ?? 1);
  return {
    ...card,
    intervalStep: step,
    lastExposureAt: now,
    dueAt,
    dueEventId: dueAt === card.dueAt ? card.dueEventId : newDueEventId(card.skillId, dueAt),
    lastResult: kind,
  };
}

export function dueCards(cards: ReviewCard[], nowIso: string, limit: number): ReviewCard[] {
  const now = Date.parse(nowIso);
  return cards
    .filter((c) => Date.parse(c.dueAt) <= now)
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))
    .slice(0, limit);
}

export function countDue(cards: ReviewCard[], nowIso: string): number {
  const now = Date.parse(nowIso);
  return cards.filter((c) => Date.parse(c.dueAt) <= now).length;
}
