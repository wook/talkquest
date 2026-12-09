import { getCurriculum } from '../../content/loader';
import type { Turn } from '../../content/schema';
import { matchTurn } from '../../domain/matcher';
import type { AttemptOutcome, InputMode, SlotMap } from '../../domain/types';

export interface Judgement {
  outcome: AttemptOutcome;
  repairId?: 'repeat' | 'slower';
  matchedIntent?: string;
  matchedSlots?: SlotMap;
}

export function judge(turn: Turn, text: string): Judgement {
  const c = getCurriculum();
  const r = matchTurn(text, turn.matcher, c.engineContract.globalRepairActions, c.engineContract.contractions);
  switch (r.kind) {
    case 'goal':
      return { outcome: 'supported_match', matchedIntent: r.matchedIntent, matchedSlots: r.matchedSlots };
    case 'mismatch':
      return { outcome: 'supported_mismatch' };
    case 'repair':
      return { outcome: 'repair_request', repairId: r.repairId };
    default:
      return { outcome: 'inconclusive' };
  }
}

/** What the learner actually submitted and how. Edited STT becomes typed (original kept). */
export interface SubmissionInput {
  inputMode: InputMode;
  originalTranscript?: string;
  submittedText: string;
  transcriptEdited: boolean;
}

export function sttSubmission(original: string, finalText: string, providerMode: 'stt' | 'demo'): SubmissionInput {
  const edited = finalText !== original;
  return {
    inputMode: edited ? 'typed' : providerMode,
    originalTranscript: original,
    submittedText: finalText,
    transcriptEdited: edited,
  };
}

export function feedbackFor(turn: Turn, outcome: AttemptOutcome): string {
  if (outcome === 'supported_match') return turn.feedbackKo.match;
  if (outcome === 'supported_mismatch') return turn.feedbackKo.mismatch;
  if (outcome === 'inconclusive') return `지원 표현으로 확인하지 못했어요. ${turn.feedbackKo.inconclusive}`;
  return '';
}
