// Heroku entry (Procfile `web: node server.js`). Runtime deps only: express, pg.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './server/app.js';
import { repoFromEnv } from './server/modules/license/repo.js';
import { loadContent } from './server/modules/license/content.js';
import { createService } from './server/modules/license/service.js';
import { createAdmin, adminEnabled } from './server/modules/license/admin.js';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), process.env.STATIC_DIR || 'dist');
const port = Number(process.env.PORT) || 3000;
const enabled = !/^(0|false|off|no)$/i.test(String(process.env.LICENSE_GAME_ENABLED ?? 'true'));

const content = loadContent();
const repo = await repoFromEnv();
if (repo.label === 'postgres' && process.env.MIGRATE_ON_START !== '0') {
  // release phase runs `npm run db:migrate`; this idempotent re-check covers a missed release
  try {
    await repo.migrate();
  } catch (e) {
    console.error('license migration check failed:', e instanceof Error ? e.message : e);
  }
}
// a ContentPack published from the admin screen (§16) replaces the file pack until it is withdrawn
try {
  const latest = await repo.latestPublishedPack?.();
  if (latest) Object.assign(content, loadContent({ pack: latest.pack }));
} catch (e) {
  console.error('published content pack not loaded, using file pack:', e instanceof Error ? e.message : e);
}
const adminToken = process.env.ADMIN_TOKEN;
const service = createService({ repo, content });
const admin = createAdmin({ repo, content });
const server = createApp({ staticRoot: root, service, repo, enabled, admin, adminToken }).listen(port, '0.0.0.0', () => {
  console.log(`부릉면허 listening on :${port} (store: ${repo.label}, content: ${content.pack.version}, scenarios: ${content.scenarios.length}, bank usable: ${content.usableBank.length}, enabled: ${enabled}, admin: ${adminEnabled(adminToken) ? 'on' : 'off'})`);
});

// SIGTERM: stop accepting, finish in-flight requests, close the DB pool (guide §17)
process.on('SIGTERM', () => {
  server.close(async () => {
    try {
      await repo.close?.();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(0), 9000).unref();
});
