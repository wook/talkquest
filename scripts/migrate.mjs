// Release phase (Procfile `release: npm run db:migrate`). Additive, idempotent. Never prints DATABASE_URL.
import { repoFromEnv, resolveDatabaseUrl } from '../server/modules/license/repo.js';

if (!resolveDatabaseUrl()) {
  console.log('db:migrate: no DATABASE_URL (or HEROKU_POSTGRESQL_*_URL) — nothing to migrate (memory store).');
  process.exit(0);
}
const repo = await repoFromEnv();
try {
  const applied = await repo.migrate();
  console.log(`db:migrate: ok (${applied.length ? 'applied ' + applied.join(', ') : 'already up to date'})`);
} catch (e) {
  console.error('db:migrate failed:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await repo.close?.();
}
