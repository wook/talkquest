import type { Mission, Variant } from '../content/schema';
import type { AttemptOutcome } from './types';

export type StageType = 'recall' | 'event' | 'tools' | 'conversation' | 'change' | 'result';

export interface Stage {
  type: StageType;
  variantId?: string;
  role?: 'learning' | 'checkpoint';
  skippable?: boolean;
}

export interface TurnState {
  /** judged submissions (match / mismatch / inconclusive). Repair requests and technical errors do not count. */
  submissions: number;
  hintUsed: boolean;
  subtitleUsed: boolean;
  translationUsed: boolean;
  resolved: boolean;
  firstOutcome?: AttemptOutcome;
  firstEligible?: boolean;
  lastOutcome?: AttemptOutcome;
}

export interface MissionSession {
  id: string;
  missionId: string;
  kind: 'lesson' | 'gate';
  contentVersion: string;
  ruleVersion: string;
  startedAtUtc: string;
  updatedAtUtc: string;
  status: 'active' | 'completed' | 'abandoned';
  stages: Stage[];
  stageIndex: number;
  turnIndex: number;
  turns: Record<string, TurnState>;
  /** replay of an already-completed mission (extra practice) */
  replay: boolean;
  recallSkillIds: string[];
  result?: GateResult & { assisted: boolean };
  completedLocalDate?: string;
}

export interface GateResult {
  stampEarned: boolean;
  /** required turns whose first submission could not be confirmed (inconclusive) */
  unmeasuredTurns: number;
  requiredTurns: number;
}

export const turnKey = (variantId: string, turnId: string) => `${variantId}/${turnId}`;

export function pickVariants(mission: Mission, playCount: number): { learning: Variant; checkpoint: Variant } {
  const L = mission.variants.filter((v) => v.pool === 'learning');
  const C = mission.variants.filter((v) => v.pool === 'checkpoint');
  return { learning: L[playCount % L.length]!, checkpoint: C[playCount % C.length]! };
}

/**
 * lesson: (recall) -> event -> tools -> learning conversation -> condition change -> checkpoint conversation -> result
 * gate:   (recall) -> event -> learning rehearsal (skippable) -> change -> checkpoint (gate) conversation -> result
 */
export function buildStages(mission: Mission, playCount: number, recallSkillIds: string[]): Stage[] {
  const { learning, checkpoint } = pickVariants(mission, playCount);
  const stages: Stage[] = [];
  if (recallSkillIds.length) stages.push({ type: 'recall' });
  stages.push({ type: 'event' });
  if (mission.kind === 'lesson' && mission.newFrames.length) stages.push({ type: 'tools', variantId: learning.id });
  stages.push({ type: 'conversation', variantId: learning.id, role: 'learning', skippable: mission.kind === 'gate' });
  stages.push({ type: 'change', variantId: checkpoint.id });
  stages.push({ type: 'conversation', variantId: checkpoint.id, role: 'checkpoint' });
  stages.push({ type: 'result' });
  return stages;
}

export function initialTurnState(variant: Variant): TurnState {
  return {
    submissions: 0,
    // learning variants show the model answer before the first submission -> counted as answer help
    hintUsed: variant.showAnswerBeforeFirstSubmission,
    subtitleUsed: !variant.hideNpcEnglishSubtitleByDefault,
    translationUsed: false,
    resolved: false,
  };
}

export function createSession(args: {
  id: string;
  mission: Mission;
  playCount: number;
  replay: boolean;
  recallSkillIds: string[];
  contentVersion: string;
  ruleVersion: string;
  now: string;
  variantsById: (id: string) => Variant | undefined;
}): MissionSession {
  const stages = buildStages(args.mission, args.playCount, args.recallSkillIds);
  const turns: Record<string, TurnState> = {};
  for (const s of stages) {
    if (s.type !== 'conversation' || !s.variantId) continue;
    const v = args.variantsById(s.variantId);
    if (!v) throw new Error(`variant ${s.variantId} missing`);
    for (const t of v.turns) turns[turnKey(v.id, t.id)] = initialTurnState(v);
  }
  return {
    id: args.id,
    missionId: args.mission.id,
    kind: args.mission.kind,
    contentVersion: args.contentVersion,
    ruleVersion: args.ruleVersion,
    startedAtUtc: args.now,
    updatedAtUtc: args.now,
    status: 'active',
    stages,
    stageIndex: 0,
    turnIndex: 0,
    turns,
    replay: args.replay,
    recallSkillIds: args.recallSkillIds,
  };
}

