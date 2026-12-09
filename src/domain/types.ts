export type InputMode = 'stt' | 'typed' | 'self_report' | 'demo';

export type AttemptOutcome =
  | 'supported_match'
  | 'supported_mismatch'
  | 'inconclusive'
  | 'repair_request'
  | 'technical_error'
  | 'self_reported';

export type AttemptContext = 'mission' | 'review' | 'practice';

export type SlotMap = Record<string, string | number | boolean>;

/**
 * One submitted (or technically failed) response to one turn.
 * Raw audio is never stored here. STT confidence is never stored as a trust score.
 * Classification flags (evidenceEligible, retentionQualified, exposure snapshot) are frozen at
 * write time with ruleVersion so that later rule/exposure changes never silently reclassify it.
 */
export interface Attempt {
  id: string;
  sessionId: string;
  missionId: string;
  variantId: string;
  variantPool: 'learning' | 'checkpoint';
  turnId: string;
  skillId: string;
  context: AttemptContext;
  contentVersion: string;
  ruleVersion: string;
  createdAtUtc: string;
  timezone: string;
  localDate: string;
  inputMode: InputMode;
  originalTranscript?: string;
  submittedText?: string;
  transcriptEdited: boolean;
  hintUsed: boolean;
  englishSubtitleUsed: boolean;
  translationUsed: boolean;
  ttsAvailable: boolean;
  technicalError?: string;
  outcome: AttemptOutcome;
  firstSubmission: boolean;
  matchedIntent?: string;
  matchedSlots?: SlotMap;
  evidenceEligible: boolean;
  /** last exposure to this skill read BEFORE this attempt was saved (snapshot) */
  exposureBeforeAt: string | null;
  elapsedHoursSinceExposure: number | null;
  /** eligible AND >= retention hours since the snapshot exposure */
  retentionQualified: boolean;
  dueEventId?: string;
}

export interface ReviewCard {
  skillId: string;
  intervalStep: number;
  lastExposureAt: string;
  dueAt: string;
  dueEventId: string;
  createdAtUtc: string;
  lastResult?: ReviewResultKind;
}

export type ReviewResultKind = 'unassisted_success' | 'assisted' | 'mismatch' | 'neutral';

export interface RewardEntry {
  rewardKey: string;
  kind: 'lesson_first' | 'gate_first' | 'due_review' | 'extra_practice' | 'purchase';
  xp: number;
  coins: number;
  createdAtUtc: string;
  localDate: string;
  ref?: string;
}

export interface MissionProgress {
  missionId: string;
  firstCompletedAtUtc: string;
  firstCompletedLocalDate: string;
  /** local date of every completion (meaningful-day / badge input) */
  completionDates: string[];
  completions: number;
  lastCompletedAtUtc: string;
  contentVersion: string;
  /** whether the first completion used any help/text (world progress counts either way) */
  lastCompletionAssisted: boolean;
  lastSlots?: SlotMap;
  npcId?: string;
}

export interface Stamp {
  id: string;
  missionId: string;
  sessionId: string;
  createdAtUtc: string;
  localDate: string;
  ruleVersion: string;
}

export interface BadgeAward {
  id: string;
  awardedAtUtc: string;
}
