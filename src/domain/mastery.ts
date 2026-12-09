import { elapsedHours } from './dates';
import type { Attempt, InputMode } from './types';

export type SkillStatus = 'not_started' | 'practicing' | 'confirmed' | 'retained';

export interface MasteryConfig {
  masteryDistinctVariantCount: number;
  masteryMinElapsedHours: number;
  masteryRequireDifferentLocalDate: boolean;
}

export interface SkillSummary {
  skillId: string;
  status: SkillStatus;
  /** each milestone is kept once reached; later inactivity never erases it */
  practiced: boolean;
  confirmed: boolean;
  retained: boolean;
  confirmedAtUtc?: string;
  retainedAtUtc?: string;
  lastEligibleAtUtc?: string;
  totalAttempts: number;
  byMode: Record<InputMode, number>;
  eligibleSuccesses: number;
  distinctEligibleVariants: number;
  mismatches: number;
  inconclusive: number;
  technical: number;
  /** attempts recorded under another ruleVersion; shown, never silently re-scored */
  otherRuleVersion: number;
}

const judged = (a: Attempt) => a.outcome !== 'technical_error' && a.outcome !== 'repair_request';

export function summarizeSkill(skillId: string, all: Attempt[], ruleVersion: string, cfg: MasteryConfig, hasExposure = false): SkillSummary {
  const forSkill = all.filter((a) => a.skillId === skillId);
  const current = forSkill.filter((a) => a.ruleVersion === ruleVersion);
  const byMode: Record<InputMode, number> = { stt: 0, typed: 0, self_report: 0, demo: 0 };
  for (const a of current) if (judged(a)) byMode[a.inputMode] += 1;
  const eligible = current
    .filter((a) => a.evidenceEligible)
    .sort((a, b) => Date.parse(a.createdAtUtc) - Date.parse(b.createdAtUtc));

  // confirmed: N eligible successes on distinct variants, each pair >= minHours apart and on different local dates
  let confirmedAt: string | undefined;
  const need = cfg.masteryDistinctVariantCount;
  if (need <= 1) {
    confirmedAt = eligible[0]?.createdAtUtc;
  } else {
    outer: for (let j = 1; j < eligible.length; j++) {
      const b = eligible[j]!;
      for (let i = 0; i < j; i++) {
        const a = eligible[i]!;
        if (a.variantId === b.variantId) continue;
        if (elapsedHours(a.createdAtUtc, b.createdAtUtc) < cfg.masteryMinElapsedHours) continue;
        if (cfg.masteryRequireDifferentLocalDate && a.localDate === b.localDate) continue;
        confirmedAt = b.createdAtUtc;
        break outer;
      }
    }
  }
  const retainedAttempt = eligible.find((a) => a.retentionQualified);
  const practiced = current.some(judged) || current.some((a) => a.outcome === 'self_reported') || hasExposure;
  const status: SkillStatus = retainedAttempt ? 'retained' : confirmedAt ? 'confirmed' : practiced ? 'practicing' : 'not_started';
  return {
    skillId,
    status,
    practiced,
    confirmed: !!confirmedAt,
    retained: !!retainedAttempt,
    confirmedAtUtc: confirmedAt,
    retainedAtUtc: retainedAttempt?.createdAtUtc,
    lastEligibleAtUtc: eligible.at(-1)?.createdAtUtc,
    totalAttempts: current.filter(judged).length,
    byMode,
    eligibleSuccesses: eligible.length,
    distinctEligibleVariants: new Set(eligible.map((a) => a.variantId)).size,
    mismatches: current.filter((a) => a.outcome === 'supported_mismatch').length,
    inconclusive: current.filter((a) => a.outcome === 'inconclusive').length,
    technical: current.filter((a) => a.outcome === 'technical_error').length,
    otherRuleVersion: forSkill.length - current.length,
  };
}

/**
 * "다른 조건에서도 성공": the very first submission on each checkpoint (variant, turn) only.
 * A variant solved before is never re-counted in the numerator.
 */
export function transferStats(all: Attempt[], ruleVersion: string): { firstTrySuccess: number; firstTries: number } {
  const firsts = new Map<string, Attempt>();
  const sorted = [...all].filter((a) => a.ruleVersion === ruleVersion && a.variantPool === 'checkpoint' && a.firstSubmission && a.outcome !== 'technical_error' && a.outcome !== 'repair_request')
    .sort((a, b) => Date.parse(a.createdAtUtc) - Date.parse(b.createdAtUtc));
  for (const a of sorted) {
    const k = `${a.variantId}/${a.turnId}`;
    if (!firsts.has(k)) firsts.set(k, a);
  }
  let firstTrySuccess = 0;
  for (const a of firsts.values()) if (a.evidenceEligible) firstTrySuccess += 1;
  return { firstTrySuccess, firstTries: firsts.size };
}

/** "7일 후 다시 성공 x/y": delayed checks (snapshot >= minHours) and their eligible successes */
export function retentionStats(all: Attempt[], ruleVersion: string, minHours: number): { success: number; tries: number } {
  const delayed = all.filter(
    (a) => a.ruleVersion === ruleVersion && a.firstSubmission && a.elapsedHoursSinceExposure !== null && a.elapsedHoursSinceExposure >= minHours &&
      (a.outcome === 'supported_match' || a.outcome === 'supported_mismatch') && a.inputMode === 'stt',
  );
  return { success: delayed.filter((a) => a.retentionQualified).length, tries: delayed.length };
}