export function currentStage(s: MissionSession): Stage {
  return s.stages[Math.min(s.stageIndex, s.stages.length - 1)]!;
}

export function markHelp(s: MissionSession, key: string, help: 'hint' | 'subtitle' | 'translation', now: string): MissionSession {
  const t = s.turns[key];
  if (!t) return s;
  const next: TurnState = {
    ...t,
    hintUsed: t.hintUsed || help === 'hint',
    subtitleUsed: t.subtitleUsed || help === 'subtitle',
    translationUsed: t.translationUsed || help === 'translation',
  };
  return { ...s, turns: { ...s.turns, [key]: next }, updatedAtUtc: now };
}

/** Is the next judged submission on this turn the first one? */
export function isFirstSubmission(s: MissionSession, key: string): boolean {
  return (s.turns[key]?.submissions ?? 0) === 0;
}

/**
 * Apply a submission result. Repair requests and technical errors keep the turn and do not consume
 * the first submission. A success after an earlier failure is a learning success, never a new first try.
 */
export function applyResult(s: MissionSession, key: string, outcome: AttemptOutcome, eligible: boolean, now: string): MissionSession {
  const t = s.turns[key];
  if (!t || t.resolved) return s;
  if (outcome === 'repair_request' || outcome === 'technical_error') {
    return { ...s, turns: { ...s.turns, [key]: { ...t, lastOutcome: outcome } }, updatedAtUtc: now };
  }
  const first = t.submissions === 0;
  const next: TurnState = {
    ...t,
    submissions: t.submissions + 1,
    resolved: outcome === 'supported_match',
    lastOutcome: outcome,
    firstOutcome: first ? outcome : t.firstOutcome,
    firstEligible: first ? eligible : t.firstEligible,
  };
  return { ...s, turns: { ...s.turns, [key]: next }, updatedAtUtc: now };
}

/** Move to the next turn / stage. Only moves past a conversation turn once it is resolved. */
export function advance(s: MissionSession, variantOf: (id: string) => Variant | undefined, now: string): MissionSession {
  const st = currentStage(s);
  if (st.type === 'conversation' && st.variantId) {
    const v = variantOf(st.variantId);
    if (!v) return s;
    const turn = v.turns[s.turnIndex];
    if (turn && !s.turns[turnKey(v.id, turn.id)]?.resolved) return s;
    if (s.turnIndex + 1 < v.turns.length) return { ...s, turnIndex: s.turnIndex + 1, updatedAtUtc: now };
  }
  const stageIndex = Math.min(s.stageIndex + 1, s.stages.length - 1);
  return { ...s, stageIndex, turnIndex: 0, updatedAtUtc: now };
}

/** Skip an optional stage (gate rehearsal). Non-skippable stages are not skipped. */
export function skipStage(s: MissionSession, now: string): MissionSession {
  const st = currentStage(s);
  if (!(st.skippable || st.type === 'recall' || st.type === 'tools')) return s;
  return { ...s, stageIndex: Math.min(s.stageIndex + 1, s.stages.length - 1), turnIndex: 0, updatedAtUtc: now };
}

export function gateResult(s: MissionSession, variant: Variant): GateResult {
  const required = variant.turns.filter((t) => t.required && variant.allRequiredGoalIds.includes(t.id));
  let unmeasured = 0;
  let allEligible = required.length > 0;
  for (const t of required) {
    const ts = s.turns[turnKey(variant.id, t.id)];
    if (!ts?.firstEligible) allEligible = false;
    if (ts?.firstOutcome === 'inconclusive') unmeasured += 1;
  }
  return { stampEarned: allEligible, unmeasuredTurns: unmeasured, requiredTurns: required.length };
}

export function sessionAssisted(s: MissionSession): boolean {
  const last = [...s.stages].reverse().find((x) => x.type === 'conversation');
  if (!last?.variantId) return true;
  return Object.entries(s.turns)
    .filter(([k]) => k.startsWith(`${last.variantId}/`))
    .some(([, t]) => !t.firstEligible);
}

export function isFinalConversationDone(s: MissionSession, variantOf: (id: string) => Variant | undefined): boolean {
  const last = [...s.stages].reverse().find((x) => x.type === 'conversation');
  if (!last?.variantId) return false;
  const v = variantOf(last.variantId);
  if (!v) return false;
  return v.turns.every((t) => s.turns[turnKey(v.id, t.id)]?.resolved);
}
