import { z } from 'zod';

/**
 * Zod schema for the curriculum seed (curriculum_mvp15.seed.json).
 * Unknown keys are rejected (strict) so a typo in content fails loudly at load time.
 */

const slotValue = z.union([z.string(), z.number(), z.boolean()]);

export const MatcherSchema = z.strictObject({
  type: z.literal('phrase_set_v1'),
  intent: z.string().min(1),
  slots: z.record(z.string(), slotValue),
  accepted: z.array(z.string().min(1)).min(1),
  knownMismatches: z.array(z.string().min(1)),
  outOfSet: z.literal('inconclusive'),
});

export const FeedbackSchema = z.strictObject({
  match: z.string().min(1),
  mismatch: z.string().min(1),
  inconclusive: z.string().min(1),
});

export const TurnSchema = z.strictObject({
  id: z.string().regex(/^t\d+$/),
  skillId: z.string().min(1),
  npcTextEn: z.string().min(1),
  goalKo: z.string().min(1),
  required: z.boolean(),
  matcher: MatcherSchema,
  modelAnswerEn: z.string().min(1),
  feedbackKo: FeedbackSchema,
  npcAfterSuccessEn: z.string().min(1),
});

export const VariantSchema = z.strictObject({
  id: z.string().regex(/^M\d{2}-[LC]\d$/),
  pool: z.enum(['learning', 'checkpoint']),
  npcId: z.string().min(1),
  sceneKo: z.string().min(1),
  roleCardKo: z.string().min(1),
  taskValues: z.record(z.string(), slotValue),
  taskSummaryKo: z.string().min(1),
  showAnswerBeforeFirstSubmission: z.boolean(),
  hideNpcEnglishSubtitleByDefault: z.boolean(),
  allowRepeatWithoutAnswerHint: z.boolean(),
  allRequiredGoalIds: z.array(z.string()).min(1),
  turns: z.array(TurnSchema).min(1).max(6),
});

export const MissionSchema = z.strictObject({
  id: z.string().regex(/^M\d{2}$/),
  level: z.number().int().min(1),
  zoneId: z.string(),
  titleKo: z.string().min(1),
  kind: z.enum(['lesson', 'gate']),
  prerequisites: z.array(z.string()),
  estimatedMinutes: z.number().positive(),
  newFrames: z.array(z.string()),
  reviewInstructionKo: z.string().nullable(),
  vocabulary: z.array(z.strictObject({ en: z.string(), ko: z.string() })),
  teachingPolicyKo: z.string(),
  rewardOnFirstCompletion: z.strictObject({ xp: z.number().int(), coins: z.number().int() }),
  variants: z.array(VariantSchema).min(2),
});

export const RepairActionSchema = z.strictObject({
  id: z.enum(['repeat', 'slower']),
  accepted: z.array(z.string().min(1)).min(1),
  action: z.enum(['replay_current_npc', 'replay_current_npc_slower']),
  advanceTurn: z.literal(false),
});

export const EngineContractSchema = z.strictObject({
  normalization: z.array(z.string()),
  contractions: z.record(z.string(), z.string()),
  matchOrder: z.array(z.string()),
  noFuzzyPass: z.literal(true),
  noKeywordIncludesPass: z.literal(true),
  globalRepairActions: z.array(RepairActionSchema),
  gateGoalPolicy: z.string(),
  eligibleInputMode: z.literal('stt'),
  textEditConvertsToInputMode: z.literal('typed'),
  unknownCountsAsLearnerError: z.literal(false),
  technicalErrorCountsAsLearnerError: z.literal(false),
  pronunciationScoreSupported: z.literal(false),
  cefrCertificationSupported: z.literal(false),
  repairDoesNotRevealAnswer: z.literal(true),
  retentionIntervalBaseline: z.string(),
  evidenceNotesKo: z.string(),
});

export const GameConfigSchema = z.strictObject({
  reviewIntervalsDays: z.array(z.number().positive()).min(1),
  sessionReviewLimit: z.number().int().positive(),
  lessonXp: z.number().int(),
  lessonCoins: z.number().int(),
  gateXp: z.number().int(),
  gateCoins: z.number().int(),
  dueReviewXp: z.number().int(),
  extraPracticeXp: z.number().int(),
  extraPracticeDailyRewardLimit: z.number().int(),
  explorerTierXpStep: z.number().int().positive(),
  meaningfulDayRule: z.string(),
  masteryDistinctVariantCount: z.number().int().positive(),
  masteryMinElapsedHours: z.number().positive(),
  masteryRequireDifferentLocalDate: z.boolean(),
  retentionMinElapsedHoursFromLastExposure: z.number().positive(),
});

export const CurriculumSchema = z.strictObject({
  schemaVersion: z.literal(1),
  contentVersion: z.string().min(1),
  ruleVersion: z.string().min(1),
  status: z.string(),
  productName: z.string(),
  locale: z.string(),
  targetLanguage: z.string(),
  courseId: z.string(),
  audienceKo: z.string(),
  claimKo: z.string(),
  engineContract: EngineContractSchema,
  gameConfig: GameConfigSchema,
  zones: z.array(
    z.strictObject({
      id: z.string(),
      titleKo: z.string(),
      levels: z.array(z.number().int()),
      gateMissionId: z.string(),
    }),
  ),
  skills: z.array(z.strictObject({ id: z.string(), titleKo: z.string() })),
  badges: z.array(
    z.strictObject({ id: z.string(), titleKo: z.string(), rule: z.string(), evidence: z.string() }),
  ),
  decorations: z.array(
    z.strictObject({ id: z.string(), titleKo: z.string(), priceCoins: z.number().int().nonnegative() }),
  ),
  missions: z.array(MissionSchema).min(1),
  validationExamples: z.array(
    z.strictObject({
      missionId: z.string(),
      variantId: z.string(),
      turnId: z.string(),
      text: z.string(),
      expected: z.string(),
    }),
  ),
});

export type Curriculum = z.infer<typeof CurriculumSchema>;
export type Mission = z.infer<typeof MissionSchema>;
export type Variant = z.infer<typeof VariantSchema>;
export type Turn = z.infer<typeof TurnSchema>;
export type Matcher = z.infer<typeof MatcherSchema>;
export type RepairAction = z.infer<typeof RepairActionSchema>;
export type GameConfig = z.infer<typeof GameConfigSchema>;
export type EngineContract = z.infer<typeof EngineContractSchema>;
