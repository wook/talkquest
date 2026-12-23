// 관리자 화면 (guide §16): 초안 등록 → 자동 검사 → 내용·권리 검토 → 샘플 재생 → ContentPack 공개, 신고 처리, AdminAudit.
// Enabled only when ADMIN_TOKEN is set (>= 16 chars). Without it every /admin route is a plain 404.
import express from 'express';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { validatePack, toPublicScenario } from '../../../shared/license/validate.ts';
import { evaluateRules, conditionParts } from '../../../shared/license/rules.ts';
import { loadContent } from './content.js';
import { HttpError } from './service.js';

const digest = (s) => createHash('sha256').update(String(s)).digest();
export const MIN_ADMIN_TOKEN = 16;
const VERSION_RE = /^[a-z0-9][a-z0-9.-]{2,40}$/;
const REPORT_STATUS = ['open', 'triaged', 'fixed', 'rejected'];
const FACTUAL = ['draft_needs_legal_review', 'ai_first_check_needs_expert', 'reviewed', 'rejected'];
const RIGHTS = ['own_content', 'fact_reference_only', 'licensed', 'unverified'];

export function adminEnabled(token) {
  return typeof token === 'string' && token.length >= MIN_ADMIN_TOKEN;
}

/** Applies one draft to a pack copy: scenarios/cards are replaced by id (revision must grow) or added. */
function applyDraft(pack, d) {
  const list = d.kind === 'scenario' ? pack.scenarios : pack.cards;
  const i = list.findIndex((x) => x.id === d.itemId);
  if (i >= 0) list[i] = structuredClone(d.payload);
  else list.push(structuredClone(d.payload));
}

