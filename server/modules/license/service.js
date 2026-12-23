// Business logic for 부릉면허: guest identity, learning sessions, server-side grading, mastery,
// recommendation, practice assessment (연습 평가). Answers never leave the server before submission.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { gradeScenario, sameChoices, checkSelection } from '../../../shared/license/grading.ts';
import { computeMastery } from '../../../shared/license/mastery.ts';
import { pickNext, pickVariant } from '../../../shared/license/recommend.ts';
import { MASTERY_LABEL } from '../../../shared/license/types.ts';

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

export const LICENSE_TYPES = ['KR_CLASS_1_ORDINARY', 'KR_CLASS_2_ORDINARY'];
export const PRACTICE_EXAM = { questionCount: 40, durationSeconds: 2400 };
const BANK_SESSION_TARGET = 10;
const REVIEW_SESSION_TARGET = 6;
const MAX_ACTIVE_MS = 5 * 60 * 1000; // idle time beyond this is not counted as study time

export const hashToken = (t) => createHash('sha256').update(t).digest('hex');
const EVENT_ID = /^[A-Za-z0-9_-]{8,80}$/;

export function createService({ repo, content, now = () => Date.now(), random = Math.random }) {
  const { pack } = content;

  /* ---------------- identity ---------------- */

  async function createGuest(licenseType) {
    const lt = LICENSE_TYPES.includes(licenseType) ? licenseType : 'KR_CLASS_2_ORDINARY';
    const token = randomBytes(32).toString('base64url');
    const learner = await repo.createLearner({ id: randomUUID(), tokenHash: hashToken(token), licenseType: lt });
    return { token, learner: { id: learner.id, licenseType: lt } };
  }

  async function authenticate(token) {
    if (!token || typeof token !== 'string' || token.length < 40 || token.length > 100) return null;
    return repo.findLearnerByTokenHash(hashToken(token));
  }

  async function setLicenseType(learner, licenseType) {
    if (!LICENSE_TYPES.includes(licenseType)) throw new HttpError(400, 'invalid_license_type');
    await repo.updateLearner(learner.id, { licenseType });
    return { id: learner.id, licenseType };
  }

  /* ---------------- course ---------------- */

  async function course(learner) {
    const attempts = learner ? await repo.listAttempts(learner.id) : [];
    const doneScenarios = new Set(attempts.filter((a) => a.itemKind === 'scenario').map((a) => a.itemId));
    const zones = pack.zones
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((z) => {
        const sc = content.scenarios.filter((s) => s.zoneId === z.id);
        return {
          ...z,
          scenarioCount: sc.length,
          completedCount: sc.filter((s) => doneScenarios.has(s.id)).length,
          playable: z.status === 'playable' ? sc.length > 0 : z.status === 'review' || z.status === 'assessment',
        };
      });
    return {
      contentPack: { id: pack.id, version: pack.version, label: pack.label, status: pack.status, scenarioCount: content.scenarios.length },
      zones,
      bank: content.bankSummary,
      exam: {
        official: {
          available: pack.blueprint.blueprintStatus === 'verified',
          status: pack.blueprint.blueprintStatus,
          reason: '유형별 출제 수·배점·복수 정답 처리 기준을 공식 자료로 아직 확인하지 못해 실전 모의고사는 잠겨 있어요.',
          questionCount: pack.blueprint.questionCount,
          durationSeconds: pack.blueprint.durationSeconds,
          passScore: pack.blueprint.passScore,
        },
        practice: { available: content.usableBank.length >= PRACTICE_EXAM.questionCount, ...PRACTICE_EXAM, label: '연습 평가' },
      },
      learner: learner ? { id: learner.id, licenseType: learner.licenseType } : null,
    };
  }

  /* ---------------- learning sessions ---------------- */

  async function createLearningSession(learner, body) {
    const mode = body?.mode;
    let zoneId = null;
    let targetCount;
    if (mode === 'zone') {
      const zone = pack.zones.find((z) => z.id === body.zoneId);
      if (!zone) throw new HttpError(404, 'zone_not_found');
      if (zone.status !== 'playable') throw new HttpError(409, 'zone_not_playable', '아직 준비 중인 구간이에요.');
      zoneId = zone.id;
      targetCount = Math.min(zone.decisionBudget, content.scenarios.filter((s) => s.zoneId === zone.id).length);
    } else if (mode === 'bank') {
      if (!content.usableBank.length) throw new HttpError(409, 'bank_unavailable', '공식 문항을 아직 불러오지 못했어요.');
      targetCount = BANK_SESSION_TARGET;
    } else if (mode === 'review') {
      targetCount = REVIEW_SESSION_TARGET;
    } else throw new HttpError(400, 'invalid_mode');
    const conceptFilter = typeof body?.conceptId === 'string' && body.conceptId.length < 60 ? body.conceptId : null;
    const session = {
      id: randomUUID(),
      learnerId: learner.id,
      mode,
      zoneId,
      contentVersion: content.version,
      status: 'active',
      targetCount,
      activeSeconds: 0,
      data: { served: [], current: null, answered: 0, recentFamilies: [], conceptFilter },
      createdAt: now(),
    };
    await repo.createSession(session);
    return publicSession(session);
  }

  function publicSession(s) {
    return { id: s.id, mode: s.mode, zoneId: s.zoneId, status: s.status, targetCount: s.targetCount, answered: s.data.answered, activeSeconds: s.activeSeconds, contentVersion: s.contentVersion };
  }

  async function ownSession(learner, id) {
    const s = await repo.getSession(id);
    // same 404 for "missing" and "someone else's" so ids cannot be probed
    if (!s || s.learnerId !== learner.id) throw new HttpError(404, 'session_not_found');
    return s;
  }

  async function learnerContext(learner) {
    const [attempts, progressRows] = await Promise.all([repo.listAttempts(learner.id), repo.getProgress(learner.id)]);
    const progress = new Map(progressRows.map((p) => [p.conceptId, p]));
    const attempted = new Set(attempts.map((a) => a.itemId));
    const confidentWrong = new Set();
    for (const a of attempts) if (a.itemKind === 'scenario' && !a.correct && a.certainty === 'sure') {
      const sc = content.scenarioById.get(a.itemId);
      if (sc?.misconceptionId) confidentWrong.add(sc.misconceptionId);
    }
    return { attempts, progress, attempted, confidentWrong };
  }

  function serve(item) {
    if (item.kind === 'scenario') return { kind: 'scenario', scenario: content.publicScenario.get(item.id) };
    return { kind: 'bank', item: content.toPublicBank(content.bankById.get(item.id)) };
  }

  async function next(learner, sessionId, { variantOf } = {}) {
    const s = await ownSession(learner, sessionId);
    if (s.contentVersion !== content.version) {
      s.status = 'expired_content';
      await repo.saveSession(s);
      throw new HttpError(409, 'content_version_changed', '콘텐츠가 새 버전으로 바뀌었어요. 새 세션을 시작해 주세요.');
    }
    // resume: an unanswered item stays the current item (no answer leaks, no skipping by refresh)
    if (s.data.current && !s.data.current.answered && !variantOf) return { session: publicSession(s), done: false, ...serve(s.data.current) };
    if (s.data.answered >= s.targetCount && !variantOf) {
      if (s.status !== 'completed') {
        s.status = 'completed';
        await repo.saveSession(s);
      }
      return { session: publicSession(s), done: true, summary: await sessionSummary(learner, s) };
    }
    const ctx = await learnerContext(learner);
    let pick = null;
    if (variantOf) {
      const base = content.scenarioById.get(String(variantOf));
      if (!base || !s.data.served.some((x) => x.id === base.id)) throw new HttpError(404, 'item_not_in_session');
      const v = pickVariant(content.scenarios, base, ctx.attempted);
      if (!v) throw new HttpError(404, 'no_variant');
      pick = { kind: 'scenario', id: v.id, revision: v.revision, familyId: v.familyId, retryOf: base.id };
    } else if (s.mode === 'zone') {
      const servedIds = new Set(s.data.served.map((x) => x.id));
      const candidates = content.scenarios.filter((sc) => sc.zoneId === s.zoneId && !servedIds.has(sc.id));
      const chosen = pickNext(candidates, { now: now(), progress: ctx.progress, attempted: ctx.attempted, recentFamilies: s.data.recentFamilies, confidentWrong: ctx.confidentWrong });
      if (chosen) pick = { kind: 'scenario', id: chosen.id, revision: chosen.revision, familyId: chosen.familyId };
    } else if (s.mode === 'bank') {
      pick = pickBank(s, ctx, false);
    } else if (s.mode === 'review') {
      const servedIds = new Set(s.data.served.map((x) => x.id));
      const weak = content.scenarios.filter((sc) => !servedIds.has(sc.id) && sc.conceptIds.some((c) => ['recheck', 'practicing', 'new'].includes(ctx.progress.get(c)?.state ?? '')));
      const chosen = pickNext(weak, { now: now(), progress: ctx.progress, attempted: ctx.attempted, recentFamilies: s.data.recentFamilies, confidentWrong: ctx.confidentWrong });
      if (chosen && (ctx.progress.size > 0)) pick = { kind: 'scenario', id: chosen.id, revision: chosen.revision, familyId: chosen.familyId };
      else pick = pickBank(s, ctx, true);
    }
    if (!pick) {
      s.status = 'completed';
      await repo.saveSession(s);
      return { session: publicSession(s), done: true, summary: await sessionSummary(learner, s) };
    }
    pick.servedAt = now();
    pick.answered = false;
    s.data.current = pick;
    s.data.served.push({ kind: pick.kind, id: pick.id });
    s.data.recentFamilies = [...s.data.recentFamilies, pick.familyId].slice(-5);
    await repo.saveSession(s);
    return { session: publicSession(s), done: false, ...serve(pick), retryOf: pick.retryOf ?? null };
  }

  function pickBank(s, ctx, wrongOnly) {
    const servedIds = new Set(s.data.served.map((x) => x.id));
    const lastByItem = new Map();
    for (const a of ctx.attempts) if (a.itemKind === 'bank') lastByItem.set(a.itemId, a.correct);
    let pool = content.usableBank.filter((i) => !servedIds.has(i.id));
    if (s.data.conceptFilter) pool = pool.filter((i) => i.conceptIds.includes(s.data.conceptFilter));
    if (wrongOnly) pool = pool.filter((i) => lastByItem.get(i.id) === false);
    else {
      const fresh = pool.filter((i) => !lastByItem.has(i.id));
      pool = fresh.length ? fresh : pool;
    }
    if (!pool.length) return null;
    const item = pool[Math.floor(random() * pool.length)];
    return { kind: 'bank', id: item.id, revision: item.revision, familyId: item.sourceFamilyId };
  }

  async function attempt(learner, sessionId, body) {
    const s = await ownSession(learner, sessionId);
    const eventId = body?.eventId;
    if (typeof eventId !== 'string' || !EVENT_ID.test(eventId)) throw new HttpError(400, 'invalid_event_id');
    const itemKind = body.itemKind;
    const itemId = String(body.itemId ?? '');
    const served = s.data.served.find((x) => x.id === itemId && x.kind === itemKind);
    if (!served) throw new HttpError(404, 'item_not_in_session');
    const answers = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : null;
    if (!answers) throw new HttpError(400, 'invalid_answers');
    const hintUsed = body.hintUsed === true;
    const certainty = body.certainty === 'unsure' ? 'unsure' : 'sure';
    const activeMs = Math.max(0, Math.min(MAX_ACTIVE_MS, Number(body.activeMs) || 0));
    const t = now();

    // earlier wrong answer on the same item → this attempt does not count as independent evidence
    const prior = (await repo.listAttempts(learner.id)).filter((a) => a.itemId === itemId);
    const afterWrong = prior.some((a) => !a.correct);

    let result;
    let correct;
    let familyId;
    let revision;
    if (itemKind === 'scenario') {
      const sc = content.scenarioById.get(itemId);
      if (!sc) throw new HttpError(404, 'item_not_found');
      for (const q of sc.questions) {
        const sel = answers[q.id] ?? [];
        if (checkSelection(q, sel)) throw new HttpError(400, 'invalid_choice', `${q.id}: 보기에 없는 선택`);
      }
      const g = gradeScenario(sc, answers);
      correct = g.actionCorrect;
      familyId = sc.familyId;
      revision = sc.revision;
      const variant = pickVariant(content.scenarios, sc, new Set(prior.map((a) => a.itemId).concat(itemId)));
      const aq = sc.questions.find((q) => q.kind === 'action');
      const akey = sc.answers.find((a) => a.questionId === aq.id);
      const chosen = aq.choices.find((c) => (answers[aq.id] ?? [])[0] === c.id);
      result = {
        kind: 'scenario',
        // revealed only after submission, for the replay animation
        chosenAction: chosen?.action ?? 'unknown',
        correctAction: aq.choices.find((c) => c.id === akey.correctChoiceIds[0])?.action ?? 'unknown',
        actionCorrect: g.actionCorrect,
        reasonCorrect: g.reasonCorrect,
        allCorrect: g.allCorrect,
        questions: g.results,
        outcome: g.actionCorrect ? sc.outcome.correct : sc.outcome.unsafe,
        // a wrong action on a 'go' scene is safe-but-not-mastered; on a 'stop' scene the replay stops before the conflict
        sources: sc.sourceRefs.map((id) => sourceRef(id)),
        variantAvailable: !!variant,
        label: `${sc.review.label} · 법규 검수 필요`,
      };
    } else if (itemKind === 'bank') {
      const item = content.bankById.get(itemId);
      if (!item || !item.usable) throw new HttpError(404, 'item_not_found');
      const sel = answers[item.id] ?? [];
      if (checkSelection(item, sel)) throw new HttpError(400, 'invalid_choice');
      const uniq = [...new Set(sel)];
      correct = uniq.length > 0 && sameChoices(uniq, item.correctChoiceIds);
      familyId = item.sourceFamilyId;
      revision = item.revision;
      result = {
        kind: 'bank',
        correct,
        selected: uniq,
        correctChoiceIds: item.correctChoiceIds,
        explanation: item.explanation,
        explanationLabel: '공식 문제은행 해설',
        sources: [sourceRef(item.sourceId)],
        label: item.label,
      };
    } else throw new HttpError(400, 'invalid_item_kind');

    const { inserted, attempt: stored } = await repo.insertAttempt({
      learnerId: learner.id,
      eventId,
      sessionId: s.id,
      itemKind,
      itemId,
      itemRevision: revision,
      familyId,
      answers,
      result,
      correct,
      hintUsed,
      certainty,
      afterWrong,
      activeMs,
      createdAt: t,
    });
    if (!inserted) {
      // duplicate delivery (retry after a dropped connection): same result, nothing counted twice
      return { duplicate: true, result: stored.result, session: publicSession(s), mastery: [] };
    }

    let mastery = [];
    if (itemKind === 'scenario') mastery = await updateMastery(learner, content.scenarioById.get(itemId), result, { hintUsed, afterWrong, certainty, at: t });
    if (s.data.current?.id === itemId) s.data.current.answered = true;
    s.data.answered += 1;
    s.activeSeconds += Math.round(activeMs / 1000);
    await repo.saveSession(s);
    return { duplicate: false, result, session: publicSession(s), mastery };
  }

  async function updateMastery(learner, sc, result, { hintUsed, afterWrong, certainty, at }) {
    const rows = new Map((await repo.getProgress(learner.id)).map((p) => [p.conceptId, p]));
    const out = [];
    for (const conceptId of sc.conceptIds) {
      const prev = rows.get(conceptId);
      const evidence = [
        ...(prev?.evidence ?? []),
        { scenarioId: sc.id, familyId: sc.familyId, at, actionCorrect: result.actionCorrect, reasonCorrect: result.reasonCorrect, hintUsed, afterWrong, certainty },
      ].slice(-30);
      const { state, nextReviewAt } = computeMastery(evidence, at);
      const row = { conceptId, state, evidence, nextReviewAt, updatedAt: at };
      await repo.saveProgress(learner.id, row);
      out.push({ conceptId, title: content.conceptById.get(conceptId)?.title, state, label: MASTERY_LABEL[state], previous: prev?.state ?? null });
    }
    return out;
  }

  function sourceRef(id) {
    const s = content.sourceById.get(id);
    return s ? { id, title: s.title, url: s.url, publisher: s.publisher, verification: s.verification } : { id, title: id };
  }

  async function sessionSummary(learner, s) {
    const attempts = (await repo.listAttempts(learner.id)).filter((a) => a.sessionId === s.id);
    const correct = attempts.filter((a) => a.correct).length;
    return { answered: attempts.length, correct, activeSeconds: s.activeSeconds, mode: s.mode, zoneId: s.zoneId };
  }

  /* ---------------- progress ---------------- */

  async function progress(learner) {
    const [rows, attempts, exams] = await Promise.all([repo.getProgress(learner.id), repo.listAttempts(learner.id), repo.listExams(learner.id)]);
    const byId = new Map(rows.map((r) => [r.conceptId, r]));
    const concepts = pack.concepts.map((c) => {
      const r = byId.get(c.id);
      return { id: c.id, title: c.title, domain: c.domain, criticalSafety: c.criticalSafety, summary: c.summary, state: r?.state ?? null, label: r ? MASTERY_LABEL[r.state] : '아직 안 만남', nextReviewAt: r?.nextReviewAt ?? null };
    });
    const bankAttempts = attempts.filter((a) => a.itemKind === 'bank');
    const lastBank = new Map();
    for (const a of bankAttempts) lastBank.set(a.itemId, a.correct);
    const activeSeconds = Math.round(attempts.reduce((n, a) => n + (a.activeMs || 0), 0) / 1000);
    return {
      concepts,
      bank: { answered: lastBank.size, correctNow: [...lastBank.values()].filter(Boolean).length, toReview: [...lastBank.values()].filter((v) => !v).length, totalUsable: content.usableBank.length },
      scenarios: { answered: new Set(attempts.filter((a) => a.itemKind === 'scenario').map((a) => a.itemId)).size, total: content.scenarios.length },
      activeSeconds,
      exams: exams.filter((e) => e.submittedAt).map((e) => ({ id: e.id, submittedAt: e.submittedAt, correct: e.result?.correct, total: e.result?.total, practiceRate: e.result?.practiceRate })),
      note: '숙련도 단계는 이 앱 안에서의 학습 기록이에요. 실제 운전 능력이나 시험 합격을 뜻하지 않아요.',
    };
  }

  /* ---------------- exams ---------------- */

  async function startExam(learner, body) {
    const mode = body?.mode ?? 'practice';
    if (mode === 'official') {
      if (pack.blueprint.blueprintStatus !== 'verified')
        throw new HttpError(409, 'blueprint_unverified', '실전 모의고사는 유형별 출제 수와 배점이 공식 자료로 확인된 뒤에 열려요. 지금은 연습 평가를 이용해 주세요.');
    }
    if (mode !== 'practice' && mode !== 'official') throw new HttpError(400, 'invalid_mode');
    const t = now();
    const active = await repo.findActiveExam(learner.id, t);
    if (active) return examView(active, t);

    const attempts = await repo.listAttempts(learner.id);
    const seenFamilies = new Set(attempts.map((a) => a.familyId));
    const pastExams = await repo.listExams(learner.id);
    const examFamilies = new Set(pastExams.flatMap((e) => e.items.map((i) => i.familyId)));
    const usable = content.usableBank;
    const unseen = usable.filter((i) => !seenFamilies.has(i.sourceFamilyId) && !examFamilies.has(i.sourceFamilyId));
    const fallback = usable.filter((i) => !seenFamilies.has(i.sourceFamilyId) && examFamilies.has(i.sourceFamilyId));
    const lastResort = usable.filter((i) => seenFamilies.has(i.sourceFamilyId));
    const picked = [];
    for (const pool of [unseen, fallback, lastResort]) {
      const p = pool.slice();
      while (p.length && picked.length < PRACTICE_EXAM.questionCount) picked.push(p.splice(Math.floor(random() * p.length), 1)[0]);
    }
    if (picked.length < PRACTICE_EXAM.questionCount) throw new HttpError(409, 'not_enough_items', '평가에 쓸 문항이 부족해요. 학습 모드를 이용해 주세요.');
    const items = picked.map((i, order) => ({
      itemId: i.id,
      revision: i.revision,
      order,
      familyId: i.sourceFamilyId,
      reused: seenFamilies.has(i.sourceFamilyId) ? 'seen_in_learning' : examFamilies.has(i.sourceFamilyId) ? 'seen_in_previous_assessment' : null,
    }));
    const exam = {
      id: randomUUID(),
      learnerId: learner.id,
      mode: 'practice',
      blueprintId: 'practice-40-own-format',
      contentVersion: content.version,
      startedAt: t,
      expiresAt: t + PRACTICE_EXAM.durationSeconds * 1000,
      submittedAt: null,
      items,
      answers: {},
      result: null,
    };
    await repo.createExam(exam);
    return examView(exam, t);
  }

  async function ownExam(learner, id) {
    const e = await repo.getExam(id);
    if (!e || e.learnerId !== learner.id) throw new HttpError(404, 'exam_not_found');
    return e;
  }

  function examView(e, t) {
    const base = {
      id: e.id,
      mode: e.mode,
      label: '연습 평가',
      notice: '공식 문제은행 문항으로 만든 연습용 평가예요. 결과는 "연습 정답률"이며 실제 학과시험 점수나 합격 여부로 바꿔 읽을 수 없어요.',
      startedAt: e.startedAt,
      expiresAt: e.expiresAt,
      serverNow: t,
      submitted: !!e.submittedAt,
      reusedCount: e.items.filter((i) => i.reused).length,
      answers: e.answers,
    };
    if (!e.submittedAt) {
      return { ...base, items: e.items.map((it) => ({ order: it.order, ...content.toPublicBank(content.bankById.get(it.itemId)) })) };
    }
    return {
      ...base,
      result: e.result,
      items: e.items.map((it) => {
        const item = content.bankById.get(it.itemId);
        const sel = e.answers[it.itemId] ?? [];
        return {
          order: it.order,
          ...content.toPublicBank(item),
          selected: sel,
          correct: sel.length > 0 && sameChoices(sel, item.correctChoiceIds),
          correctChoiceIds: item.correctChoiceIds,
          explanation: item.explanation,
        };
      }),
    };
  }

  async function getExam(learner, id) {
    let e = await ownExam(learner, id);
    const t = now();
    if (!e.submittedAt && t >= e.expiresAt) e = await finalize(e, e.expiresAt, 'timeout');
    return examView(e, t);
  }

  async function answerExam(learner, id, itemId, body) {
    const e = await ownExam(learner, id);
    const t = now();
    const it = e.items.find((x) => x.itemId === itemId);
    if (!it) throw new HttpError(404, 'item_not_in_exam');
    const item = content.bankById.get(itemId);
    const sel = body?.choiceIds;
    const err = checkSelection(item, sel);
    if (err) throw new HttpError(400, 'invalid_choice');
    if (e.submittedAt) throw new HttpError(409, 'exam_submitted');
    if (t >= e.expiresAt) throw new HttpError(409, 'exam_expired', '평가 시간이 끝났어요.');
    const ok = await repo.setExamAnswer(id, itemId, [...new Set(sel)], t);
    if (!ok) throw new HttpError(409, 'exam_closed');
    return { ok: true, itemId, saved: [...new Set(sel)], expiresAt: e.expiresAt, serverNow: t };
  }

  async function submitExam(learner, id) {
    let e = await ownExam(learner, id);
    const t = now();
    if (!e.submittedAt) e = await finalize(e, Math.min(t, e.expiresAt), t >= e.expiresAt ? 'timeout' : 'submitted');
    return examView(e, t);
  }

  async function finalize(e, submittedAt, reason) {
    const fresh = (await repo.getExam(e.id)) ?? e; // answers saved up to this moment
    if (fresh.submittedAt) return fresh;
    const per = fresh.items.map((it) => {
      const item = content.bankById.get(it.itemId);
      const sel = fresh.answers[it.itemId] ?? [];
      return { item, answered: sel.length > 0, correct: sel.length > 0 && sameChoices(sel, item.correctChoiceIds) };
    });
    const correct = per.filter((p) => p.correct).length;
    const total = per.length;
    const byConcept = new Map();
    for (const p of per)
      for (const c of p.item.conceptIds) {
        const v = byConcept.get(c) ?? { conceptId: c, total: 0, correct: 0 };
        v.total += 1;
        v.correct += p.correct ? 1 : 0;
        byConcept.set(c, v);
      }
    const critical = new Set(pack.concepts.filter((c) => c.criticalSafety).map((c) => c.id));
    const result = {
      correct,
      total,
      unanswered: per.filter((p) => !p.answered).length,
      practiceRate: Math.round((correct / total) * 100),
      reason,
      byConcept: [...byConcept.values()].sort((a, b) => b.total - a.total),
      criticalSafetyMisses: [...byConcept.values()].filter((v) => critical.has(v.conceptId) && v.correct < v.total).map((v) => v.conceptId),
      officialCriteria: { KR_CLASS_1_ORDINARY: 70, KR_CLASS_2_ORDINARY: 60, note: '실제 학과시험 기준(공단 안내). 연습 정답률과 직접 비교할 수 없어요.' },
      productTarget: { value: 85, note: '제품 내부 목표(검증된 모의고사 기준). 이 연습 평가는 검증 전 형식이에요.' },
    };
    return repo.finalizeExam(e.id, submittedAt, result);
  }

  /* ---------------- reports ---------------- */

  async function report(learner, body) {
    const itemKind = body?.itemKind;
    const itemId = String(body?.itemId ?? '');
    const reason = String(body?.reason ?? '');
    if (!['scenario', 'bank'].includes(itemKind)) throw new HttpError(400, 'invalid_item_kind');
    const exists = itemKind === 'scenario' ? content.scenarioById.has(itemId) : content.bankById.has(itemId);
    if (!exists) throw new HttpError(404, 'item_not_found');
    if (!reason || reason.length > 60) throw new HttpError(400, 'invalid_reason');
    const note = typeof body.note === 'string' ? body.note.slice(0, 1000) : null;
    const item = itemKind === 'scenario' ? content.scenarioById.get(itemId) : content.bankById.get(itemId);
    await repo.insertReport({ id: randomUUID(), learnerId: learner?.id ?? null, itemKind, itemId, itemRevision: item.revision, reason, note });
    return { ok: true };
  }

  return { createGuest, authenticate, setLicenseType, course, createLearningSession, next, attempt, progress, startExam, getExam, answerExam, submitExam, report };
}
