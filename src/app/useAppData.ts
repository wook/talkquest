import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { getDB } from '../services/storage/db';
import type { Attempt, BadgeAward, MissionProgress, ReviewCard, RewardEntry, Stamp } from '../domain/types';
import type { DueCompletion, InventoryItem } from '../services/storage/db';

export interface AppData {
  attempts: Attempt[];
  progress: MissionProgress[];
  rewards: RewardEntry[];
  cards: ReviewCard[];
  badges: BadgeAward[];
  stamps: Stamp[];
  inventory: InventoryItem[];
  dueCompletions: DueCompletion[];
}

async function load(): Promise<AppData> {
  const db = getDB();
  const [attempts, progress, rewards, cards, badges, stamps, inventory, dueCompletions] = await Promise.all([
    db.attempts.toArray(),
    db.progress.toArray(),
    db.rewards.toArray(),
    db.cards.toArray(),
    db.badges.toArray(),
    db.stamps.toArray(),
    db.inventory.toArray(),
    db.dueCompletions.toArray(),
  ]);
  return { attempts, progress, rewards, cards, badges, stamps, inventory, dueCompletions };
}

/** Live snapshot of local records; updates on writes from this tab and other tabs. */
export function useAppData(): { data: AppData | null; error: Error | null } {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const sub = liveQuery(load).subscribe({
      next: (d) => setData(d),
      error: (e: unknown) => setError(e instanceof Error ? e : new Error(String(e))),
    });
    return () => sub.unsubscribe();
  }, []);
  return { data, error };
}