export function createAdmin({ repo, content, now = () => Date.now() }) {
  const audit = (action, target, detail = {}) => repo.insertAudit({ id: randomUUID(), actor: 'admin', action, target, detail });

  /** 자동 검사: 정답 개수·보기 ID·중복·출처·필수 조건·규칙 엔진·버전(revision) — 사람의 법규 대조를 대신하지 않음 */
  function check(kind, payload) {
    const errors = [];
    const warnings = [];
    if (kind !== 'scenario' && kind !== 'card') return { ok: false, errors: ['kind must be scenario or card'], warnings };
    if (!payload || typeof payload !== 'object' || typeof payload.id !== 'string' || !/^[a-z0-9-]{3,60}$/.test(payload.id)) return { ok: false, errors: ['payload.id missing or invalid'], warnings };
    const pack = structuredClone(content.pack);
    const list = kind === 'scenario' ? pack.scenarios : pack.cards;
    const existing = list.find((x) => x.id === payload.id);
    if (kind === 'scenario') {
      if (!Number.isInteger(payload.revision) || payload.revision < 1) errors.push('revision must be a positive integer');
      if (existing && !(payload.revision > existing.revision)) errors.push(`published scene ${payload.id} has revision ${existing.revision}; a change needs a higher revision (공개 문항은 덮어쓰지 않음)`);
      if (payload.review?.factualStatus === 'reviewed') errors.push("factualStatus 'reviewed' is set only through the review step with a named reviewer");
    }
    try {
      applyDraft(pack, { kind, itemId: payload.id, payload });
      const v = validatePack(pack);
      for (const e of v.errors) if (e.includes(payload.id) || !e.startsWith('scenario ')) errors.push(e);
      warnings.push(...v.warnings);
    } catch (e) {
      errors.push(`invalid structure: ${e instanceof Error ? e.message : e}`);
    }
    if (JSON.stringify(payload).length > 60_000) errors.push('payload too large');
    return { ok: errors.length === 0, errors: [...new Set(errors)], warnings, checkedAt: now(), isUpdateOf: existing ? existing.revision : null };
  }

  async function createDraft(body) {
    const kind = body?.kind;
    const payload = body?.payload;
    const checks = check(kind, payload);
    const d = await repo.createDraft({
      id: randomUUID(),
      kind: kind === 'card' ? 'card' : 'scenario',
      itemId: String(payload?.id ?? '').slice(0, 60),
      revision: Number(payload?.revision) || 1,
      payload: payload ?? {},
      checks,
      review: {},
      status: checks.ok ? 'checked' : 'draft',
    });
    await audit('draft.create', d.id, { kind: d.kind, itemId: d.itemId, ok: checks.ok, errors: checks.errors.length });
    return d;
  }

  async function getDraft(id) {
    const d = await repo.getDraft(id);
    if (!d) throw new HttpError(404, 'draft_not_found');
    return d;
  }

  async function preview(id) {
    const d = await getDraft(id);
    if (d.kind === 'card') return { draft: d, card: d.payload };
    const s = d.payload;
    let engine = null;
    let parts = [];
    let pub = null;
    try {
      engine = evaluateRules(s.roadState);
      parts = conditionParts(s.roadState);
      pub = toPublicScenario(s, parts);
    } catch {
      /* broken roadState: checks already report it */
    }
    return { draft: d, scenario: pub, answers: s.answers, engine, conditionLines: pub?.conditionLines ?? [], conditionParts: parts };
  }

  async function markPreviewed(id) {
    const d = await getDraft(id);
    if (!d.checks?.ok) throw new HttpError(409, 'checks_failed', '자동 검사를 통과한 초안만 샘플 재생 완료로 표시할 수 있어요.');
    const out = await repo.updateDraft(id, { previewAt: now() });
    await audit('draft.preview', id, {});
    return out;
  }

  async function review(id, body) {
    const d = await getDraft(id);
    const factualStatus = body?.factualStatus;
    const rightsStatus = body?.rightsStatus;
    if (!FACTUAL.includes(factualStatus)) throw new HttpError(400, 'invalid_factual_status');
    if (!RIGHTS.includes(rightsStatus)) throw new HttpError(400, 'invalid_rights_status');
    const reviewer = typeof body.reviewer === 'string' ? body.reviewer.trim().slice(0, 80) : '';
    const reviewedAt = typeof body.reviewedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.reviewedAt) ? body.reviewedAt : null;
    if (!reviewer || !reviewedAt) throw new HttpError(400, 'reviewer_required', '확인자 이름과 확인일(YYYY-MM-DD)을 적어 주세요.');
    const rev = {
      factualStatus,
      rightsStatus,
      reviewer,
      reviewedAt,
      lawRefs: typeof body.lawRefs === 'string' ? body.lawRefs.slice(0, 2000) : '',
      rightsEvidence: typeof body.rightsEvidence === 'string' ? body.rightsEvidence.slice(0, 2000) : '',
      attribution: typeof body.attribution === 'string' ? body.attribution.slice(0, 500) : '',
      notes: typeof body.notes === 'string' ? body.notes.slice(0, 2000) : '',
    };
    const status = factualStatus === 'rejected' ? 'rejected' : d.checks?.ok ? 'reviewed' : d.status;
    const out = await repo.updateDraft(id, { review: rev, status });
    await audit('draft.review', id, { factualStatus, rightsStatus, reviewer });
    return out;
  }

  async function publish(body) {
    const version = String(body?.version ?? '');
    if (!VERSION_RE.test(version)) throw new HttpError(400, 'invalid_version', '버전은 소문자·숫자·점·하이픈 3~41자예요.');
    if (version === content.pack.version) throw new HttpError(409, 'version_in_use');
    const ids = Array.isArray(body?.draftIds) ? body.draftIds.map(String).slice(0, 100) : [];
    if (!ids.length) throw new HttpError(400, 'no_drafts');
    const drafts = [];
    for (const id of ids) {
      const d = await getDraft(id);
      const why = [];
      if (!d.checks?.ok) why.push('자동 검사 실패');
      if (!d.review?.reviewer) why.push('내용·권리 검토 없음');
      if (d.review?.factualStatus === 'rejected' || d.review?.factualStatus === 'draft_needs_legal_review') why.push('사실 검토 미완료');
      if (d.review?.rightsStatus === 'unverified') why.push('권리 미확인');
      if (!d.previewAt) why.push('샘플 재생 안 함');
      if (d.status === 'published') why.push('이미 공개됨');
      if (why.length) throw new HttpError(409, 'draft_not_ready', `${d.itemId}: ${why.join(', ')}`);
      drafts.push(d);
    }
    const pack = structuredClone(content.pack);
    const base = pack.version;
    for (const d of drafts) {
      const payload = structuredClone(d.payload);
      if (d.kind === 'scenario') {
        // the review step decides the public factual status; tooling never claims an expert review by itself
        payload.review = { ...(payload.review ?? {}), factualStatus: d.review.factualStatus, rightsStatus: 'own_content', label: '개발용 예시' };
        if (d.review.factualStatus === 'reviewed') Object.assign(payload.review, { reviewer: d.review.reviewer, reviewedAt: d.review.reviewedAt });
        else delete payload.review.reviewer;
      }
      applyDraft(pack, { ...d, payload });
    }
    pack.version = version;
    const v = validatePack(pack);
    if (v.errors.length) throw new HttpError(409, 'pack_invalid', v.errors.slice(0, 5).join('; '));
    const next = loadContent({ pack });
    const inserted = await repo.insertPackVersion({ version, pack, baseVersion: base, draftIds: ids, publishedBy: 'admin' });
    if (!inserted) throw new HttpError(409, 'version_in_use');
    for (const d of drafts) await repo.updateDraft(d.id, { status: 'published', publishedVersion: version });
    Object.assign(content, next); // in-memory swap; open sessions on the old version get content_version_changed
    await audit('pack.publish', version, { base, drafts: ids.length, scenarios: pack.scenarios.length });
    return { version, base, scenarioCount: pack.scenarios.length, stats: v.stats };
  }

  async function withdraw(version, body) {
    const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    if (!reason) throw new HttpError(400, 'reason_required', '철회 이유를 적어 주세요.');
    const ok = await repo.withdrawPack(version, reason);
    if (!ok) throw new HttpError(404, 'pack_not_found');
    const latest = await repo.latestPublishedPack();
    Object.assign(content, loadContent(latest ? { pack: latest.pack } : {}));
    await audit('pack.withdraw', version, { reason, now: content.pack.version });
    return { withdrawn: version, active: content.pack.version };
  }

  async function updateReport(id, body) {
    const status = body?.status;
    if (status !== undefined && !REPORT_STATUS.includes(status)) throw new HttpError(400, 'invalid_status');
    const patch = {
      status,
      handler: typeof body.handler === 'string' ? body.handler.slice(0, 80) : undefined,
      fixedRevision: Number.isInteger(body.fixedRevision) ? body.fixedRevision : undefined,
      resolutionNote: typeof body.resolutionNote === 'string' ? body.resolutionNote.slice(0, 1000) : undefined,
    };
    const r = await repo.updateReport(String(id), patch);
    if (!r) throw new HttpError(404, 'report_not_found');
    await audit('report.update', String(id), { status, fixedRevision: patch.fixedRevision ?? null });
    return r;
  }

  async function overview() {
    const [drafts, packs, reports] = await Promise.all([repo.listDrafts(), repo.listPackVersions(), repo.listReports()]);
    return {
      active: { version: content.pack.version, source: content.source ?? 'file', scenarios: content.scenarios.length },
      drafts: drafts.length,
      packs: packs.length,
      openReports: reports.filter((r) => r.status === 'open').length,
    };
  }

  return { check, createDraft, getDraft, preview, markPreviewed, review, publish, withdraw, updateReport, overview, audit };
}

