/* eslint-disable @typescript-eslint/no-explicit-any -- the server modules are plain JS; responses are checked field by field */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
// @ts-expect-error plain JS server module
import { createApp } from '../server/app.js';
// @ts-expect-error plain JS server module
import { MemoryRepo, PgRepo, resolveDatabaseUrl } from '../server/modules/license/repo.js';
// @ts-expect-error plain JS server module
import { loadContent } from '../server/modules/license/content.js';
// @ts-expect-error plain JS server module
import { createService } from '../server/modules/license/service.js';

const content = loadContent();

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), 'bureung-static-'));
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>부릉면허</title>' + 'x'.repeat(2000));
  writeFileSync(join(root, 'assets', 'app-abc123.js'), 'console.log(1);'.repeat(200));
  return root;
}

async function start(repo: unknown, clock: { t: number }) {
  const service = createService({ repo, content, now: () => clock.t, random: () => 0.42 });
  const app = createApp({ staticRoot: makeRoot(), service, repo, rate: { windowMs: 60_000, max: 10_000 } });
  return new Promise<{ server: Server; base: string }>((res) => {
    const server = app.listen(0, () => {
      const a = server.address();
      res({ server, base: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}` });
    });
  });
}

function client(base: string) {
  return async function call(method: string, path: string, body?: unknown, token?: string) {
    const r = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not json */
    }
    return { status: r.status, json, text, headers: r.headers };
  };
}

const SECRET_KEYS = ['correctChoiceIds', 'explanation', 'choiceFeedback', 'action', 'answers', 'correctAction'];
function keysOf(o: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(o)) o.forEach((x) => keysOf(x, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) {
    out.add(k);
    keysOf(v, out);
  }
  return out;
}
const leaks = (o: unknown) => SECRET_KEYS.filter((k) => keysOf(o).has(k));

for (const kind of ['memory', 'pglite'] as const) {
  describe(`license API (${kind} store)`, () => {
    let server: Server;
    let call: ReturnType<typeof client>;
    const clock = { t: Date.parse('2026-12-23T01:00:00Z') };
    let token: string;
    beforeAll(async () => {
      let repo;
      if (kind === 'memory') repo = new MemoryRepo();
      else {
        const db = new PGlite();
        repo = new PgRepo(db);
        await repo.migrate();
        await repo.migrate(); // idempotent
      }
      const s = await start(repo, clock);
      server = s.server;
      call = client(s.base);
      const g = await call('POST', '/api/license/v1/guest-session', { licenseType: 'KR_CLASS_1_ORDINARY' });
      expect(g.status).toBe(201);
      token = g.json.token;
      expect(token.length).toBeGreaterThanOrEqual(40);
    });
    afterAll(() => server.close());

    it('course lists zones, bank summary and a locked official exam', async () => {
      const r = await call('GET', '/api/license/v1/course', undefined, token);
      expect(r.status).toBe(200);
      expect(r.json.zones.filter((z: any) => z.status === 'playable').length).toBeGreaterThanOrEqual(3);
      expect(r.json.exam.official.available).toBe(false);
      expect(r.json.exam.official.checkedSources.length).toBeGreaterThanOrEqual(5);
      expect(r.json.exam.official.checkedSources.join(' ')).toContain('시행령 제50조');
      expect(r.json.bank[0].usable).toBeGreaterThan(1000);
      // all 35 동영상 문항 (966~1000) stay 영상 문항 준비 중; none is served as a text item
      expect(r.json.bank[0].videoPending.length).toBe(35);
      expect(r.json.bank[0].videoPending[0]).toBe(966);
      expect(content.usableBank.some((i: any) => i.mediaKind === 'video' || /홈페이지 참조/.test(i.prompt))).toBe(false);
      expect(r.json.learner.licenseType).toBe('KR_CLASS_1_ORDINARY');
    });

    it('every zone of the 120-minute map is playable (no 준비 중)', async () => {
      const r = await call('GET', '/api/license/v1/course', undefined, token);
      expect(r.json.zones.some((z: any) => z.status === 'coming_soon')).toBe(false);
      expect(r.json.zones.find((z: any) => z.id === 'start').playable).toBe(true);
      expect(r.json.zones.find((z: any) => z.id === 'prep').scenarioCount).toBeGreaterThanOrEqual(6);
      expect(r.json.diagnosis).toMatchObject({ questionCount: 6, done: false });
      expect(r.json.cards.count).toBeGreaterThanOrEqual(20);
    });

    it('diagnosis: questions carry no answers; submission seeds weak concepts and a start zone', async () => {
      const g = await call('POST', '/api/license/v1/guest-session', {});
      const tk = g.json.token;
      const d = await call('GET', '/api/license/v1/diagnosis', undefined, tk);
      expect(d.json.questions.length).toBe(6);
      expect(leaks(d.json)).toEqual([]);
      expect(JSON.stringify(d.json)).not.toContain('misconceptionId');
      expect((await call('POST', '/api/license/v1/diagnosis', { answers: { 'dx-red-right': 'a' } }, tk)).status).toBe(400);
      const pk = content.pack.diagnosis;
      // answer the first question wrong (a misconception), the rest right
      const answers = Object.fromEntries(pk.map((q: any, i: number) => [q.id, i === 0 ? q.choices.find((c: any) => c.misconceptionId).id : q.correctChoiceId]));
      const r = await call('POST', '/api/license/v1/diagnosis', { answers }, tk);
      expect(r.status).toBe(200);
      expect(r.json.correct).toBe(5);
      expect(r.json.weakConcepts.map((c: any) => c.id)).toContain('right_turn_red');
      expect(r.json.recommendedZoneId).toBe('signal');
      const c = await call('GET', '/api/license/v1/course', undefined, tk);
      expect(c.json.diagnosis).toMatchObject({ done: true, recommendedZoneId: 'signal' });
      // the weak concept now outranks others: the first signal scene is a right-turn-on-red one
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' }, tk);
      const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, tk);
      expect(n.json.scenario.conceptIds).toContain('right_turn_red');
    });

    it('heartbeats add active time once per seq and are capped', async () => {
      const g = await call('POST', '/api/license/v1/guest-session', {});
      const tk = g.json.token;
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'prep' }, tk);
      const hb = (seq: number, activeMs: number) => call('POST', `/api/license/v1/learning-sessions/${s.json.id}/heartbeat`, { seq, activeMs }, tk);
      expect((await hb(1, 30_000)).json.session.activeSeconds).toBe(30);
      expect((await hb(1, 30_000)).json.duplicate).toBe(true);
      expect((await hb(2, 10 * 60_000)).json.session.activeSeconds).toBe(150); // capped at 2 minutes
      expect((await hb(0, 1000)).status).toBe(400);
      const p = await call('GET', '/api/license/v1/progress', undefined, tk);
      expect(p.json.time.activeSeconds).toBe(150);
      expect(p.json.time.learningBudgetSeconds).toBe(4800);
      // someone else's session is a 404
      expect((await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/heartbeat`, { seq: 3, activeMs: 1 }, token)).status).toBe(404);
    });

    it('이론 도감 cards are public and link official items; a card concept filter limits bank practice', async () => {
      const r = await call('GET', '/api/license/v1/cards');
      expect(r.status).toBe(200);
      const all = r.json.domains.flatMap((d: any) => d.cards);
      expect(all.every((c: any) => c.bankCount > 0)).toBe(true);
      const stop = all.find((c: any) => c.id === 'card-stop-sign');
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'bank', conceptId: stop.bankConceptIds.join(',') }, token);
      const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, token);
      expect(n.json.item.conceptIds.some((c: string) => stop.bankConceptIds.includes(c))).toBe(true);
      expect((await call('POST', '/api/license/v1/learning-sessions', { mode: 'bank', conceptId: 'no_such_concept' }, token)).status).toBe(404);
    });

    it('약점 정비소 scheduling: a wrong answer comes back as a review scene after +5 minutes inside a zone session', async () => {
      const g = await call('POST', '/api/license/v1/guest-session', {});
      const tk = g.json.token;
      const s1 = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'prep' }, tk);
      const n1 = await call('GET', `/api/license/v1/learning-sessions/${s1.json.id}/next`, undefined, tk);
      const sc = content.scenarioById.get(n1.json.scenario.id);
      const aq = sc.questions[0];
      const wrongId = aq.choices.find((c: any) => !sc.answers[0].correctChoiceIds.includes(c.id)).id;
      await call('POST', `/api/license/v1/learning-sessions/${s1.json.id}/attempts`, { eventId: 'evt_review_0001', itemKind: 'scenario', itemId: sc.id, answers: { [aq.id]: [wrongId] }, hintUsed: false, certainty: 'sure', activeMs: 1000 }, tk);
      const p = await call('GET', '/api/license/v1/progress', undefined, tk);
      expect(p.json.schedule[0]).toMatchObject({ step: '+5분 다시 확인' });
      expect(p.json.schedule[0].dueInSeconds).toBe(300);
      clock.t += 6 * 60_000;
      const s2 = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' }, tk);
      const n2 = await call('GET', `/api/license/v1/learning-sessions/${s2.json.id}/next`, undefined, tk);
      expect(n2.json.reviewDue).toMatchObject({ conceptId: sc.conceptIds[0] });
      expect(n2.json.scenario.conceptIds).toContain(sc.conceptIds[0]);
    });

    it('requires a valid guest token', async () => {
      expect((await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' })).status).toBe(401);
      expect((await call('GET', '/api/license/v1/progress', undefined, 'x'.repeat(43))).status).toBe(401);
    });

    it('play a scenario: next has no answers; attempt is graded server-side; eventId dedupes; variant comes from another family', async () => {
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' }, token);
      expect(s.status).toBe(201);
      const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, token);
      expect(n.json.kind).toBe('scenario');
      expect(leaks(n.json)).toEqual([]);
      // refreshing before answering returns the same scene (resume)
      const again = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, token);
      expect(again.json.scenario.id).toBe(n.json.scenario.id);

      const sc = content.scenarioById.get(n.json.scenario.id);
      const answers = Object.fromEntries(sc.answers.map((a: any) => [a.questionId, a.correctChoiceIds]));
      const body = { eventId: 'evt_test_00001', itemKind: 'scenario', itemId: sc.id, answers, hintUsed: false, certainty: 'sure', activeMs: 9000 };
      const a1 = await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, body, token);
      expect(a1.status).toBe(200);
      expect(a1.json.result.allCorrect).toBe(true);
      expect(a1.json.duplicate).toBe(false);
      expect(a1.json.mastery[0].label).toBe('연습 중');
      const a2 = await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, body, token);
      expect(a2.json.duplicate).toBe(true);
      expect(a2.json.session.answered).toBe(1);

      // the client cannot claim correctness: a wrong answer stays wrong whatever extra fields it sends
      const wrong = { ...body, eventId: 'evt_test_00002', answers: { [sc.questions[0].id]: [sc.questions[0].choices.find((c: any) => !answers[sc.questions[0].id].includes(c.id)).id] }, correct: true };
      const a3 = await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, wrong, token);
      expect(a3.json.result.actionCorrect).toBe(false);

      const v = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next?variantOf=${sc.id}`, undefined, token);
      expect(v.json.scenario.familyId).not.toBe(sc.familyId);
      expect(v.json.retryOf).toBe(sc.id);
    });

    it('rejects unknown choices, bad eventIds and items not served in the session', async () => {
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'local' }, token);
      const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, token);
      const base = { itemKind: 'scenario', itemId: n.json.scenario.id, hintUsed: false, certainty: 'sure', activeMs: 1 };
      expect((await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, { ...base, eventId: 'evt_bad_choice', answers: { [n.json.scenario.questions[0].id]: ['zz'] } }, token)).status).toBe(400);
      expect((await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, { ...base, eventId: 'x', answers: {} }, token)).status).toBe(400);
      expect((await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, { ...base, itemId: 'sig-green-clear', eventId: 'evt_not_served', answers: {} }, token)).status).toBe(404);
    });

    it("another learner cannot read or answer someone else's session or exam", async () => {
      const other = (await call('POST', '/api/license/v1/guest-session', {})).json.token;
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'zone', zoneId: 'signal' }, token);
      expect((await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, other)).status).toBe(404);
      const e = await call('POST', '/api/license/v1/exams', { mode: 'practice' }, token);
      expect((await call('GET', `/api/license/v1/exams/${e.json.id}`, undefined, other)).status).toBe(404);
      expect((await call('PUT', `/api/license/v1/exams/${e.json.id}/answers/${e.json.items[0].id}`, { choiceIds: ['1'] }, other)).status).toBe(404);
      await call('POST', `/api/license/v1/exams/${e.json.id}/submit`, undefined, token);
    });

    it('bank practice serves official items without answers and grades with the official key', async () => {
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'bank' }, token);
      const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, token);
      expect(n.json.kind).toBe('bank');
      expect(n.json.item.label).toBe('공식 문제은행 (2026-11-30 시행)');
      expect(leaks(n.json)).toEqual([]);
      const it0 = content.bankById.get(n.json.item.id);
      const r = await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, { eventId: 'evt_bank_0001', itemKind: 'bank', itemId: it0.id, answers: { [it0.id]: [...it0.correctChoiceIds].reverse() }, activeMs: 1 }, token);
      expect(r.json.result.correct).toBe(true);
      expect(r.json.result.explanation).toBe(it0.explanation);
    });

    it('official mock exam stays locked; practice exam: 40 unseen items, server timer, expiry, single submit', async () => {
      const off = await call('POST', '/api/license/v1/exams', { mode: 'official' }, token);
      expect(off.status).toBe(409);
      expect(off.json.error).toBe('blueprint_unverified');

      const e = await call('POST', '/api/license/v1/exams', { mode: 'practice' }, token);
      expect(e.status).toBe(201);
      expect(e.json.items.length).toBe(40);
      expect(e.json.expiresAt - e.json.startedAt).toBe(2400_000);
      expect(leaks(e.json.items)).toEqual([]);
      const ids = e.json.items.map((i: any) => i.id);
      expect(new Set(ids).size).toBe(40);
      for (const i of e.json.items) expect(content.bankById.get(i.id).mediaStatus).toBe('ready');

      // starting again while active resumes the same exam
      expect((await call('POST', '/api/license/v1/exams', { mode: 'practice' }, token)).json.id).toBe(e.json.id);

      const item = content.bankById.get(ids[0]);
      expect((await call('PUT', `/api/license/v1/exams/${e.json.id}/answers/${ids[0]}`, { choiceIds: ['9'] }, token)).status).toBe(400);
      expect((await call('PUT', `/api/license/v1/exams/${e.json.id}/answers/${ids[0]}`, { choiceIds: item.correctChoiceIds }, token)).status).toBe(200);
      expect((await call('PUT', `/api/license/v1/exams/${e.json.id}/answers/not-in-exam`, { choiceIds: ['1'] }, token)).status).toBe(404);

      clock.t += 2400_000; // time runs out on the server clock
      expect((await call('PUT', `/api/license/v1/exams/${e.json.id}/answers/${ids[1]}`, { choiceIds: ['1'] }, token)).status).toBe(409);
      const g = await call('GET', `/api/license/v1/exams/${e.json.id}`, undefined, token);
      expect(g.json.submitted).toBe(true);
      expect(g.json.result.reason).toBe('timeout');
      expect(g.json.result.correct).toBe(1);
      expect(g.json.result.practiceRate).toBe(3);
      expect(g.json.result).not.toHaveProperty('passProbability');
      const s2 = await call('POST', `/api/license/v1/exams/${e.json.id}/submit`, undefined, token);
      expect(s2.json.result).toEqual(g.json.result);
      expect(g.json.items[0].correctChoiceIds).toBeDefined(); // answers only after submission
    });

    it('a learner who practised items gets different families in the next practice exam', async () => {
      const tk = (await call('POST', '/api/license/v1/guest-session', {})).json.token;
      const s = await call('POST', '/api/license/v1/learning-sessions', { mode: 'bank' }, tk);
      const practised = new Set<string>();
      for (let k = 0; k < 3; k++) {
        const n = await call('GET', `/api/license/v1/learning-sessions/${s.json.id}/next`, undefined, tk);
        practised.add(content.bankById.get(n.json.item.id).sourceFamilyId);
        await call('POST', `/api/license/v1/learning-sessions/${s.json.id}/attempts`, { eventId: `evt_sep_${k}_0000`, itemKind: 'bank', itemId: n.json.item.id, answers: { [n.json.item.id]: ['1'] }, activeMs: 1 }, tk);
      }
      const e = await call('POST', '/api/license/v1/exams', { mode: 'practice' }, tk);
      for (const i of e.json.items) expect(practised.has(content.bankById.get(i.id).sourceFamilyId)).toBe(false);
      expect(e.json.reusedCount).toBe(0);
    });

    it('progress shows mastery labels and is scoped to the learner', async () => {
      const p = await call('GET', '/api/license/v1/progress', undefined, token);
      expect(p.status).toBe(200);
      expect(p.json.concepts.find((c: any) => c.state)).toBeTruthy();
      expect(p.json.note).toMatch(/실제 운전 능력/);
    });

    it('content report and admin gate', async () => {
      expect((await call('POST', '/api/license/v1/content-reports', { itemKind: 'scenario', itemId: 'sig-green-clear', reason: 'wrong_picture' }, token)).status).toBe(201);
      expect((await call('POST', '/api/license/v1/admin/content-packs', {}, token)).status).toBe(404); // ADMIN_TOKEN unset → admin does not exist
    });
  });
}

describe('routing and static serving', () => {
  let server: Server;
  let call: ReturnType<typeof client>;
  beforeAll(async () => {
    const s = await start(new MemoryRepo(), { t: Date.now() });
    server = s.server;
    call = client(s.base);
  });
  afterAll(() => server.close());

  it('/ redirects to the game; /games/license redirects to the trailing-slash URL', async () => {
    const r = await call('GET', '/');
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('/games/license/');
    expect((await call('GET', '/games/license')).headers.get('location')).toBe('/games/license/');
  });
  it('child routes fall back to the SPA shell with no-cache', async () => {
    const r = await call('GET', '/games/license/play/zone/signal');
    expect(r.status).toBe(200);
    expect(r.text).toContain('부릉면허');
    expect(r.headers.get('cache-control')).toBe('no-cache');
  });
  it('missing assets and API paths are real 404s, never HTML', async () => {
    const a = await call('GET', '/games/license/assets/nope-123.js');
    expect(a.status).toBe(404);
    expect(a.headers.get('content-type')).not.toMatch(/html/);
    const api = await call('GET', '/api/license/v1/nope');
    expect(api.status).toBe(404);
    expect(api.json).toEqual({ error: 'not_found' });
    expect((await call('GET', '/api/whatever')).json).toEqual({ error: 'not_found' });
  });
  it('hashed assets are immutable; health endpoints answer', async () => {
    expect((await call('GET', '/games/license/assets/app-abc123.js')).headers.get('cache-control')).toContain('immutable');
    expect((await call('GET', '/healthz')).text).toBe('ok');
    const h = await call('GET', '/api/health');
    expect(h.json).toMatchObject({ ok: true, game: 'bureung-license', store: 'memory' });
  });
  it('the legacy SpeakQuest service worker URL serves a self-unregistering worker', async () => {
    const r = await call('GET', '/sw.js');
    expect(r.text).toContain('unregister');
    expect(r.text).toContain("startsWith('speakquest-')");
  });
  it('security headers are set and no DB connection info is exposed', async () => {
    const r = await call('GET', '/api/health');
    expect(r.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(r.text).not.toMatch(/postgres:\/\//);
  });
});

describe('database URL resolution', () => {
  it('prefers DATABASE_URL, falls back to a Heroku colour URL, else memory', () => {
    expect(resolveDatabaseUrl({ DATABASE_URL: 'postgres://a', HEROKU_POSTGRESQL_RED_URL: 'postgres://b' })).toBe('postgres://a');
    expect(resolveDatabaseUrl({ HEROKU_POSTGRESQL_RED_URL: 'postgres://b' })).toBe('postgres://b');
    expect(resolveDatabaseUrl({})).toBeNull();
  });
});
