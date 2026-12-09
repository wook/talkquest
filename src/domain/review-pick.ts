import type { Curriculum, Mission, Turn, Variant } from '../content/schema';

export interface ReviewItem {
  mission: Mission;
  variant: Variant;
  turn: Turn;
}

/**
 * Choose which authored turn to use for a skill review. Prefers checkpoint variants (answers hidden)
 * from missions the learner has reached, rotating so the same sentence is not always used.
 */
export function pickReviewTurn(c: Curriculum, skillId: string, reachedMissionIds: Set<string>, rotation: number): ReviewItem | null {
  const items: ReviewItem[] = [];
  const fallback: ReviewItem[] = [];
  for (const mission of c.missions) {
    if (!reachedMissionIds.has(mission.id)) continue;
    for (const variant of mission.variants) {
      for (const turn of variant.turns) {
        if (turn.skillId !== skillId) continue;
        (variant.pool === 'checkpoint' ? items : fallback).push({ mission, variant, turn });
      }
    }
  }
  const pool = items.length ? items : fallback;
  if (!pool.length) return null;
  return pool[((rotation % pool.length) + pool.length) % pool.length]!;
}