/** /api/license/v1/admin router. Authorization: Bearer <ADMIN_TOKEN>, compared in constant time. */
export function adminRouter({ admin, repo, token }) {
  const r = express.Router();
  const want = digest(token);
  r.use((req, res, next) => {
    const h = String(req.headers.authorization || '');
    const got = digest(h.startsWith('Bearer ') ? h.slice(7).trim() : '');
    if (!timingSafeEqual(want, got)) return res.status(401).json({ error: 'admin_unauthorized' });
    next();
  });
  r.use(express.json({ limit: '256kb', strict: true }));
  const wrap = (fn) => async (req, res) => {
    try {
      res.json(await fn(req, res));
    } catch (e) {
      if (e instanceof HttpError) return res.status(e.status).json({ error: e.code, message: e.message !== e.code ? e.message : undefined });
      console.error('admin api error:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'internal_error' });
    }
  };
  r.get('/overview', wrap(() => admin.overview()));
  r.get('/drafts', wrap(() => repo.listDrafts()));
  r.post('/drafts', wrap(async (req, res) => {
    res.status(201);
    return admin.createDraft(req.body);
  }));
  r.post('/drafts/check', wrap((req) => admin.check(req.body?.kind, req.body?.payload)));
  r.get('/drafts/:id', wrap((req) => admin.preview(req.params.id)));
  r.post('/drafts/:id/preview', wrap((req) => admin.markPreviewed(req.params.id)));
  r.patch('/drafts/:id/review', wrap((req) => admin.review(req.params.id, req.body)));
  r.get('/content-packs', wrap(() => repo.listPackVersions()));
  r.post('/content-packs', wrap(async (req, res) => {
    const out = await admin.publish(req.body);
    res.status(201);
    return out;
  }));
  r.post('/content-packs/:version/withdraw', wrap((req) => admin.withdraw(req.params.version, req.body)));
  r.get('/reports', wrap(() => repo.listReports()));
  r.patch('/reports/:id', wrap((req) => admin.updateReport(req.params.id, req.body)));
  r.get('/audit', wrap((req) => repo.listAudit(Number(req.query.limit) || 100)));
  r.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  r.use((err, _req, res, _next) => res.status(err?.type === 'entity.too.large' ? 413 : 400).json({ error: err?.type === 'entity.too.large' ? 'payload_too_large' : 'invalid_json' }));
  return r;
}
