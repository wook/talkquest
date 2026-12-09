import Dexie, { type Table } from 'dexie';
import type { Attempt, BadgeAward, MissionProgress, ReviewCard, RewardEntry, Stamp } from '../../domain/types';
import type { MissionSession } from '../../domain/mission-machine';

export interface InventoryItem {
  id: string;
  purchasedAtUtc: string;
  slot: number | null;
  updatedAtUtc?: string;
}

export interface DueCompletion {
  dueEventId: string;
  skillId: string;
  localDate: string;
  completedAtUtc: string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export const DB_NAME = 'speakquest';
export const DB_SCHEMA_VERSION = 1;

export class SpeakQuestDB extends Dexie {
  attempts!: Table<Attempt, string>;
  sessions!: Table<MissionSession, string>;
  progress!: Table<MissionProgress, string>;
  rewards!: Table<RewardEntry, string>;
  cards!: Table<ReviewCard, string>;
  badges!: Table<BadgeAward, string>;
  stamps!: Table<Stamp, string>;
  inventory!: Table<InventoryItem, string>;
  dueCompletions!: Table<DueCompletion, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = DB_NAME) {
    super(name);
    // Future versions must add .version(n+1).stores(...).upgrade(...) and keep old records.
    this.version(DB_SCHEMA_VERSION).stores({
      attempts: 'id, sessionId, skillId, missionId, localDate, createdAtUtc',
      sessions: 'id, missionId, status, updatedAtUtc',
      progress: 'missionId',
      rewards: 'rewardKey, kind, localDate',
      cards: 'skillId, dueAt',
      badges: 'id',
      stamps: 'id, missionId',
      inventory: 'id',
      dueCompletions: 'dueEventId, skillId, localDate',
      meta: 'key',
    });
  }
}

let instance: SpeakQuestDB | null = null;

export function getDB(): SpeakQuestDB {
  if (!instance) instance = new SpeakQuestDB();
  return instance;
}

/** tests only */
export function setDB(db: SpeakQuestDB | null): void {
  instance = db;
}

export const ALL_TABLES = ['attempts', 'sessions', 'progress', 'rewards', 'cards', 'badges', 'stamps', 'inventory', 'dueCompletions', 'meta'] as const;
export type TableName = (typeof ALL_TABLES)[number];
