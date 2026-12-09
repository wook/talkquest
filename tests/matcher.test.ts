import { describe, expect, it } from 'vitest';
import { getCurriculum, getVariant, parseCurriculum, ContentLoadError } from '../src/content/loader';
import seed from '../src/content/curriculum_mvp15.seed.json';
import { matchTurn, normalizeUtterance } from '../src/domain/matcher';
import { judge } from '../src/features/mission/judge';

const c = getCurriculum();
const C = c.engineContract.contractions;
const R = c.engineContract.globalRepairActions;
const turn = (v: string, t: string) => getVariant(v)!.variant.turns.find((x) => x.id === t)!;
const m = (v: string, t: string, text: string) => matchTurn(text, turn(v, t).matcher, R, C);

describe('normalizeUtterance', () => {
  it('NFKC, lowercase, curly apostrophes, listed contractions, punctuation, spaces', () => {
    expect(normalizeUtterance('  I’M   Min!!  ', C)).toBe('i am min');
    expect(normalizeUtterance('Ｉ’ｄ like a TEA, please.', C)).toBe('i would like a tea please');
    expect(normalizeUtterance("That's all.", C)).toBe('that is all');
    expect(normalizeUtterance("I can't", C)).toBe('i cannot');
  });
  it('never removes negation', () => {
    expect(normalizeUtterance("I don't want tea.", C)).toBe('i do not want tea');
    expect(normalizeUtterance('I do NOT want tea', C)).toContain('not');
  });
  it('does not expand unlisted contractions (no guessing)', () => {
    expect(normalizeUtterance("Let's go", C)).toBe('let s go');
  });
});

describe('seed validationExamples', () => {
  for (const ex of c.validationExamples) {
    it(`${ex.variantId}/${ex.turnId}: "${ex.text}" -> ${ex.expected}`, () => {
      const r = m(ex.variantId, ex.turnId, ex.text);
      if (ex.expected === 'repair_repeat_no_turn_advance') {
        expect(r.kind).toBe('repair');
        expect(r.kind === 'repair' && r.repairId).toBe('repeat');
        expect(judge(turn(ex.variantId, ex.turnId), ex.text).outcome).toBe('repair_request');
      } else expect(r.outcome).toBe(ex.expected);
    });
  }
});

describe('meaning-changing answers are never successes', () => {
  it('I would like tea vs I do not want tea', () => {
    expect(m('M06-L1', 't1', 'I would like a tea.').outcome).toBe('supported_match');
    expect(m('M06-L1', 't1', 'I do not want tea.').outcome).not.toBe('supported_match');
    expect(m('M06-L1', 't1', "I don't want tea.").outcome).toBe('supported_mismatch');
  });
  it('no keyword includes: a sentence merely containing "tea" is not a match', () => {
    expect(m('M06-L1', 't1', 'tea tea tea').outcome).toBe('inconclusive');
    expect(m('M06-L1', 't1', 'I would like a tea and a coffee').outcome).toBe('inconclusive');
  });
  it('no fuzzy pass: one-letter typo or near-miss is inconclusive, not success', () => {
    expect(m('M06-L1', 't1', 'I would like a tee.').outcome).toBe('inconclusive');
  });
  it('wrong color / size / quantity / drink / order correction', () => {
    expect(m('M12-C1', 't1', 'Black, please.').outcome).toBe('supported_mismatch');
    expect(m('M12-C1', 't1', 'Blue, please.').outcome).toBe('supported_match');
    expect(m('M10-C1', 't2', 'Small, please.').outcome).toBe('supported_mismatch');
    expect(m('M08-C1', 't2', 'One, please.').outcome).toBe('supported_mismatch');
    expect(m('M08-C1', 't2', '2, please.').outcome).toBe('supported_match');
    expect(m('M06-C1', 't1', 'I would like a tea.').outcome).toBe('supported_mismatch');
    expect(m('M09-C1', 't1', "Yes, that's right.").outcome).toBe('supported_mismatch');
    expect(m('M09-C1', 't1', 'Coffee, please.').outcome).toBe('supported_mismatch');
    expect(m('M09-C1', 't1', 'Actually, tea, please.').outcome).toBe('supported_match');
    expect(m('M02-C1', 't1', "I'm not from Korea.").outcome).toBe('supported_mismatch');
  });
  it('punctuation and contractions do not change the verdict', () => {
    expect(m('M01-C1', 't2', 'i am jin').outcome).toBe('supported_match');
    expect(m('M01-C1', 't2', 'I’m Jin!!').outcome).toBe('supported_match');
    expect(m('M10-C1', 't2', 'A large one, please!').outcome).toBe('supported_match');
  });
  it('natural agreement outside the registered set is inconclusive, not an error', () => {
    expect(m('M06-L1', 't1', 'Would it be possible to get some tea?').outcome).toBe('inconclusive');
    expect(m('M01-C1', 't1', 'Hey!').outcome).toBe('inconclusive');
    expect(m('M13-C1', 't2', 'Nope, I am good.').outcome).toBe('inconclusive');
  });
  it('repair outside its goal does not pass the turn; repair as the goal (M04) succeeds', () => {
    expect(judge(turn('M10-C1', 't1'), 'More slowly, please.').outcome).toBe('repair_request');
    expect(judge(turn('M04-C1', 't1'), 'Could you say that again?').outcome).toBe('supported_match');
    expect(judge(turn('M04-C1', 't2'), 'More slowly, please.').outcome).toBe('supported_match');
    // M04 t2 goal is "slower": a repeat request there is a repair, not success
    expect(judge(turn('M04-C1', 't2'), 'Could you say that again?').outcome).toBe('repair_request');
  });
});

describe('content load rejects overlapping accepted/mismatch sets', () => {
  it('throws ContentLoadError', () => {
    const bad = structuredClone(seed) as typeof seed;
    const t = bad.missions[5]!.variants[0]!.turns[0]!;
    t.matcher.knownMismatches.push('Tea, please!'); // normalizes to an accepted sentence
    expect(() => parseCurriculum(bad)).toThrow(ContentLoadError);
  });
  it('throws when a checkpoint variant would show the answer first', () => {
    const bad = structuredClone(seed) as typeof seed;
    bad.missions[0]!.variants[2]!.showAnswerBeforeFirstSubmission = true;
    expect(() => parseCurriculum(bad)).toThrow(/checkpoint/);
  });
  it('throws on unknown fields (strict schema)', () => {
    const bad = structuredClone(seed) as Record<string, unknown>;
    bad.surprise = 1;
    expect(() => parseCurriculum(bad)).toThrow(ContentLoadError);
  });
});
