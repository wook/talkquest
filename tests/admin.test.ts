/* eslint-disable @typescript-eslint/no-explicit-any -- plain JS server modules */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
// @ts-expect-error plain JS server module
import { createApp } from '../server/app.js';
// @ts-expect-error plain JS server module
import { MemoryRepo, PgRepo } from '../server/modules/license/repo.js';
// @ts-expect-error plain JS server module
import { loadContent } from '../server/modules/license/content.js';
// @ts-expect-error plain JS server module
import { createService } from '../server/modules/license/service.js';
// @ts-expect-error plain JS server module
import { createAdmin } from '../server/modules/license/admin.js';

const TOKEN = 'test-admin-token-0123456789';

async function boot(repo: any, adminToken?: string) {
  const content = loadContent();
  const service = createService({ repo, content });
  const admin = createAdmin({ repo, content });
  const root = mkdtempSync(join(tmpdir(), 'bureung-admin-'));
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>부릉면허</title>');
  const app = createApp({ staticRoot: root, service, repo, admin, adminToken, rate: { windowMs: 60_000, max: 10_000 } });
  return new Promise<{ server: Server; base: string; content: any }>((res) => {
    const server = app.listen(0, () => {
      const a = server.address();
      res({ server, base: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`, content });
    });
  });
}
const req = (base: string) => async (method: string, path: string, body?: unknown, token?: string) => {
  const r = await fetch(base + path, { method, headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: r.status, json };
};

describe('admin is off without ADMIN_TOKEN', () => {
  it('every admin route is a plain 404 (also with a short token)', async () => {
    for (const t of [undefined, 'short']) {
      const { server, base } = await boot(new MemoryRepo(), t);
      const call = req(base);
      expect(await call('GET', '/api/license/v1/admin/overview')).toEqual({ status: 404, json: { error: 'not_found' } });
      expect((await call('POST', '/api/license/v1/admin/drafts', {}, 'anything')).status).toBe(404);
      expect((await call('GET', '/api/license/v1/admin')).status).toBe(404);
      server.close();
    }
  });
});

for (const kind of ['memory', 'pglite'] as const) {
  describe(`admin flow (${kind})`, () => {
    let server: Server;
    let call: ReturnType<typeof req>;
    let content: any;
    beforeAll(async () => {
      let repo: any = new MemoryRepo();
      if (kind === 'pglite') {
        repo = new PgRepo(new PGlite());
        await repo.migrate();
        await repo.migrate();
      }
      const b = await boot(repo, TOKEN);
      server = b.server;
      content = b.content;
      call = req(b.base);
    });
    afterAll(() => server.close());

    it('rejects a wrong token with 401', async () => {
      expect((await call('GET', '/api/license/v1/admin/overview', undefined, 'wrong-token-wrong-token')).status).toBe(401);
      expect((await call('GET', '/api/license/v1/admin/overview')).status).toBe(401);
    });

    it('draft → checks → preview → review → publish ContentPack → withdraw, with audit and report triage', async () => {
      const A = '/api/license/v1/admin';
      const base = structuredClone(content.scenarioById.get('sig-green-clear'));
      // a changed published scene must raise its revision
      const sameRev = await call('POST', `${A}/drafts`, { kind: 'scenario', payload: { ...base, title: '바뀐 제목' } }, TOKEN);
      expect(sameRev.status).toBe(201);
      expect(sameRev.json.checks.ok).toBe(false);
      expect(sameRev.json.checks.errors.join(' ')).toMatch(/higher revision/);
      // a wrong answer key is caught by the rule engine
      const broken = structuredClone(base);
      broken.id = 'adm-broken';
      broken.familyId = 'fam-adm-broken';
      broken.revision = 1;
      broken.answers[0].correctChoiceIds = [broken.questions[0].choices.find((c: any) => !base.answers[0].correctChoiceIds.includes(c.id)).id];
      const bad = await call('POST', `${A}/drafts`, { kind: 'scenario', payload: broken }, TOKEN);
      expect(bad.json.checks.ok).toBe(false);
      expect(bad.json.checks.errors.join(' ')).toMatch(/rule engine/);
      expect((await call('POST', `${A}/drafts/${bad.json.id}/preview`, {}, TOKEN)).status).toBe(409);

      const good = await call('POST', `${A}/drafts`, { kind: 'scenario', payload: { ...base, revision: base.revision + 1, title: '녹색, 건너편도 비었어요 (수정)' } }, TOKEN);
      expect(good.json.checks.ok).toBe(true);
      const pv = await call('GET', `${A}/drafts/${good.json.id}`, undefined, TOKEN);
      expect(pv.json.engine.required).toBe('proceed');
      expect(pv.json.conditionLines.length).toBeGreaterThan(0);

      // not ready: no review, no preview
      let pub = await call('POST', `${A}/content-packs`, { version: 'pack-2026-12-23a', draftIds: [good.json.id] }, TOKEN);
      expect(pub.status).toBe(409);
      expect(pub.json.message).toMatch(/검토/);
      expect((await call('PATCH', `${A}/drafts/${good.json.id}/review`, { factualStatus: 'reviewed', rightsStatus: 'own_content' }, TOKEN)).status).toBe(400);
      expect((await call('PATCH', `${A}/drafts/${good.json.id}/review`, { factualStatus: 'ai_first_check_needs_expert', rightsStatus: 'own_content', reviewer: '홍길동', reviewedAt: '2026-12-23', lawRefs: '별표2 녹색 1' }, TOKEN)).status).toBe(200);
      pub = await call('POST', `${A}/content-packs`, { version: 'pack-2026-12-23a', draftIds: [good.json.id] }, TOKEN);
      expect(pub.json.message).toMatch(/샘플 재생/);
      await call('POST', `${A}/drafts/${good.json.id}/preview`, {}, TOKEN);

      // a learner session on the old version
      const g = await call('POST', '/api/license/v1/guest-session', {});
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' }, g.json.token);
      await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, g.json.token);

      pub = await call('POST', `${A}/content-packs`, { version: 'pack-2026-12-23a', draftIds: [good.json.id] }, TOKEN);
      expect(pub.status).toBe(201);
      expect((await call('GET', '/api/license/v1/course')).json.contentPack.version).toBe('pack-2026-12-23a');
      expect(content.scenarioById.get('sig-green-clear').revision).toBe(base.revision + 1);
      expect((await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, g.json.token)).json.error).toBe('content_version_changed');
      // same version twice is refused; the draft is already published
      expect((await call('POST', `${A}/content-packs`, { version: 'pack-2026-12-23a', draftIds: [good.json.id] }, TOKEN)).status).toBe(409);

      const w = await call('POST', `${A}/content-packs/pack-2026-12-23a/withdraw`, { reason: '테스트 철회' }, TOKEN);
      expect(w.json.active).toBe('dev-example-v2');
      expect((await call('GET', `${A}/content-packs`, undefined, TOKEN)).json[0].withdrawnReason).toBe('테스트 철회');

      // reports
      await call('POST', '/api/license/v1/content-reports', { itemKind: 'scenario', itemId: 'sig-green-clear', reason: 'learner_report' });
      const reps = await call('GET', `${A}/reports`, undefined, TOKEN);
      expect(reps.json[0].status).toBe('open');
      const up = await call('PATCH', `${A}/reports/${reps.json[0].id}`, { status: 'fixed', handler: '홍길동', fixedRevision: base.revision + 1 }, TOKEN);
      expect(up.json).toMatchObject({ status: 'fixed', handler: '홍길동' });
      expect((await call('PATCH', `${A}/reports/${reps.json[0].id}`, { status: 'weird' }, TOKEN)).status).toBe(400);

      const audit = (await call('GET', `${A}/audit`, undefined, TOKEN)).json.map((a: any) => a.action);
      for (const a of ['draft.create', 'draft.review', 'draft.preview', 'pack.publish', 'pack.withdraw', 'report.update']) expect(audit).toContain(a);
    });
  });
}
