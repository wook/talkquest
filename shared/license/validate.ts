import { evaluateRules } from './rules.ts';
import { lineText, type ConditionLine } from './signalTone.ts';
import type { ActionId, ContentPack, Scenario } from './types.ts';

/** Wording that must never appear before verification (guide §1, §20). */
export const FORBIDDEN_PHRASES = ['합격 보장', '누구나 합격', '완벽 습득', '합격 확률', '100% 합격', '실전 동일'];

const STOP_FAMILY: ActionId[] = ['stop_and_wait', 'stop_then_proceed', 'avoid_intersection_stop', 'yield_then_proceed', 'keep_lane', 'pull_right_yield'];

export interface PackValidation {
  errors: string[];
  warnings: string[];
  stats: { scenarios: number; questions: number; proceedAnswers: number; stopAnswers: number; families: number; concepts: number };
}

export function validatePack(pack: ContentPack): PackValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const conceptIds = new Set(pack.concepts.map((c) => c.id));
  const sourceIds = new Set(pack.sources.map((s) => s.id));
  const zoneIds = new Set(pack.zones.map((z) => z.id));
  const scenarioIds = new Set<string>();
  const questionIds = new Set<string>();
  let proceedAnswers = 0;
  let stopAnswers = 0;

  const dup = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`duplicate ${kind} id: ${id}`);
      seen.add(id);
    }
  };
  dup('concept', pack.concepts.map((c) => c.id));
  dup('source', pack.sources.map((s) => s.id));
  dup('zone', pack.zones.map((z) => z.id));

  const allText = JSON.stringify(pack);
  for (const p of FORBIDDEN_PHRASES) if (allText.includes(p)) errors.push(`forbidden phrase in content: ${p}`);

  if (pack.blueprint.blueprintStatus !== 'verified' && (pack.blueprint.groups.length || pack.blueprint.scoringPolicy))
    errors.push('unverified blueprint must not carry groups/scoringPolicy');

  for (const s of pack.scenarios) {
    const at = `scenario ${s.id}`;
    if (scenarioIds.has(s.id)) errors.push(`duplicate scenario id: ${s.id}`);
    scenarioIds.add(s.id);
    if (!zoneIds.has(s.zoneId)) errors.push(`${at}: unknown zone ${s.zoneId}`);
    if (s.review.label !== '개발용 예시') errors.push(`${at}: must be labelled 개발용 예시`);
    for (const c of s.conceptIds) if (!conceptIds.has(c)) errors.push(`${at}: unknown concept ${c}`);
    for (const r of s.sourceRefs) if (!sourceIds.has(r)) errors.push(`${at}: unknown source ${r}`);
    if (!s.questions.some((q) => q.kind === 'action')) errors.push(`${at}: needs an action question`);
    if (!s.questions.some((q) => q.kind === 'reason')) errors.push(`${at}: needs a reason question`);
    if (!s.hint.trim()) errors.push(`${at}: missing hint`);
    // 법령 대조 기록: 공개 장면은 원문을 연 출처의 조항·원문 구절이 있어야 한다 (사람 전문가 검수와는 별개)
    if (s.status === 'published') {
      const lr = s.legalReview;
      if (!lr || lr.status !== 'ai_first_check_done') errors.push(`${at}: published without a legal check (hide it as 자료 점검 중)`);
      else {
        if (!lr.refs.length) errors.push(`${at}: legal check has no references`);
        for (const r of lr.refs) {
          const src = pack.sources.find((x) => x.id === r.sourceId);
          if (!src) errors.push(`${at}: legal ref to unknown source ${r.sourceId}`);
          else if (src.verification !== 'fetched_and_checked') errors.push(`${at}: legal ref ${r.sourceId} was not opened and checked`);
          if (!r.article.trim() || !r.quote.trim()) errors.push(`${at}: legal ref ${r.sourceId} lacks article or quote`);
          if (!s.sourceRefs.includes(r.sourceId)) errors.push(`${at}: legal ref ${r.sourceId} missing from sourceRefs`);
        }
      }
      if (s.review.factualStatus === 'reviewed' && !(s.review.reviewer && s.review.reviewedAt)) errors.push(`${at}: 'reviewed' needs a human expert record (reviewer + reviewedAt), not set by tooling`);
    } else if (!s.withdrawnReason) errors.push(`${at}: withdrawn without a reason`);

    const evaluation = evaluateRules(s.roadState);
    for (const q of s.questions) {
      const qa = `${at} question ${q.id}`;
      if (questionIds.has(q.id)) errors.push(`duplicate question id: ${q.id}`);
      questionIds.add(q.id);
      const ids = q.choices.map((c) => c.id);
      if (new Set(ids).size !== ids.length) errors.push(`${qa}: duplicate choice ids`);
      if (q.choices.length < 2) errors.push(`${qa}: fewer than 2 choices`);
      if (q.requiredSelectionCount < 1 || q.requiredSelectionCount > q.choices.length) errors.push(`${qa}: bad requiredSelectionCount`);
      const key = s.answers.find((a) => a.questionId === q.id);
      if (!key) {
        errors.push(`${qa}: no answer key`);
        continue;
      }
      if (key.questionRevision !== q.revision) errors.push(`${qa}: answer key revision mismatch`);
      if (key.correctChoiceIds.length !== q.requiredSelectionCount) errors.push(`${qa}: answer count ${key.correctChoiceIds.length} ≠ required ${q.requiredSelectionCount}`);
      if (new Set(key.correctChoiceIds).size !== key.correctChoiceIds.length) errors.push(`${qa}: duplicate correct ids`);
      for (const id of key.correctChoiceIds) if (!ids.includes(id)) errors.push(`${qa}: correct id ${id} not a choice`);
      for (const r of key.sourceRefs) if (!sourceIds.has(r)) errors.push(`${qa}: unknown source ${r}`);
      if (!key.explanation.trim()) errors.push(`${qa}: missing explanation`);

      if (q.kind === 'action') {
        const correct = q.choices.filter((c) => key.correctChoiceIds.includes(c.id));
        for (const c of correct) {
          if (!c.action) errors.push(`${qa}: correct choice ${c.id} has no action tag`);
          else if (c.action !== evaluation.required) errors.push(`${qa}: answer ${c.action} disagrees with rule engine (${evaluation.required})`);
        }
        for (const c of q.choices.filter((c) => !key.correctChoiceIds.includes(c.id)))
          if (c.action === evaluation.required) errors.push(`${qa}: wrong choice ${c.id} is also the rule engine's answer`);
        if (STOP_FAMILY.includes(evaluation.required)) stopAnswers += 1;
        else proceedAnswers += 1;
      }
    }
    for (const a of s.answers) if (!s.questions.some((q) => q.id === a.questionId)) errors.push(`${at}: orphan answer key ${a.questionId}`);
  }

  // every scenario needs a variant: same concept, different family (guide §6-7, §8)
  for (const s of pack.scenarios) {
    const v = pack.scenarios.some((o) => o.id !== s.id && o.familyId !== s.familyId && o.conceptIds.some((c) => s.conceptIds.includes(c)));
    if (!v) errors.push(`scenario ${s.id}: no variant in another family for 재도전`);
  }
  for (const z of pack.zones.filter((z) => z.status === 'playable'))
    if (!pack.scenarios.some((s) => s.zoneId === z.id)) errors.push(`zone ${z.id} is playable but has no scenarios`);

  // 이론 도감 카드 (§5): 출처·개념 연결 검사
  const cardIds = new Set<string>();
  for (const c of pack.cards ?? []) {
    if (cardIds.has(c.id)) errors.push(`duplicate card id: ${c.id}`);
    cardIds.add(c.id);
    if (!c.points.length) errors.push(`card ${c.id}: no points`);
    if (!c.sourceRefs.length) errors.push(`card ${c.id}: no sources`);
    for (const r of c.sourceRefs) if (!sourceIds.has(r)) errors.push(`card ${c.id}: unknown source ${r}`);
    for (const k of c.conceptIds) if (!conceptIds.has(k)) errors.push(`card ${c.id}: unknown concept ${k}`);
    if (!c.bankConceptIds.length) errors.push(`card ${c.id}: not linked to official bank concept tags`);
  }

  // 초기 오개념 진단 (§5): 정답 행동이 연결된 장면의 규칙 엔진 결과와 같아야 한다
  const misconceptions = new Set(pack.scenarios.map((s) => s.misconceptionId).filter(Boolean));
  const diagIds = new Set<string>();
  for (const d of pack.diagnosis ?? []) {
    if (diagIds.has(d.id)) errors.push(`duplicate diagnosis id: ${d.id}`);
    diagIds.add(d.id);
    const base = pack.scenarios.find((s) => s.id === d.basedOn);
    if (!base) {
      errors.push(`diagnosis ${d.id}: unknown scenario ${d.basedOn}`);
      continue;
    }
    const required = evaluateRules(base.roadState).required;
    const correct = d.choices.find((c) => c.id === d.correctChoiceId);
    if (!correct) errors.push(`diagnosis ${d.id}: correct choice missing`);
    else if (correct.action !== required) errors.push(`diagnosis ${d.id}: answer ${correct.action} disagrees with rule engine (${required})`);
    for (const c of d.choices) {
      if (c.id !== d.correctChoiceId && c.action === required) errors.push(`diagnosis ${d.id}: wrong choice ${c.id} is also the rule engine's answer`);
      if (c.misconceptionId && !misconceptions.has(c.misconceptionId)) errors.push(`diagnosis ${d.id}: misconception ${c.misconceptionId} is not used by any scenario`);
    }
    if (new Set(d.choices.map((c) => c.id)).size !== d.choices.length) errors.push(`diagnosis ${d.id}: duplicate choice ids`);
  }
  if ((pack.diagnosis ?? []).length && pack.diagnosis.length !== 6) warnings.push(`diagnosis has ${pack.diagnosis.length} questions (guide: 6)`);

  if (proceedAnswers < Math.ceil((proceedAnswers + stopAnswers) * 0.25)) warnings.push(`answers lean to 정지: ${proceedAnswers} proceed vs ${stopAnswers} stop/yield`);

  return {
    errors,
    warnings,
    stats: {
      scenarios: pack.scenarios.length,
      questions: questionIds.size,
      proceedAnswers,
      stopAnswers,
      families: new Set(pack.scenarios.map((s) => s.familyId)).size,
      concepts: pack.concepts.length,
    },
  };
}

