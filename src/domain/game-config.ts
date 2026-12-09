/**
 * App-level policy values that are not in the seed's gameConfig.
 * Seed gameConfig (XP, coins, intervals, mastery rules) stays the single source for those values.
 */
export const APP_CONFIG = {
  /** due cards shown as "어제의 기억" before a mission */
  missionRecallLimit: 3,
  /** 2~3 minute quick review mode */
  quickReviewLimit: 3,
  /** decorations are fixed-price; explorer tier only controls when they unlock */
  decorationUnlockTier: { plant: 1, mug: 1, cushion: 2, poster: 2, lamp: 3, rug: 3 } as Record<string, number>,
  roomSlots: 3,
  /** backup file limit */
  backupMaxBytes: 5 * 1024 * 1024,
  backupSchemaVersion: 1,
  statsSchemaVersion: 1,
  /** speech recognition timeout */
  listenTimeoutMs: 12000,
} as const;
