// Storage for 부릉면허. PgRepo talks to Heroku Postgres (DATABASE_URL, tables license_*);
// MemoryRepo is used when DATABASE_URL is absent (local dev, tests). Same async API.
import { migrate } from './migrations.js';

const clone = (v) => (v == null ? v : structuredClone(v));
const ms = (d) => (d == null ? null : new Date(d).getTime());

export class MemoryRepo {
  constructor() {
    this.label = 'memory';
    this.learners = new Map();
    this.byToken = new Map();
    this.sessions = new Map();
    this.attempts = new Map(); // learnerId -> Map(eventId -> attempt)
    this.progress = new Map(); // learnerId -> Map(conceptId -> row)
    this.exams = new Map();
    this.reports = [];
    this.diagnoses = new Map();
  }
  async migrate() {
    return [];
  }
  async ping() {
    return true;
  }
  async createLearner(l) {
    const row = { ...l, createdAt: Date.now() };
    this.learners.set(l.id, row);
    this.byToken.set(l.tokenHash, l.id);
    return clone(row);
  }
  async findLearnerByTokenHash(hash) {
    const id = this.byToken.get(hash);
    return id ? clone(this.learners.get(id)) : null;
  }
  async updateLearner(id, patch) {
    const row = this.learners.get(id);
    if (!row) return null;
    Object.assign(row, patch);
    return clone(row);
  }
  async createSession(s) {
    this.sessions.set(s.id, clone(s));
    return clone(s);
  }
  async getSession(id) {
    return clone(this.sessions.get(id) ?? null);
  }
  async saveSession(s) {
    this.sessions.set(s.id, clone({ ...s, updatedAt: Date.now() }));
  }
  /** Inserts unless (learnerId, eventId) exists; returns the stored attempt either way. */
  async insertAttempt(a) {
    let m = this.attempts.get(a.learnerId);
    if (!m) this.attempts.set(a.learnerId, (m = new Map()));
    const prev = m.get(a.eventId);
    if (prev) return { inserted: false, attempt: clone(prev) };
    m.set(a.eventId, clone(a));
    return { inserted: true, attempt: clone(a) };
  }
  async listAttempts(learnerId) {
    return [...(this.attempts.get(learnerId)?.values() ?? [])].sort((x, y) => x.createdAt - y.createdAt).map(clone);
  }
  async getProgress(learnerId) {
    return [...(this.progress.get(learnerId)?.values() ?? [])].map(clone);
  }
  async saveProgress(learnerId, row) {
    let m = this.progress.get(learnerId);
    if (!m) this.progress.set(learnerId, (m = new Map()));
    m.set(row.conceptId, clone(row));
  }
  async createExam(e) {
    this.exams.set(e.id, clone(e));
    return clone(e);
  }
  async getExam(id) {
    return clone(this.exams.get(id) ?? null);
  }
  async findActiveExam(learnerId, now) {
    for (const e of this.exams.values()) if (e.learnerId === learnerId && !e.submittedAt && e.expiresAt > now) return clone(e);
    return null;
  }
  async listExams(learnerId) {
    return [...this.exams.values()].filter((e) => e.learnerId === learnerId).sort((a, b) => b.startedAt - a.startedAt).map(clone);
  }
  /** Saves one answer only while the exam is open (before expiry, not submitted). */
  async setExamAnswer(id, itemId, choiceIds, now) {
    const e = this.exams.get(id);
    if (!e || e.submittedAt || e.expiresAt <= now) return false;
    e.answers[itemId] = [...choiceIds];
    return true;
  }
  /** Finalizes once; a second call returns the stored result. */
  async finalizeExam(id, submittedAt, result) {
    const e = this.exams.get(id);
    if (!e) return null;
    if (!e.submittedAt) {
      e.submittedAt = submittedAt;
      e.result = clone(result);
    }
    return clone(e);
  }
  async insertReport(r) {
    this.reports.push(clone({ ...r, createdAt: Date.now() }));
  }
  async listSessions(learnerId) {
    return [...this.sessions.values()].filter((s) => s.learnerId === learnerId).map(clone);
  }
  /* ---- 기기 이전 코드 (§15) ---- */
  async createTransferCode({ codeHash, learnerId, expiresAt, now }) {
    this.codes ??= new Map();
    for (const c of this.codes.values()) if (c.learnerId === learnerId && !c.usedAt) c.usedAt = now; // older unused codes stop working
    this.codes.set(codeHash, { codeHash, learnerId, createdAt: now, expiresAt, usedAt: null });
  }
  async countTransferCodes(learnerId, since) {
    return [...(this.codes?.values() ?? [])].filter((c) => c.learnerId === learnerId && c.createdAt >= since).length;
  }
  /** Single-use: marks the code used and re-keys the learner in one step (JS is single-threaded here). */
  async redeemTransferCode({ codeHash, newTokenHash, now }) {
    const c = this.codes?.get(codeHash);
    if (!c || c.usedAt || c.expiresAt <= now) return null;
    const learner = this.learners.get(c.learnerId);
    if (!learner) return null;
    c.usedAt = now;
    this.byToken.delete(learner.tokenHash);
    learner.tokenHash = newTokenHash;
    this.byToken.set(newTokenHash, learner.id);
    return { id: learner.id, licenseType: learner.licenseType };
  }
  /* ---- admin (§16) ---- */
  async createDraft(d) {
    this.drafts ??= new Map();
    this.drafts.set(d.id, clone({ ...d, createdAt: Date.now(), updatedAt: Date.now() }));
    return clone(this.drafts.get(d.id));
  }
  async listDrafts() {
    return [...(this.drafts?.values() ?? [])].sort((a, b) => b.createdAt - a.createdAt).map(clone);
  }
  async getDraft(id) {
    return clone(this.drafts?.get(id) ?? null);
  }
  async updateDraft(id, patch) {
    const d = this.drafts?.get(id);
    if (!d) return null;
    Object.assign(d, clone(patch), { updatedAt: Date.now() });
    return clone(d);
  }
  async insertPackVersion(v) {
    this.packs ??= new Map();
    if (this.packs.has(v.version)) return false;
    this.packs.set(v.version, clone({ ...v, publishedAt: Date.now(), withdrawnAt: null, withdrawnReason: null }));
    return true;
  }
  async listPackVersions() {
    return [...(this.packs?.values() ?? [])].sort((a, b) => b.publishedAt - a.publishedAt).map(({ pack, ...rest }) => clone({ ...rest, scenarioCount: pack.scenarios.length }));
  }
  async latestPublishedPack() {
    const live = [...(this.packs?.values() ?? [])].filter((p) => !p.withdrawnAt).sort((a, b) => b.publishedAt - a.publishedAt)[0];
    return live ? clone(live) : null;
  }
  async withdrawPack(version, reason) {
    const p = this.packs?.get(version);
    if (!p || p.withdrawnAt) return false;
    p.withdrawnAt = Date.now();
    p.withdrawnReason = reason;
    return true;
  }
  async listReports() {
    return [...this.reports].sort((a, b) => b.createdAt - a.createdAt).map((r) => clone({ status: 'open', ...r }));
  }
  async updateReport(id, patch) {
    const r = this.reports.find((x) => x.id === id);
    if (!r) return null;
    Object.assign(r, clone(patch), { updatedAt: Date.now() });
    return clone({ status: 'open', ...r });
  }
  async insertAudit(a) {
    this.audit ??= [];
    this.audit.push(clone({ ...a, at: Date.now() }));
  }
  async listAudit(limit = 100) {
    return [...(this.audit ?? [])].reverse().slice(0, limit).map(clone);
  }
  async getDiagnosis(learnerId) {
    return clone(this.diagnoses.get(learnerId) ?? null);
  }
  async saveDiagnosis(learnerId, d) {
    const prev = this.diagnoses.get(learnerId);
    this.diagnoses.set(learnerId, clone({ ...d, createdAt: prev?.createdAt ?? Date.now(), updatedAt: Date.now() }));
  }
}

