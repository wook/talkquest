import { getCurriculum, orderedMissions } from '../content/loader';
import type { Mission } from '../content/schema';
import { meaningfulDays } from '../domain/badges';
import { addLocalDays } from '../domain/dates';
import { explorerTier, totals } from '../domain/rewards';
import { countDue } from '../domain/review';
import type { AppData } from './useAppData';

export function completedSet(d: AppData): Set<string> {
  return new Set(d.progress.map((p) => p.missionId));
}

export function isUnlocked(m: Mission, done: Set<string>): boolean {
  return m.prerequisites.every((p) => done.has(p));
}

export function nextMission(d: AppData): Mission | null {
  const done = completedSet(d);
  return orderedMissions().find((m) => !done.has(m.id) && isUnlocked(m, done)) ?? null;
}

export function gameTotals(d: AppData) {
  const t = totals(d.rewards);
  const xp = d.rewards.reduce((s, e) => s + Math.max(0, e.xp), 0);
  return { xp, coins: t.coins, tier: explorerTier(xp, getCurriculum().gameConfig), tierStep: getCurriculum().gameConfig.explorerTierXpStep };
}

export function dueCount(d: AppData, nowIso: string): number {
  return countDue(d.cards, nowIso);
}

export function weekStrip(d: AppData, today: string): { date: string; active: boolean }[] {
  const days = meaningfulDays({
    attempts: d.attempts,
    missionCompletions: d.progress.flatMap((p) => p.completionDates.map((x) => ({ missionId: p.missionId, localDate: x }))),
    dueReviewCompletions: d.dueCompletions.map((x) => ({ localDate: x.localDate, dueEventId: x.dueEventId })),
  });
  return Array.from({ length: 7 }, (_, i) => {
    const date = addLocalDays(today, i - 6);
    return { date, active: days.has(date) };
  });
}

/** 문패: the in-game name the learner used when M01 was completed */
export function namePlate(d: AppData): string | null {
  const p = d.progress.find((x) => x.missionId === 'M01');
  const n = p?.lastSlots?.name;
  return typeof n === 'string' ? n : null;
}

export function zoneProgress(d: AppData) {
  const done = completedSet(d);
  return getCurriculum().zones.map((z) => {
    const missions = orderedMissions().filter((m) => m.zoneId === z.id);
    return { zone: z, done: missions.filter((m) => done.has(m.id)).length, total: missions.length, unlocked: missions.some((m) => isUnlocked(m, done)) };
  });
}
