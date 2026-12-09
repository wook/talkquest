import { describe, expect, it } from 'vitest';
import { isEvidenceEligible } from '../src/domain/evidence';
import { sttSubmission } from '../src/features/mission/judge';
import { applyResult, createSession, gateResult, initialTurnState, isFirstSubmission, markHelp, turnKey } from '../src/domain/mission-machine';
import { getMission, getVariant } from '../src/content/loader';

const base = {
  inputMode: 'stt' as const,
  originalTranscript: 'A large one, please',
  submittedText: 'A large one, please',
  transcriptEdited: false,
  firstSubmission: true,
  hintUsed: false,
  englishSubtitleUsed: false,
  translationUsed: false,
  technicalError: undefined,
  outcome: 'supported_match' as const,
};

describe('evidence eligibility', () => {
  it('real unassisted first STT match is eligible', () => expect(isEvidenceEligible(base)).toBe(true));
  it.each([
    ['typed', { inputMode: 'typed' as const }],
    ['self report', { inputMode: 'self_report' as const }],
    ['demo/mock', { inputMode: 'demo' as const }],
    ['hint', { hintUsed: true }],
    ['subtitle', { englishSubtitleUsed: true }],
    ['translation', { translationUsed: true }],
    ['not first', { firstSubmission: false }],
    ['technical', { technicalError: 'network' }],
    ['mismatch', { outcome: 'supported_mismatch' as const }],
    ['inconclusive', { outcome: 'inconclusive' as const }],
    ['empty transcript', { originalTranscript: '', submittedText: '' }],
    ['edited flag', { transcriptEdited: true }],
  ])('excluded: %s', (_n, patch) => expect(isEvidenceEligible({ ...base, ...patch })).toBe(false));

  it('editing an STT result converts to typed and keeps the original', () => {
    const s = sttSubmission('a large one please', 'A large one, please.', 'stt');
    expect(s.inputMode).toBe('typed');
    expect(s.transcriptEdited).toBe(true);
    expect(s.originalTranscript).toBe('a large one please');
    expect(isEvidenceEligible({ ...base, ...s })).toBe(false);
  });
  it('mock provider results are always demo', () => {
    const s = sttSubmission('Hello', 'Hello', 'demo');
    expect(s.inputMode).toBe('demo');
    expect(isEvidenceEligible({ ...base, ...s })).toBe(false);
  });
});

describe('mission machine: first submission and help', () => {
  const mission = getMission('M10')!;
  const mk = () =>
    createSession({ id: 's', mission, playCount: 0, replay: false, recallSkillIds: [], contentVersion: 'v', ruleVersion: 'r', now: '2026-12-09T00:00:00Z', variantsById: (id) => getVariant(id)?.variant });

  it('learning variants start with answer + subtitle marked as used', () => {
    const v = getVariant('M10-L1')!.variant;
    expect(initialTurnState(v)).toMatchObject({ hintUsed: true, subtitleUsed: true });
    expect(initialTurnState(getVariant('M10-C1')!.variant)).toMatchObject({ hintUsed: false, subtitleUsed: false });
  });
  it('technical errors and repair requests do not consume the first submission', () => {
    let s = mk();
    const k = turnKey('M10-C1', 't1');
    s = applyResult(s, k, 'technical_error', false, 'x');
    s = applyResult(s, k, 'repair_request', false, 'x');
    expect(isFirstSubmission(s, k)).toBe(true);
  });
  it('success after a miss is a learning success, never a new first try', () => {
    let s = mk();
    const k = turnKey('M10-C1', 't1');
    s = applyResult(s, k, 'supported_mismatch', false, 'x');
    expect(isFirstSubmission(s, k)).toBe(false);
    s = applyResult(s, k, 'supported_match', false, 'x');
    expect(s.turns[k]).toMatchObject({ resolved: true, firstOutcome: 'supported_mismatch', firstEligible: false });
  });
  it('opening the hint then closing it keeps the record', () => {
    let s = mk();
    const k = turnKey('M10-C1', 't2');
    s = markHelp(s, k, 'hint', 'x');
    expect(s.turns[k]!.hintUsed).toBe(true);
    s = markHelp(s, k, 'subtitle', 'x');
    expect(s.turns[k]!.hintUsed).toBe(true);
  });
  it('gate stamp only when every required goal was eligible at first submission; inconclusive counted as unmeasured', () => {
    const v = getVariant('M10-C1')!.variant;
    let s = mk();
    for (const t of v.turns) s = applyResult(s, turnKey(v.id, t.id), 'supported_match', true, 'x');
    expect(gateResult(s, v).stampEarned).toBe(true);
    let s2 = mk();
    s2 = applyResult(s2, turnKey(v.id, 't1'), 'inconclusive', false, 'x');
    for (const t of v.turns) s2 = applyResult(s2, turnKey(v.id, t.id), 'supported_match', true, 'x');
    const g = gateResult(s2, v);
    expect(g.stampEarned).toBe(false);
    expect(g.unmeasuredTurns).toBe(1);
  });
});
