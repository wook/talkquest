import express from 'express';
import { DeviceIdSchema, SyncPushSchema, SyncQuerySchema } from './validation.js';
import { rateLimit } from './rate-limit.js';
import { staticFiles } from './static.js';

// Microphone only for this origin; camera/geolocation never requested.
export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/**
 * @param {{ staticRoot: string, store: null | { label: string, upsert: Function, list: Function, remove: Function }, rate?: { windowMs: number, max: number } }} opts
 */
export function createApp({ staticRoot, store, rate = { windowMs: 60_000, max: 60 } }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Heroku router sets X-Forwarded-For / -Proto

  app.use((req, res, next) => {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    // Heroku terminates TLS; plain http is redirected (mic/STT need a secure context)
    if (proto === 'http') return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    if (proto === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    next();
  });

  app.get('/healthz', (_req, res) => res.type('text/plain').set('Cache-Control', 'no-store').send('ok'));

  const api = express.Router();
  api.use(rateLimit(rate));
  api.use(express.json({ limit: '1mb', strict: true }));
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (_req, res) => res.json({ ok: true, sync: store ? store.label : 'disabled' }));

  const withDevice = (handler) => async (req, res) => {
    if (!store) return res.status(503).json({ error: 'sync_disabled' });
    const id = DeviceIdSchema.safeParse(req.params.deviceId);
    if (!id.success) return res.status(400).json({ error: 'invalid_device_id' });
    try {
      await handler(req, res, id.data.toLowerCase());
    } catch (e) {
      console.error('sync error:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'sync_failed' });
    }
  };

  api.post(
    '/sync/:deviceId',
    withDevice(async (req, res, deviceId) => {
      const body = SyncPushSchema.safeParse(req.body);
      if (!body.success) return res.status(400).json({ error: 'invalid_body', issues: body.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`) });
      const upserted = await store.upsert(deviceId, body.data.appVersion, body.data.records);
      res.json({ ok: true, received: body.data.records.length, upserted });
    }),
  );

  api.get(
    '/sync/:deviceId',
    withDevice(async (req, res, deviceId) => {
      const q = SyncQuerySchema.safeParse(req.query);
      if (!q.success) return res.status(400).json({ error: 'invalid_query' });
      const records = await store.list(deviceId, q.data);
      res.json({ schemaVersion: 1, deviceId, records });
    }),
  );

  api.delete(
    '/sync/:deviceId',
    withDevice(async (_req, res, deviceId) => {
      const removed = await store.remove(deviceId);
      res.json({ ok: true, removed });
    }),
  );

  api.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  // body-parser errors (too large / malformed JSON)
  api.use((err, _req, res, _next) => {
    const status = err?.type === 'entity.too.large' ? 413 : err?.type === 'entity.parse.failed' ? 400 : 500;
    res.status(status).json({ error: status === 413 ? 'payload_too_large' : status === 400 ? 'invalid_json' : 'error' });
  });

  app.use('/api', api);
  app.use(staticFiles(staticRoot));
  app.use((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).set('Allow', 'GET, HEAD').end();
    res.status(404).type('text/plain').send('Not found');
  });
  return app;
}
