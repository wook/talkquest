import type { AnswerKey, Question, Scenario } from './types.ts';

/** Multiple choice is compared as a set, never by selection order (guide §14). */
export function sameChoices(selected: string[], expected: string[]): boolean {
  const a = [...new Set(selected)].sort();
  const b = [...new Set(expected)].sort();
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

export type SelectionError = 'unknown_choice' | 'not_an_array';

/** Validates a learner's selection against the question's own choice ids. Empty = unanswered (graded wrong). */
export function checkSelection(question: Pick<Question, 'choices'>, selected: unknown): SelectionError | null {
  if (!Array.isArray(selected)) return 'not_an_array';
  const ids = new Set(question.choices.map((c) => c.id));
  for (const s of selected) if (typeof s !== 'string' || !ids.has(s)) return 'unknown_choice';
  return null;
}

export interface QuestionResult {
  questionId: string;
  kind: Question['kind'];
  selected: string[];
  correct: boolean;
  unanswered: boolean;
  correctChoiceIds: string[];
  explanation: string;
  missed: string[];
  sourceRefs: string[];
}

export function gradeQuestion(question: Question, key: AnswerKey, selected: string[]): QuestionResult {
  const uniq = [...new Set(selected)];
  const correct = uniq.length > 0 && sameChoices(uniq, key.correctChoiceIds);
  const missed = correct ? [] : uniq.filter((id) => !key.correctChoiceIds.includes(id)).map((id) => key.choiceFeedback?.[id]).filter((t): t is string => !!t);
  return {
    questionId: question.id,
    kind: question.kind,
    selected: uniq,
    correct,
    unanswered: uniq.length === 0,
    correctChoiceIds: [...key.correctChoiceIds],
    explanation: key.explanation,
    missed,
    sourceRefs: key.sourceRefs,
  };
}

export interface ScenarioGrade {
  results: QuestionResult[];
  actionCorrect: boolean;
  reasonCorrect: boolean;
  allCorrect: boolean;
}

/** Grades with the stored answer key only; the client's own idea of correctness is never trusted. */
export function gradeScenario(scenario: Scenario, answers: Record<string, string[]>): ScenarioGrade {
  const results = scenario.questions.map((q) => {
    const key = scenario.answers.find((a) => a.questionId === q.id && a.questionRevision === q.revision);
    if (!key) throw new Error(`answer key missing for ${q.id}`);
    return gradeQuestion(q, key, answers[q.id] ?? []);
  });
  const of = (kind: Question['kind']) => results.filter((r) => r.kind === kind);
  const actionCorrect = of('action').every((r) => r.correct);
  const reasonQs = of('reason').concat(of('check'));
  const reasonCorrect = reasonQs.length === 0 ? actionCorrect : reasonQs.every((r) => r.correct);
  return { results, actionCorrect, reasonCorrect, allCorrect: results.every((r) => r.correct) };
}
