// Business logic for 부릉면허: guest identity, learning sessions, server-side grading, mastery,
// recommendation, practice assessment (연습 평가). Answers never leave the server before submission.
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { gradeScenario, sameChoices, checkSelection } from '../../../shared/license/grading.ts';
import { computeMastery, REVIEW_STEP_LABEL } from '../../../shared/license/mastery.ts';
import { pickNext, pickVariant } from '../../../shared/license/recommend.ts';
import { MASTERY_LABEL } from '../../../shared/license/types.ts';
import { scenarioLabel } from '../../../shared/license/validate.ts';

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
const MAX_HEARTBEAT_MS = 2 * 60 * 1000; // one heartbeat can add at most 2 minutes of active time
const LEARNING_BUDGET_SECONDS = 80 * 60; // §5: 학습 80분 + 평가 40분
const DOMAIN_ORDER = ['기본 신호', '보행자 보호', '진로와 우선관계', '회전교차로', '차로와 표지', '속도와 제동', '주정차', '고속도로', '다양한 이용자', '악조건', '운전자 의무', '사고와 차량관리', '면허·행정'];

export const hashToken = (t) => createHash('sha256').update(t).digest('hex');
const EVENT_ID = /^[A-Za-z0-9_-]{8,80}$/;

export function createService({ repo, content, now = () => Date.now(), random = Math.random }) {
  // content can be swapped in place when an admin publishes a ContentPack, so always read through `content`
  const P = () => content.pack;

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

  /* ---------------- 기기 이전 코드 (§15) ---------------- */

  const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
  const TRANSFER_TTL_MS = 10 * 60 * 1000;
  const normalizeCode = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  async function createTransferCode(learner) {
    const t = now();
    if ((await repo.countTransferCodes(learner.id, t - 60 * 60 * 1000)) >= 6) throw new HttpError(429, 'too_many_codes', '코드는 한 시간에 6번까지 만들 수 있어요.');
    const raw = Array.from({ length: 12 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(''); // ~59 bits
    const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
    const expiresAt = t + TRANSFER_TTL_MS;
    await repo.createTransferCode({ codeHash: hashToken('transfer:' + raw), learnerId: learner.id, expiresAt, now: t });
    return { code, expiresAt, serverNow: t, singleUse: true };
  }

  async function redeemTransferCode(current, body) {
    const raw = normalizeCode(body?.code);
    if (raw.length !== 12) throw new HttpError(400, 'invalid_code', '코드 12자리를 확인해 주세요.');
    const token = randomBytes(32).toString('base64url');
    const moved = await repo.redeemTransferCode({ codeHash: hashToken('transfer:' + raw), newTokenHash: hashToken(token), now: now() });
    // same message for wrong / used / expired codes so codes cannot be probed
    if (!moved) throw new HttpError(404, 'code_not_valid', '코드가 틀렸거나, 이미 썼거나, 시간이 지났어요.');
    return {
      token,
      learner: moved,
      replacedGuestOnThisDevice: !!current && current.id !== moved.id,
      note: '기록을 이 기기로 옮겼어요. 원래 기기의 게스트 열쇠는 더 이상 쓰이지 않아요. 이 기기에 있던 다른 게스트 기록은 합치지 않았어요(같은 풀이를 두 번 세지 않도록).',
    };
  }

  /* ---------------- course ---------------- */

  async function course(learner) {
    const attempts = learner ? await repo.listAttempts(learner.id) : [];
    const diagnosis = learner ? await repo.getDiagnosis(learner.id) : null;
    const time = learner ? await studyTime(learner) : null;
    const doneScenarios = new Set(attempts.filter((a) => a.itemKind === 'scenario').map((a) => a.itemId));
    const zones = P().zones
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
      contentPack: { id: P().id, version: P().version, label: P().label, status: P().status, scenarioCount: content.scenarios.length },
      zones,
      bank: content.bankSummary,
      exam: {
        official: {
          available: P().blueprint.blueprintStatus === 'verified',
          status: P().blueprint.blueprintStatus,
          reason: '유형별 출제 수·배점·복수 정답 처리 기준이 공식 자료에 공개되어 있지 않아(2026-12-23 확인) 실전 모의고사는 잠겨 있어요. 임의로 배점을 만들지 않아요.',
          checkedSources: P().blueprint.verificationEvidence,
          questionCount: P().blueprint.questionCount,
          durationSeconds: P().blueprint.durationSeconds,
          passScore: P().blueprint.passScore,
        },
        practice: { available: content.usableBank.length >= PRACTICE_EXAM.questionCount, ...PRACTICE_EXAM, label: '연습 평가' },
      },
      learner: learner ? { id: learner.id, licenseType: learner.licenseType } : null,
      diagnosis: {
        questionCount: (P().diagnosis ?? []).length,
        done: !!diagnosis,
        weakConceptIds: diagnosis?.result?.weakConceptIds ?? [],
        recommendedZoneId: diagnosis?.result?.recommendedZoneId ?? null,
      },
      cards: { count: (P().cards ?? []).length },
      time,
    };
  }

  /* ---------------- 시간 관리 (§5) ---------------- */

  async function studyTime(learner) {
    const sessions = await repo.listSessions(learner.id);
    const activeSeconds = sessions.reduce((n, s) => n + (s.activeSeconds || 0), 0);
    const first = sessions.length ? Math.min(...sessions.map((s) => s.createdAt || now())) : null;
    const last = sessions.length ? Math.max(...sessions.map((s) => s.updatedAt || s.createdAt || now())) : null;
    return {
      activeSeconds,
      elapsedSeconds: first ? Math.max(0, Math.round((last - first) / 1000)) : 0,
      learningBudgetSeconds: LEARNING_BUDGET_SECONDS,
      note: '학습 시간은 화면을 보고 참여한 시간만 세요. 오래 자리를 비운 시간과 실제 흐른 시간은 따로 보여요.',
    };
  }

  async function heartbeat(learner, sessionId, body) {
    const s = await ownSession(learner, sessionId);
    const seq = Number(body?.seq);
    if (!Number.isInteger(seq) || seq < 1 || seq > 1e7) throw new HttpError(400, 'invalid_seq');
    const ms = Math.max(0, Math.min(MAX_HEARTBEAT_MS, Number(body?.activeMs) || 0));
    const last = s.data.lastBeatSeq ?? 0;
    if (seq <= last) return { duplicate: true, session: publicSession(s) };
    s.data.lastBeatSeq = seq;
    s.data.activeMs = (s.data.activeMs ?? 0) + ms;
    s.activeSeconds = Math.round(s.data.activeMs / 1000);
    await repo.saveSession(s);
    return { duplicate: false, session: publicSession(s) };
  }

  /* ---------------- 출발과 진단 (§5) ---------------- */

  function publicDiagnosis() {
    return (P().diagnosis ?? []).map((d) => {
      const sc = content.scenarioById.get(d.basedOn);
      return {
        id: d.id,
        prompt: d.prompt,
        conditionLines: sc ? content.publicScenario.get(sc.id)?.conditionLines ?? [] : [],
        conditionParts: sc ? content.publicScenario.get(sc.id)?.conditionParts ?? [] : [],
        choices: d.choices.map((c) => ({ id: c.id, text: c.text })),
      };
    });
  }

  async function getDiagnosis(learner) {
    const saved = await repo.getDiagnosis(learner.id);
    return { questions: publicDiagnosis(), result: saved?.result ?? null };
  }

  async function submitDiagnosis(learner, body) {
    const qs = P().diagnosis ?? [];
    const answers = body?.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : null;
    if (!answers) throw new HttpError(400, 'invalid_answers');
    const certainty = body?.certainty && typeof body.certainty === 'object' ? body.certainty : {};
    const results = [];
    for (const d of qs) {
      const sel = answers[d.id];
      if (typeof sel !== 'string' || !d.choices.some((c) => c.id === sel)) throw new HttpError(400, 'invalid_choice', `${d.id}: 답을 골라 주세요.`);
      const chosen = d.choices.find((c) => c.id === sel);
      const correct = sel === d.correctChoiceId;
      results.push({
        id: d.id,
        selected: sel,
        correct,
        correctChoiceId: d.correctChoiceId,
        explanation: d.explanation,
        misconceptionId: correct ? null : (chosen.misconceptionId ?? null),
        certainty: certainty[d.id] === 'unsure' ? 'unsure' : 'sure',
        conceptIds: d.conceptIds,
        basedOn: d.basedOn,
      });
    }
    const wrong = results.filter((r) => !r.correct);
    const weakConceptIds = [...new Set(wrong.flatMap((r) => r.conceptIds))];
    const firstWrongZone = wrong.length ? content.scenarioById.get(wrong[0].basedOn)?.zoneId : null;
    const result = {
      correct: results.length - wrong.length,
      total: results.length,
      items: results,
      weakConceptIds,
      weakConcepts: weakConceptIds.map((id) => ({ id, title: content.conceptById.get(id)?.title ?? id })),
      misconceptionIds: [...new Set(wrong.map((r) => r.misconceptionId).filter(Boolean))],
      recommendedZoneId: firstWrongZone ?? 'prep',
      note: '진단은 학습 순서를 정하는 데만 써요. 점수나 합격 가능성이 아니에요.',
      at: now(),
    };
    await repo.saveDiagnosis(learner.id, { answers, result });
    return result;
  }

  /* ---------------- 이론 도감 (§5) ---------------- */

  function cards() {
    const bankCount = (ids) => content.usableBank.filter((i) => i.conceptIds.some((c) => ids.includes(c))).length;
    const list = (P().cards ?? []).map((c) => ({
      ...c,
      bankCount: bankCount(c.bankConceptIds),
      scenarioCount: content.scenarios.filter((s) => s.conceptIds.some((k) => c.conceptIds.includes(k))).length,
      sources: c.sourceRefs.map((id) => sourceRef(id)),
    }));
    const domains = DOMAIN_ORDER.filter((d) => list.some((c) => c.domain === d)).map((d) => ({ domain: d, cards: list.filter((c) => c.domain === d) }));
    return { domains, count: list.length, note: '핵심 카드는 법령 원문에서 옮긴 사실만 담았어요. 자세한 문항은 연결된 공식 문제은행 문항으로 풀어 보세요.' };
  }

  /* ---------------- learning sessions ---------------- */

  async function createLearningSession(learner, body) {
    const mode = body?.mode;
    let zoneId = null;
    let targetCount;
    if (mode === 'zone') {
      const zone = P().zones.find((z) => z.id === body.zoneId);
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
    const conceptFilter =
      typeof body?.conceptId === 'string' && body.conceptId.length < 200
        ? body.conceptId.split(',').map((c) => c.trim()).filter((c) => /^[a-z0-9_]{1,40}$/.test(c)).slice(0, 6)
        : null;
    if (conceptFilter && mode === 'bank' && !content.usableBank.some((i) => i.conceptIds.some((c) => conceptFilter.includes(c))))
      throw new HttpError(404, 'concept_not_found', '이 개념에 연결된 공식 문항이 없어요.');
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
    const [attempts, progressRows, diagnosis] = await Promise.all([repo.listAttempts(learner.id), repo.getProgress(learner.id), repo.getDiagnosis(learner.id)]);
    const progress = new Map(progressRows.map((p) => [p.conceptId, p]));
    const attempted = new Set(attempts.map((a) => a.itemId));
    const confidentWrong = new Set();
    for (const a of attempts) if (a.itemKind === 'scenario' && !a.correct && a.certainty === 'sure') {
      const sc = content.scenarioById.get(a.itemId);
      if (sc?.misconceptionId) confidentWrong.add(sc.misconceptionId);
    }
    // 초기 진단에서 드러난 오개념·약한 개념이 추천 우선순위의 씨앗이 된다
    for (const m of diagnosis?.result?.misconceptionIds ?? []) confidentWrong.add(m);
    const diagnosed = new Set(diagnosis?.result?.weakConceptIds ?? []);
    return { attempts, progress, attempted, confidentWrong, diagnosed };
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
    } else if (s.mode === 'zone' && (pick = dueReview(s, ctx))) {
      // 약점 정비소 예약 복습(+5/+20/+60분)이 돌아오면 구간 중간에 끼워 넣는다
    } else if (s.mode === 'zone') {
      const servedIds = new Set(s.data.served.map((x) => x.id));
      const candidates = content.scenarios.filter((sc) => sc.zoneId === s.zoneId && !servedIds.has(sc.id));
      const chosen = pickNext(candidates, { now: now(), progress: ctx.progress, attempted: ctx.attempted, recentFamilies: s.data.recentFamilies, confidentWrong: ctx.confidentWrong, diagnosed: ctx.diagnosed });
      if (chosen) pick = { kind: 'scenario', id: chosen.id, revision: chosen.revision, familyId: chosen.familyId };
    } else if (s.mode === 'bank') {
      pick = pickBank(s, ctx, false);
    } else if (s.mode === 'review') {
      const servedIds = new Set(s.data.served.map((x) => x.id));
      const weak = content.scenarios.filter((sc) => !servedIds.has(sc.id) && sc.conceptIds.some((c) => ['recheck', 'practicing', 'new'].includes(ctx.progress.get(c)?.state ?? '')));
      const chosen = pickNext(weak, { now: now(), progress: ctx.progress, attempted: ctx.attempted, recentFamilies: s.data.recentFamilies, confidentWrong: ctx.confidentWrong, diagnosed: ctx.diagnosed });
      if (chosen && (ctx.progress.size > 0)) pick = { kind: 'scenario', id: chosen.id, revision: chosen.revision, familyId: chosen.familyId };
      else pick = pickBank(s, ctx, true);
    }
    if (!pick) {
      s.status = 'completed';
      await repo.saveSession(s);
      return { session: publicSession(s), done: true, summary: await sessionSummary(learner, s) };
    }
    pick.servedAt = now();
    if (pick.review) s.data.lastReviewAt = s.data.served.length;
    pick.answered = false;
    s.data.current = pick;
    s.data.served.push({ kind: pick.kind, id: pick.id });
    s.data.recentFamilies = [...s.data.recentFamilies, pick.familyId].slice(-5);
    await repo.saveSession(s);
    return { session: publicSession(s), done: false, ...serve(pick), retryOf: pick.retryOf ?? null, reviewDue: pick.review ?? null };
  }

  /** A concept whose 복습 시각 has come: serve a scene of it this learner has not seen in this session (at most every 3rd item). */
  function dueReview(s, ctx) {
    if (s.data.lastReviewAt != null && s.data.served.length - s.data.lastReviewAt < 3) return null;
    const t = now();
    const due = [...ctx.progress.values()]
      .filter((p) => p.nextReviewAt != null && p.nextReviewAt <= t && p.state !== 'new')
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
    const servedIds = new Set(s.data.served.map((x) => x.id));
    for (const p of due) {
      const cands = content.scenarios.filter((sc) => sc.conceptIds.includes(p.conceptId) && !servedIds.has(sc.id));
      const chosen = pickNext(cands, { now: t, progress: ctx.progress, attempted: ctx.attempted, recentFamilies: s.data.recentFamilies, confidentWrong: ctx.confidentWrong, diagnosed: ctx.diagnosed });
      if (chosen)
        return {
          kind: 'scenario',
          id: chosen.id,
          revision: chosen.revision,
          familyId: chosen.familyId,
          review: { conceptId: p.conceptId, title: content.conceptById.get(p.conceptId)?.title ?? p.conceptId, step: REVIEW_STEP_LABEL[p.state] },
        };
    }
    return null;
  }

  function pickBank(s, ctx, wrongOnly) {
    const servedIds = new Set(s.data.served.map((x) => x.id));
    const lastByItem = new Map();
    for (const a of ctx.attempts) if (a.itemKind === 'bank') lastByItem.set(a.itemId, a.correct);
    let pool = content.usableBank.filter((i) => !servedIds.has(i.id));
    const cf = s.data.conceptFilter ? [].concat(s.data.conceptFilter) : null;
    if (cf?.length) pool = pool.filter((i) => i.conceptIds.some((c) => cf.includes(c)));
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
        label: scenarioLabel(sc),
        legal: sc.legalReview ? { status: sc.legalReview.status, checkedAt: sc.legalReview.checkedAt, checkedBy: sc.legalReview.checkedBy, refs: sc.legalReview.refs.map((r) => ({ ...r, sourceTitle: content.sourceById.get(r.sourceId)?.title, url: content.sourceById.get(r.sourceId)?.url })) } : null,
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
    // active time comes from heartbeats (화면 활성 시간); sessions without any heartbeat fall back to answer time
    if (!s.data.lastBeatSeq) s.activeSeconds += Math.round(activeMs / 1000);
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
    const concepts = P().concepts.map((c) => {
      const r = byId.get(c.id);
      return { id: c.id, title: c.title, domain: c.domain, criticalSafety: c.criticalSafety, summary: c.summary, state: r?.state ?? null, label: r ? MASTERY_LABEL[r.state] : '아직 안 만남', nextReviewAt: r?.nextReviewAt ?? null };
    });
    const bankAttempts = attempts.filter((a) => a.itemKind === 'bank');
    const lastBank = new Map();
    for (const a of bankAttempts) lastBank.set(a.itemId, a.correct);
    const time = await studyTime(learner);
    const activeSeconds = time.activeSeconds;
    const t = now();
    const schedule = rows
      .filter((r) => r.nextReviewAt != null && r.state !== 'new')
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
      .map((r) => ({ conceptId: r.conceptId, title: content.conceptById.get(r.conceptId)?.title ?? r.conceptId, state: r.state, label: MASTERY_LABEL[r.state], step: REVIEW_STEP_LABEL[r.state], dueAt: r.nextReviewAt, dueInSeconds: Math.max(0, Math.round((r.nextReviewAt - t) / 1000)) }));
    return {
      time,
      schedule,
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
      if (P().blueprint.blueprintStatus !== 'verified')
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
    const critical = new Set(P().concepts.filter((c) => c.criticalSafety).map((c) => c.id));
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

  return { createTransferCode, redeemTransferCode, createGuest, authenticate, setLicenseType, course, createLearningSession, next, attempt, heartbeat, progress, getDiagnosis, submitDiagnosis, cards, startExam, getExam, answerExam, submitExam, report };
}