/** Learner-facing projection: strips answers, explanations, per-choice feedback and source details. */
export function toPublicScenario(s: Scenario, conditionParts: ConditionLine[]) {
  return {
    id: s.id,
    revision: s.revision,
    familyId: s.familyId,
    zoneId: s.zoneId,
    title: s.title,
    goal: s.goal,
    roadState: s.roadState,
    conceptIds: s.conceptIds,
    hint: s.hint,
    label: scenarioLabel(s),
    conditionLines: conditionParts.map(lineText),
    conditionParts,
    questions: s.questions.map((q) => ({
      id: q.id,
      revision: q.revision,
      kind: q.kind,
      prompt: q.prompt,
      requiredSelectionCount: q.requiredSelectionCount,
      conceptIds: q.conceptIds,
      // action tags reveal the engine's vocabulary, not the answer, but strip them anyway
      choices: q.choices.map((c) => ({ id: c.id, text: c.text })),
    })),
  };
}

/** 화면 라벨: AI 1차 대조만 했고 사람 전문가 검수 전임을 그대로 밝힌다. */
export function scenarioLabel(s: Scenario): string {
  return s.review.factualStatus === 'ai_first_check_needs_expert' ? `${s.review.label} · AI 1차 법령 대조 · 전문가 검수 필요` : `${s.review.label} · 법규 검수 필요`;
}
