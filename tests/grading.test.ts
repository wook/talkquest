import { describe, expect, it } from 'vitest';
import { sameChoices, checkSelection, gradeScenario } from '../shared/license/grading.ts';
import { pack } from './helpers.ts';

describe('sameChoices (set comparison, guide §14)', () => {
  it('ignores order and duplicates', () => {
    expect(sameChoices(['3', '1'], ['1', '3'])).toBe(true);
    expect(sameChoices(['1', '1', '3'], ['1', '3'])).toBe(true);
  });
  it('rejects over-selection, under-selection and empty answers', () => {
    expect(sameChoices(['1', '2', '3'], ['1', '3'])).toBe(false);
    expect(sameChoices(['1'], ['1', '3'])).toBe(false);
    expect(sameChoices([], ['1'])).toBe(false);
  });
});

describe('checkSelection', () => {
  const q = { choices: [{ id: 'a', text: '' }, { id: 'b', text: '' }] };
  it('accepts known ids and empty (unanswered)', () => {
    expect(checkSelection(q, ['a'])).toBeNull();
    expect(checkSelection(q, [])).toBeNull();
  });
  it('rejects unknown ids and non-arrays', () => {
    expect(checkSelection(q, ['z'])).toBe('unknown_choice');
    expect(checkSelection(q, 'a')).toBe('not_an_array');
    expect(checkSelection(q, [1])).toBe('unknown_choice');
  });
});

describe('gradeScenario uses the stored key only', () => {
  const sc = pack().scenarios.find((s) => s.id === 'sig-red-right-ped-waiting')!;
  const key = (qid: string) => sc.answers.find((a) => a.questionId === qid)!.correctChoiceIds;
  it('all correct (multi-select check question compared as a set)', () => {
    const answers = Object.fromEntries(sc.questions.map((q) => [q.id, [...key(q.id)].reverse()]));
    const g = gradeScenario(sc, answers);
    expect(g.allCorrect).toBe(true);
    expect(g.actionCorrect && g.reasonCorrect).toBe(true);
  });
  it('wrong action shows the missed-condition feedback', () => {
    const aq = sc.questions.find((q) => q.kind === 'action')!;
    const wrong = aq.choices.find((c) => !key(aq.id).includes(c.id))!.id;
    const g = gradeScenario(sc, { [aq.id]: [wrong] });
    expect(g.actionCorrect).toBe(false);
    expect(g.results.find((r) => r.questionId === aq.id)!.missed.length).toBe(1);
    expect(g.results.filter((r) => r.unanswered).length).toBe(sc.questions.length - 1);
  });
});
