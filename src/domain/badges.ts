import { addLocalDays, localDateDiff } from './dates';
import type { Attempt, Stamp } from './types';

export interface BadgeInput {
  attempts: Attempt[];
  missionCompletions: { missionId: string; localDate: string }[];
  dueReviewCompletions: { localDate: string; dueEventId: string }[];
  /** local dates on which a session (mission or review session) was completed */
  sessionCompletionDates: string[];
  stamps: Stamp[];
  today: string;
}

/**
 * A meaningful learning day: a mission completed, or >= 3 of (distinct practised turns + due reviews completed).
 * Opening the app / visiting pages never counts.
 */
export function meaningfulDays(input: Pick<BadgeInput, 'attempts' | 'missionCompletions' | 'dueReviewCompletions'>): Set<string> {
  const days = new Set<string>();
  for (const m of input.missionCompletions) days.add(m.localDate);
  const perDay = new Map<string, Set<string>>();
  const add = (d: string, k: string) => {
    if (!perDay.has(d)) perDay.set(d, new Set());
    perDay.get(d)!.add(k);
  };
  for (const a of input.attempts) {
    if (a.outcome === 'technical_error' || a.outcome === 'repair_request') continue;
    add(a.localDate, `turn:${a.variantId}/${a.turnId}`);
  }
  for (const r of input.dueReviewCompletions) add(r.localDate, `due:${r.dueEventId}`);
  for (const [d, set] of perDay) if (set.size >= 3) days.add(d);
  return days;
}

export function weeklyRhythm(days: Set<string>, today: string): boolean {
  let n = 0;
  for (let i = 0; i < 7; i++) if (days.has(addLocalDays(today, -i))) n += 1;
  return n >= 5;
}

/** completed a session after >= 3 fully inactive local days */
export function welcomeBack(activityDates: string[], sessionCompletionDates: string[]): boolean {
  const activity = [...new Set(activityDates)].sort();
  for (const d of sessionCompletionDates) {
    const prev = activity.filter((x) => x < d).at(-1);
    if (prev && localDateDiff(prev, d) - 1 >= 3) return true;
  }
  return false;
}

export function computeBadges(input: BadgeInput): Set<string> {
  const earned = new Set<string>();
  if (input.missionCompletions.length > 0) earned.add('first_quest');
  if (input.attempts.some((a) => a.inputMode === 'stt' && !!a.originalTranscript && a.outcome !== 'technical_error')) earned.add('first_voice');
  if (input.missionCompletions.some((m) => m.missionId === 'M04')) earned.add('repair');
  const days = meaningfulDays(input);
  // any 7-local-date window ending on a meaningful day (keeps the badge even if checked later)
  for (const d of days) if (weeklyRhythm(days, d)) earned.add('weekly_rhythm');
  if (weeklyRhythm(days, input.today)) earned.add('weekly_rhythm');
  const activity = [...input.attempts.map((a) => a.localDate), ...input.missionCompletions.map((m) => m.localDate), ...input.dueReviewCompletions.map((r) => r.localDate)];
  if (welcomeBack(activity, input.sessionCompletionDates)) earned.add('welcome_back');
  if (input.stamps.some((s) => s.missionId === 'M10')) earned.add('cafe_gate');
  if (input.stamps.some((s) => s.missionId === 'M15')) earned.add('shop_gate');
  if (input.attempts.some((a) => a.retentionQualified && a.evidenceEligible)) earned.add('delayed_recall');
  return earned;
}
