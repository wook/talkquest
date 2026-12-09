// Heroku entry (Procfile: `web: node server.js`). Runtime deps only: express, pg, zod.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './server/app.js';
import { storeFromEnv } from './server/store.js';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), process.env.STATIC_DIR || 'dist');
const port = Number(process.env.PORT) || 3000;

const store = await storeFromEnv();
if (store) {
  try {
    await store.migrate(); // idempotent: CREATE TABLE IF NOT EXISTS
  } catch (e) {
    // The app itself is static and offline-first; keep serving even if the DB is unreachable.
    console.error('sync store migration failed:', e instanceof Error ? e.message : e);
  }
}
createApp({ staticRoot: root, store }).listen(port, () => {
  console.log(`SpeakQuest listening on :${port} (sync: ${store ? store.label : 'disabled'})`);
});
