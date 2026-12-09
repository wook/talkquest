import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
// @ts-expect-error plain JS server module
import { createApp } from '../server/app.js';
// @ts-expect-error plain JS server module
import { MemoryStore, PgStore, storeFromEnv } from '../server/store.js';

const DEV = '3f2b8c1e-6a4d-4c2b-9f1e-2a7d5b9c0e11';

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), 'sq-static-'));
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>SQ</title>' + 'x'.repeat(3000));
  writeFileSync(join(root, 'assets', 'app-abc123.js'), 'console.log(1);'.repeat(200));
  writeFileSync(join(root, 'assets', 'app-abc123.js.map'), '{}');
  writeFileSync(join(root, 'sw.js'), 'self.x=1');
  return root;
}

async function start(app: { listen: (p: number, cb: () => void) => Server }) {
  return new Promise<{ server: Server; base: string }>((res) => {
    const server = app.listen(0, () => {
      const a = server.address();
      res({ server, base: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}` });
    });
  });
}

const rec = (id: string, updatedAt = '2026-12-09T01:00:00.000Z', payload: Record<string, unknown> = { a: 1 }) => ({ kind: 'attempt', id, updatedAt, payload });

describe('static server', () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    ({ server, base } = await start(createApp({ staticRoot: makeRoot(), store: new MemoryStore() })));
  });
  afterAll(() => server.close());

  it('serves index with no-cache and security headers', async () => {
    const r = await fetch(`${base}/`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-cache');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(r.headers.get('permissions-policy')).toContain('microphone=(self)');
    expect(r.headers.get('permissions-policy')).toContain('camera=()');
  });
  it('serves hashed assets immutable and compressed', async () => {
    const r = await fetch(`${base}/assets/app-abc123.js`, { headers: { 'accept-encoding': 'gzip' } });
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toContain('immutable');
    expect(r.headers.get('content-encoding')).toBe('gzip');
  });
  it('sw.js revalidates', async () => {
    expect((await fetch(`${base}/sw.js`)).headers.get('cache-control')).toBe('no-cache');
  });
  it('missing asset is a real 404, not index.html', async () => {
    const r = await fetch(`${base}/assets/missing.js`);
    expect(r.status).toBe(404);
    expect(await r.text()).not.toContain('<title>SQ');
  });
  it('never serves source maps or traversal', async () => {
    expect((await fetch(`${base}/assets/app-abc123.js.map`)).status).toBe(404);
    expect((await fetch(`${base}/..%2f..%2fetc%2fpasswd`)).status).toBe(404);
  });
  it('redirects plain http behind the Heroku router to https', async () => {
    const r = await fetch(`${base}/#/mission/M01`, { headers: { 'x-forwarded-proto': 'http', host: 'talkquest.example' }, redirect: 'manual' });
    expect(r.status).toBe(301);
    // fetch cannot override Host; the router's Host is reused with https
    expect(r.headers.get('location')).toMatch(/^https:\/\/[^/]+\/$/);
  });
  it('sets HSTS behind https', async () => {
    const r = await fetch(`${base}/`, { headers: { 'x-forwarded-proto': 'https' } });
    expect(r.headers.get('strict-transport-security')).toContain('max-age');
  });
  it('healthz', async () => {
    expect(await (await fetch(`${base}/healthz`)).text()).toBe('ok');
  });
});

describe('sync API (memory store)', () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    ({ server, base } = await start(createApp({ staticRoot: makeRoot(), store: new MemoryStore(), rate: { windowMs: 60_000, max: 12 } })));
  });
  afterAll(() => server.close());
  const post = (body: unknown, dev = DEV) => fetch(`${base}/api/sync/${dev}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  it('upserts and lists; older copies never overwrite newer', async () => {
    let r = await post({ schemaVersion: 1, records: [rec('a1', '2026-12-09T02:00:00.000Z', { v: 2 })] });
    expect(r.status).toBe(200);
    r = await post({ schemaVersion: 1, records: [rec('a1', '2026-12-09T01:00:00.000Z', { v: 1 })] });
    expect((await r.json()).upserted).toBe(0);
    const list = await (await fetch(`${base}/api/sync/${DEV}?kind=attempt`)).json();
    expect(list.records).toHaveLength(1);
    expect(list.records[0].payload).toEqual({ v: 2 });
  });
  it('rejects invalid device ids, kinds and extra fields', async () => {
    expect((await post({ schemaVersion: 1, records: [] }, 'not-a-uuid')).status).toBe(400);
    expect((await post({ schemaVersion: 1, records: [{ ...rec('x'), kind: 'audio' }] })).status).toBe(400);
    expect((await post({ schemaVersion: 1, records: [], extra: 1 })).status).toBe(400);
    expect((await post({ schemaVersion: 2, records: [] })).status).toBe(400);
  });
  it('rejects oversize bodies with 413', async () => {
    const big = { schemaVersion: 1, records: [rec('b', undefined, { blob: 'x'.repeat(1_100_000) })] };
    expect((await post(big)).status).toBe(413);
  });
  it('deletes a device copy', async () => {
    const r = await fetch(`${base}/api/sync/${DEV}`, { method: 'DELETE' });
    expect((await r.json()).removed).toBe(true);
    expect((await (await fetch(`${base}/api/sync/${DEV}`)).json()).records).toHaveLength(0);
  });
  it('rate limits', async () => {
    let last = 200;
    for (let i = 0; i < 15; i++) last = (await fetch(`${base}/api/health`)).status;
    expect(last).toBe(429);
  });
});

describe('sync disabled', () => {
  it('returns 503 but static still works', async () => {
    const { server, base } = await start(createApp({ staticRoot: makeRoot(), store: null }));
    expect((await fetch(`${base}/api/sync/${DEV}`)).status).toBe(503);
    expect((await fetch(`${base}/`)).status).toBe(200);
    server.close();
  });
  it('storeFromEnv: memory without DATABASE_URL, null when disabled', async () => {
    expect((await storeFromEnv({})).label).toBe('memory');
    expect(await storeFromEnv({ SYNC_DISABLED: '1' })).toBeNull();
  });
});

describe('PgStore SQL against real Postgres (PGlite)', () => {
  it('migrates idempotently, upserts newest-wins, filters, cascades delete', async () => {
    const pg = new PGlite();
    const store = new PgStore(pg, 'pglite');
    await store.migrate();
    await store.migrate();
    expect(await store.upsert(DEV, '0.1.0', [rec('a1', '2026-12-09T02:00:00.000Z', { v: 2 }), { kind: 'card', id: 'greet', updatedAt: '2026-12-09T02:00:00Z', payload: { s: 1 } }])).toBe(2);
    expect(await store.upsert(DEV, null, [rec('a1', '2026-12-09T01:00:00.000Z', { v: 1 })])).toBe(0);
    const all = await store.list(DEV, {});
    expect(all).toHaveLength(2);
    expect(all.find((r: { id: string }) => r.id === 'a1').payload).toEqual({ v: 2 });
    expect(await store.list(DEV, { kind: 'card' })).toHaveLength(1);
    expect(await store.list(DEV, { since: '2026-12-09T03:00:00Z' })).toHaveLength(0);
    expect(await store.remove(DEV)).toBe(true);
    expect(await store.list(DEV, {})).toHaveLength(0);
    await pg.close();
  });
});
