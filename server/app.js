import express from 'express';
import { gameStatic } from './static.js';
import { licenseRouter } from './modules/license/routes.js';

export const BASE_PATH = '/games/license';

export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  'Permissions-Policy': 'microphone=(), camera=(), geolocation=(), payment=(), usb=()',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/**
 * The previous app (SpeakQuest) registered a service worker for the whole origin that served a cached
 * index.html. This replacement worker clears only SpeakQuest's caches, unregisters itself and reloads
 * open tabs, so returning visitors reach the new game. 부릉면허 registers no site-wide worker.
 */
export const LEGACY_SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('speakquest-')).map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const c of clients) c.navigate(c.url).catch(() => {});
  })());
});
`;

/**
 * @param {{ staticRoot: string, service: any, repo: any, enabled?: boolean, rate?: { windowMs: number, max: number }, admin?: any, adminToken?: string }} opts
 */
export function createApp({ staticRoot, service, repo, enabled = true, rate = { windowMs: 60_000, max: 300 }, admin = null, adminToken = undefined }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Heroku router sets X-Forwarded-For / -Proto

  app.use((req, res, next) => {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    if (proto === 'http') return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    if (proto === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    next();
  });

  app.get('/healthz', (_req, res) => res.type('text/plain').set('Cache-Control', 'no-store').send('ok'));
  app.get('/api/health', async (_req, res) => {
    let db = 'n/a';
    if (repo.label === 'postgres') {
      try {
        await Promise.race([repo.ping(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))]);
        db = 'ok';
      } catch {
        db = 'unreachable';
      }
    }
    res.set('Cache-Control', 'no-store').json({ ok: true, game: 'bureung-license', enabled, store: repo.label, db });
  });

  app.use('/api/license/v1', licenseRouter({ service, enabled, rate, admin, repo, adminToken }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

  app.get('/', (_req, res) => res.redirect(302, `${BASE_PATH}/`));
  app.get(BASE_PATH, (req, res, next) => (req.path === BASE_PATH ? res.redirect(301, `${BASE_PATH}/`) : next()));
  app.get('/sw.js', (_req, res) => res.type('text/javascript').set('Cache-Control', 'no-cache').send(LEGACY_SW));

  if (enabled) app.use(BASE_PATH, gameStatic(staticRoot));
  else app.use(BASE_PATH, (_req, res) => res.status(503).type('text/plain; charset=utf-8').send('부릉면허는 준비 중이에요.'));

  app.use((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).set('Allow', 'GET, HEAD').end();
    res.status(404).type('text/plain').send('Not found');
  });
  return app;
}
