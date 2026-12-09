import type { RewardEntry } from './types';

export interface EconomyConfig {
  lessonXp: number;
  lessonCoins: number;
  gateXp: number;
  gateCoins: number;
  dueReviewXp: number;
  extraPracticeXp: number;
  extraPracticeDailyRewardLimit: number;
  explorerTierXpStep: number;
}

/**
 * First completion is keyed per course+mission (not per content version) so a content
 * update never re-grants XP; the contentVersion is stored on the entry. Lesson and gate
 * rewards share the key, so they are mutually exclusive.
 */
export const missionRewardKey = (courseId: string, missionId: string) => `first-complete:${courseId}:${missionId}`;
export const reviewRewardKey = (dueEventId: string) => `due-review:${dueEventId}`;
export const extraPracticeKey = (localDate: string, slot: number) => `extra:${localDate}:${slot}`;
export const purchaseKey = (decorationId: string) => `purchase:${decorationId}`;

export function missionReward(kind: 'lesson' | 'gate', cfg: EconomyConfig): { kind: RewardEntry['kind']; xp: number; coins: number } {
  return kind === 'gate'
    ? { kind: 'gate_first', xp: cfg.gateXp, coins: cfg.gateCoins }
    : { kind: 'lesson_first', xp: cfg.lessonXp, coins: cfg.lessonCoins };
}

/** next free extra-practice slot for a local date, or null when today's limit is reached */
export function nextExtraSlot(entries: RewardEntry[], localDate: string, cfg: EconomyConfig): number | null {
  const used = new Set(entries.filter((e) => e.kind === 'extra_practice' && e.localDate === localDate).map((e) => e.rewardKey));
  for (let i = 1; i <= cfg.extraPracticeDailyRewardLimit; i++) if (!used.has(extraPracticeKey(localDate, i))) return i;
  return null;
}

export function totals(entries: RewardEntry[]): { xp: number; coins: number } {
  let xp = 0;
  let coins = 0;
  for (const e of entries) {
    xp += e.xp;
    coins += e.coins;
  }
  return { xp, coins };
}

/** 탐험 등급: starts at 1, +1 per explorerTierXpStep XP. Used only for decoration unlocks. */
export function explorerTier(xp: number, cfg: Pick<EconomyConfig, 'explorerTierXpStep'>): number {
  return 1 + Math.floor(Math.max(0, xp) / cfg.explorerTierXpStep);
}
