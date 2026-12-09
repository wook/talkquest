import type { Attempt } from './types';

type EvidenceFields = Pick<
  Attempt,
  | 'inputMode'
  | 'originalTranscript'
  | 'submittedText'
  | 'transcriptEdited'
  | 'firstSubmission'
  | 'hintUsed'
  | 'englishSubtitleUsed'
  | 'translationUsed'
  | 'technicalError'
  | 'outcome'
>;

/**
 * App-mission spoken-response evidence (NOT a pronunciation or general-ability score).
 * Eligible only when ALL hold: real browser STT input, unedited, first submission, no answer/hint,
 * no translation, no English subtitle, no technical error, and supported_match.
 */
export function isEvidenceEligible(a: EvidenceFields): boolean {
  return (
    a.inputMode === 'stt' &&
    typeof a.originalTranscript === 'string' &&
    a.originalTranscript.trim().length > 0 &&
    a.submittedText === a.originalTranscript &&
    !a.transcriptEdited &&
    a.firstSubmission &&
    !a.hintUsed &&
    !a.englishSubtitleUsed &&
    !a.translationUsed &&
    !a.technicalError &&
    a.outcome === 'supported_match'
  );
}

/** retention: eligible success at least `minHours` after the last real exposure snapshot */
export function isRetentionQualified(eligible: boolean, elapsedHoursSinceExposure: number | null, minHours: number): boolean {
  return eligible && elapsedHoursSinceExposure !== null && elapsedHoursSinceExposure >= minHours;
}