export class PgRepo {
  /** @param {{ query: (text: string, params?: unknown[]) => Promise<{ rows: any[] }> }} db */
  constructor(db, label = 'postgres') {
    this.db = db;
    this.label = label;
  }
  async migrate() {
    return migrate(this.db);
  }
  async ping() {
    await this.db.query('SELECT 1');
    return true;
  }
  async createLearner(l) {
    await this.db.query(`INSERT INTO license_learners (id, token_hash, license_type) VALUES ($1, $2, $3)`, [l.id, l.tokenHash, l.licenseType]);
    return { ...l, createdAt: Date.now() };
  }
  async findLearnerByTokenHash(hash) {
    const r = await this.db.query(
      `UPDATE license_learners SET last_seen_at = now() WHERE token_hash = $1 RETURNING id, token_hash, license_type, created_at`,
      [hash],
    );
    const row = r.rows[0];
    return row ? { id: row.id, tokenHash: row.token_hash, licenseType: row.license_type, createdAt: ms(row.created_at) } : null;
  }
  async updateLearner(id, patch) {
    const r = await this.db.query(`UPDATE license_learners SET license_type = COALESCE($2, license_type) WHERE id = $1 RETURNING id, license_type`, [id, patch.licenseType ?? null]);
    return r.rows[0] ? { id, licenseType: r.rows[0].license_type } : null;
  }
  #session(row) {
    return {
      id: row.id,
      learnerId: row.learner_id,
      mode: row.mode,
      zoneId: row.zone_id,
      contentVersion: row.content_version,
      status: row.status,
      targetCount: row.target_count,
      activeSeconds: row.active_seconds,
      data: row.data,
      createdAt: ms(row.created_at),
      updatedAt: ms(row.updated_at),
    };
  }
  async createSession(s) {
    await this.db.query(
      `INSERT INTO license_sessions (id, learner_id, mode, zone_id, content_version, status, target_count, active_seconds, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
      [s.id, s.learnerId, s.mode, s.zoneId ?? null, s.contentVersion, s.status, s.targetCount, s.activeSeconds, JSON.stringify(s.data)],
    );
    return s;
  }
  async getSession(id) {
    const r = await this.db.query(`SELECT * FROM license_sessions WHERE id = $1`, [id]);
    return r.rows[0] ? this.#session(r.rows[0]) : null;
  }
  async saveSession(s) {
    await this.db.query(`UPDATE license_sessions SET status = $2, active_seconds = $3, data = $4::jsonb, updated_at = now() WHERE id = $1`, [
      s.id,
      s.status,
      s.activeSeconds,
      JSON.stringify(s.data),
    ]);
  }
  #attempt(row) {
    return {
      learnerId: row.learner_id,
      eventId: row.event_id,
      sessionId: row.session_id,
      itemKind: row.item_kind,
      itemId: row.item_id,
      itemRevision: row.item_revision,
      familyId: row.family_id,
      answers: row.answers,
      result: row.result,
      correct: row.correct,
      hintUsed: row.hint_used,
      certainty: row.certainty,
      afterWrong: row.after_wrong,
      activeMs: row.active_ms,
      createdAt: ms(row.created_at),
    };
  }
  async insertAttempt(a) {
    const r = await this.db.query(
      `INSERT INTO license_attempts (learner_id, event_id, session_id, item_kind, item_id, item_revision, family_id, answers, result, correct, hint_used, certainty, after_wrong, active_ms, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13,$14, to_timestamp($15 / 1000.0))
       ON CONFLICT (learner_id, event_id) DO NOTHING RETURNING *`,
      [a.learnerId, a.eventId, a.sessionId, a.itemKind, a.itemId, a.itemRevision, a.familyId, JSON.stringify(a.answers), JSON.stringify(a.result), a.correct, a.hintUsed, a.certainty, a.afterWrong, a.activeMs, a.createdAt],
    );
    if (r.rows[0]) return { inserted: true, attempt: this.#attempt(r.rows[0]) };
    const prev = await this.db.query(`SELECT * FROM license_attempts WHERE learner_id = $1 AND event_id = $2`, [a.learnerId, a.eventId]);
    return { inserted: false, attempt: this.#attempt(prev.rows[0]) };
  }
  async listAttempts(learnerId) {
    const r = await this.db.query(`SELECT * FROM license_attempts WHERE learner_id = $1 ORDER BY created_at ASC LIMIT 20000`, [learnerId]);
    return r.rows.map((row) => this.#attempt(row));
  }
  async getProgress(learnerId) {
    const r = await this.db.query(`SELECT * FROM license_concept_progress WHERE learner_id = $1`, [learnerId]);
    return r.rows.map((row) => ({ conceptId: row.concept_id, state: row.state, evidence: row.evidence, nextReviewAt: ms(row.next_review_at), updatedAt: ms(row.updated_at) }));
  }
  async saveProgress(learnerId, row) {
    await this.db.query(
      `INSERT INTO license_concept_progress (learner_id, concept_id, state, evidence, next_review_at, updated_at)
       VALUES ($1,$2,$3,$4::jsonb, CASE WHEN $5::bigint IS NULL THEN NULL ELSE to_timestamp($5::bigint / 1000.0) END, now())
       ON CONFLICT (learner_id, concept_id) DO UPDATE SET state = EXCLUDED.state, evidence = EXCLUDED.evidence, next_review_at = EXCLUDED.next_review_at, updated_at = now()`,
      [learnerId, row.conceptId, row.state, JSON.stringify(row.evidence), row.nextReviewAt],
    );
  }
  #exam(row) {
    return {
      id: row.id,
      learnerId: row.learner_id,
      mode: row.mode,
      blueprintId: row.blueprint_id,
      contentVersion: row.content_version,
      startedAt: ms(row.started_at),
      expiresAt: ms(row.expires_at),
      submittedAt: ms(row.submitted_at),
      items: row.items,
      answers: row.answers ?? {},
      result: row.result,
    };
  }
  async createExam(e) {
    await this.db.query(
      `INSERT INTO license_exams (id, learner_id, mode, blueprint_id, content_version, started_at, expires_at, items, answers)
       VALUES ($1,$2,$3,$4,$5, to_timestamp($6 / 1000.0), to_timestamp($7 / 1000.0), $8::jsonb, '{}'::jsonb)`,
      [e.id, e.learnerId, e.mode, e.blueprintId, e.contentVersion, e.startedAt, e.expiresAt, JSON.stringify(e.items)],
    );
    return e;
  }
  async getExam(id) {
    const r = await this.db.query(`SELECT * FROM license_exams WHERE id = $1`, [id]);
    return r.rows[0] ? this.#exam(r.rows[0]) : null;
  }
  async findActiveExam(learnerId, now) {
    const r = await this.db.query(
      `SELECT * FROM license_exams WHERE learner_id = $1 AND submitted_at IS NULL AND expires_at > to_timestamp($2 / 1000.0) ORDER BY started_at DESC LIMIT 1`,
      [learnerId, now],
    );
    return r.rows[0] ? this.#exam(r.rows[0]) : null;
  }
  async listExams(learnerId) {
    const r = await this.db.query(`SELECT * FROM license_exams WHERE learner_id = $1 ORDER BY started_at DESC LIMIT 20`, [learnerId]);
    return r.rows.map((row) => this.#exam(row));
  }
  async setExamAnswer(id, itemId, choiceIds, now) {
    const r = await this.db.query(
      `UPDATE license_exams SET answers = jsonb_set(answers, ARRAY[$2::text], $3::jsonb, true)
       WHERE id = $1 AND submitted_at IS NULL AND expires_at > to_timestamp($4 / 1000.0) RETURNING id`,
      [id, itemId, JSON.stringify(choiceIds), now],
    );
    return r.rows.length > 0;
  }
  async finalizeExam(id, submittedAt, result) {
    await this.db.query(`UPDATE license_exams SET submitted_at = to_timestamp($2 / 1000.0), result = $3::jsonb WHERE id = $1 AND submitted_at IS NULL`, [
      id,
      submittedAt,
      JSON.stringify(result),
    ]);
    return this.getExam(id);
  }
  async listSessions(learnerId) {
    const r = await this.db.query(`SELECT * FROM license_sessions WHERE learner_id = $1 ORDER BY created_at ASC LIMIT 2000`, [learnerId]);
    return r.rows.map((row) => this.#session(row));
  }
  /* ---- 기기 이전 코드 (§15) ---- */
  async createTransferCode({ codeHash, learnerId, expiresAt, now }) {
    await this.db.query(`UPDATE license_transfer_codes SET used_at = to_timestamp($2 / 1000.0) WHERE learner_id = $1 AND used_at IS NULL`, [learnerId, now]);
    await this.db.query(`INSERT INTO license_transfer_codes (code_hash, learner_id, created_at, expires_at) VALUES ($1, $2, to_timestamp($3 / 1000.0), to_timestamp($4 / 1000.0))`, [codeHash, learnerId, now, expiresAt]);
  }
  async countTransferCodes(learnerId, since) {
    const r = await this.db.query(`SELECT count(*)::int AS n FROM license_transfer_codes WHERE learner_id = $1 AND created_at >= to_timestamp($2 / 1000.0)`, [learnerId, since]);
    return r.rows[0].n;
  }
  /**
   * One statement = one transaction: the code is consumed only if unused and unexpired, and the learner's token hash
   * is replaced in the same statement. Two devices racing with the same code: exactly one gets a row back.
   */
  async redeemTransferCode({ codeHash, newTokenHash, now }) {
    const r = await this.db.query(
      `WITH c AS (
         UPDATE license_transfer_codes SET used_at = to_timestamp($3 / 1000.0)
         WHERE code_hash = $1 AND used_at IS NULL AND expires_at > to_timestamp($3 / 1000.0)
         RETURNING learner_id
       )
       UPDATE license_learners l SET token_hash = $2, last_seen_at = now() FROM c WHERE l.id = c.learner_id RETURNING l.id, l.license_type`,
      [codeHash, newTokenHash, now],
    );
    const row = r.rows[0];
    return row ? { id: row.id, licenseType: row.license_type } : null;
  }
  /* ---- admin (§16) ---- */
  #draft(row) {
    return {
      id: row.id,
      kind: row.kind,
      itemId: row.item_id,
      revision: row.revision,
      payload: row.payload,
      checks: row.checks,
      review: row.review,
      previewAt: ms(row.preview_at),
      status: row.status,
      publishedVersion: row.published_version,
      createdAt: ms(row.created_at),
      updatedAt: ms(row.updated_at),
    };
  }
  async createDraft(d) {
    const r = await this.db.query(
      `INSERT INTO license_content_drafts (id, kind, item_id, revision, payload, checks, review, status) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8) RETURNING *`,
      [d.id, d.kind, d.itemId, d.revision, JSON.stringify(d.payload), JSON.stringify(d.checks), JSON.stringify(d.review ?? {}), d.status],
    );
    return this.#draft(r.rows[0]);
  }
  async listDrafts() {
    const r = await this.db.query(`SELECT * FROM license_content_drafts ORDER BY created_at DESC LIMIT 500`);
    return r.rows.map((row) => this.#draft(row));
  }
  async getDraft(id) {
    const r = await this.db.query(`SELECT * FROM license_content_drafts WHERE id = $1`, [id]);
    return r.rows[0] ? this.#draft(r.rows[0]) : null;
  }
  async updateDraft(id, patch) {
    const r = await this.db.query(
      `UPDATE license_content_drafts SET
         review = COALESCE($2::jsonb, review),
         preview_at = CASE WHEN $3::bigint IS NULL THEN preview_at ELSE to_timestamp($3::bigint / 1000.0) END,
         status = COALESCE($4, status),
         published_version = COALESCE($5, published_version),
         updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, patch.review ? JSON.stringify(patch.review) : null, patch.previewAt ?? null, patch.status ?? null, patch.publishedVersion ?? null],
    );
    return r.rows[0] ? this.#draft(r.rows[0]) : null;
  }
  async insertPackVersion(v) {
    const r = await this.db.query(
      `INSERT INTO license_content_packs (version, pack, base_version, draft_ids, published_by) VALUES ($1,$2::jsonb,$3,$4::jsonb,$5) ON CONFLICT (version) DO NOTHING RETURNING version`,
      [v.version, JSON.stringify(v.pack), v.baseVersion ?? null, JSON.stringify(v.draftIds ?? []), v.publishedBy],
    );
    return r.rows.length > 0;
  }
  async listPackVersions() {
    const r = await this.db.query(
      `SELECT version, base_version, draft_ids, published_at, published_by, withdrawn_at, withdrawn_reason, jsonb_array_length(pack->'scenarios') AS scenario_count FROM license_content_packs ORDER BY published_at DESC LIMIT 100`,
    );
    return r.rows.map((row) => ({ version: row.version, baseVersion: row.base_version, draftIds: row.draft_ids, publishedAt: ms(row.published_at), publishedBy: row.published_by, withdrawnAt: ms(row.withdrawn_at), withdrawnReason: row.withdrawn_reason, scenarioCount: row.scenario_count }));
  }
  async latestPublishedPack() {
    const r = await this.db.query(`SELECT * FROM license_content_packs WHERE withdrawn_at IS NULL ORDER BY published_at DESC LIMIT 1`);
    const row = r.rows[0];
    return row ? { version: row.version, pack: row.pack, publishedAt: ms(row.published_at) } : null;
  }
  async withdrawPack(version, reason) {
    const r = await this.db.query(`UPDATE license_content_packs SET withdrawn_at = now(), withdrawn_reason = $2 WHERE version = $1 AND withdrawn_at IS NULL RETURNING version`, [version, reason]);
    return r.rows.length > 0;
  }
  async listReports() {
    const r = await this.db.query(`SELECT * FROM license_content_reports ORDER BY created_at DESC LIMIT 500`);
    return r.rows.map((row) => ({ id: row.id, learnerId: row.learner_id, itemKind: row.item_kind, itemId: row.item_id, itemRevision: row.item_revision, reason: row.reason, note: row.note, status: row.status ?? 'open', handler: row.handler, fixedRevision: row.fixed_revision, resolutionNote: row.resolution_note, createdAt: ms(row.created_at), updatedAt: ms(row.updated_at) }));
  }
  async updateReport(id, patch) {
    const r = await this.db.query(
      `UPDATE license_content_reports SET status = COALESCE($2, status), handler = COALESCE($3, handler), fixed_revision = COALESCE($4, fixed_revision), resolution_note = COALESCE($5, resolution_note), updated_at = now() WHERE id = $1 RETURNING id`,
      [id, patch.status ?? null, patch.handler ?? null, patch.fixedRevision ?? null, patch.resolutionNote ?? null],
    );
    if (!r.rows.length) return null;
    return (await this.listReports()).find((x) => x.id === id) ?? null;
  }
  async insertAudit(a) {
    await this.db.query(`INSERT INTO license_admin_audit (id, actor, action, target, detail) VALUES ($1,$2,$3,$4,$5::jsonb)`, [a.id, a.actor, a.action, a.target ?? null, JSON.stringify(a.detail ?? {})]);
  }
  async listAudit(limit = 100) {
    const r = await this.db.query(`SELECT * FROM license_admin_audit ORDER BY at DESC LIMIT $1`, [Math.min(500, limit)]);
    return r.rows.map((row) => ({ id: row.id, at: ms(row.at), actor: row.actor, action: row.action, target: row.target, detail: row.detail }));
  }
  async getDiagnosis(learnerId) {
    const r = await this.db.query(`SELECT * FROM license_diagnoses WHERE learner_id = $1`, [learnerId]);
    const row = r.rows[0];
    return row ? { answers: row.answers, result: row.result, createdAt: ms(row.created_at), updatedAt: ms(row.updated_at) } : null;
  }
  async saveDiagnosis(learnerId, d) {
    await this.db.query(
      `INSERT INTO license_diagnoses (learner_id, answers, result) VALUES ($1, $2::jsonb, $3::jsonb)
       ON CONFLICT (learner_id) DO UPDATE SET answers = EXCLUDED.answers, result = EXCLUDED.result, updated_at = now()`,
      [learnerId, JSON.stringify(d.answers), JSON.stringify(d.result)],
    );
  }
  async insertReport(r) {
    await this.db.query(
      `INSERT INTO license_content_reports (id, learner_id, item_kind, item_id, item_revision, reason, note) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [r.id, r.learnerId ?? null, r.itemKind, r.itemId, r.itemRevision, r.reason, r.note ?? null],
    );
  }
}

/**
 * DATABASE_URL, or — when a Heroku Postgres add-on is attached under a colour name only —
 * the first HEROKU_POSTGRESQL_<COLOR>_URL. Never logged.
 */
export function resolveDatabaseUrl(env = process.env) {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const key = Object.keys(env).filter((k) => /^HEROKU_POSTGRESQL_[A-Z0-9_]+_URL$/.test(k)).sort()[0];
  return key ? env[key] : null;
}

/**
 * Build the repo from the environment. Never logs or exposes the connection string.
 * TLS: Heroku Postgres presents a certificate the pg client cannot chain, so only this pool
 * uses rejectUnauthorized:false (same as the previous server); nothing disables TLS globally.
 */
export async function repoFromEnv(env = process.env) {
  const url = resolveDatabaseUrl(env);
  if (!url) return new MemoryRepo();
  const { default: pg } = await import('pg');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new pg.Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false }, max: 5 });
  pool.on('error', (e) => console.error('pg pool error:', e.message));
  const repo = new PgRepo(pool);
  repo.close = () => pool.end();
  return repo;
}
