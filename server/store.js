/**
 * Sync storage. PgStore talks to Heroku Postgres through DATABASE_URL only;
 * MemoryStore is used when DATABASE_URL is absent (local dev, tests).
 * Both expose the same async API.
 */

export const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS sq_devices (
     device_id uuid PRIMARY KEY,
     created_at timestamptz NOT NULL DEFAULT now(),
     last_seen_at timestamptz NOT NULL DEFAULT now(),
     app_version text
   )`,
  `CREATE TABLE IF NOT EXISTS sq_records (
     device_id uuid NOT NULL REFERENCES sq_devices(device_id) ON DELETE CASCADE,
     kind text NOT NULL,
     record_id text NOT NULL,
     payload jsonb NOT NULL,
     updated_at timestamptz NOT NULL,
     received_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (device_id, kind, record_id)
   )`,
  `CREATE INDEX IF NOT EXISTS sq_records_device_updated ON sq_records (device_id, updated_at)`,
];

export class PgStore {
  /** @param {{ query: (text: string, params?: unknown[]) => Promise<{ rows: any[] }> }} db */
  constructor(db, label = 'postgres') {
    this.db = db;
    this.label = label;
  }

  async migrate() {
    for (const sql of MIGRATIONS) await this.db.query(sql);
  }

  async upsert(deviceId, appVersion, records) {
    await this.db.query(
      `INSERT INTO sq_devices (device_id, app_version) VALUES ($1, $2)
       ON CONFLICT (device_id) DO UPDATE SET last_seen_at = now(), app_version = COALESCE(EXCLUDED.app_version, sq_devices.app_version)`,
      [deviceId, appVersion ?? null],
    );
    if (!records.length) return 0;
    // one statement, newer updated_at wins (an older copy never overwrites a newer one)
    const values = [];
    const params = [deviceId];
    records.forEach((r, i) => {
      const b = 2 + i * 4;
      values.push(`($1, $${b}, $${b + 1}, $${b + 2}::jsonb, $${b + 3}::timestamptz)`);
      params.push(r.kind, r.id, JSON.stringify(r.payload), r.updatedAt);
    });
    const res = await this.db.query(
      `INSERT INTO sq_records (device_id, kind, record_id, payload, updated_at) VALUES ${values.join(',')}
       ON CONFLICT (device_id, kind, record_id) DO UPDATE
         SET payload = EXCLUDED.payload, updated_at = EXCLUDED.updated_at, received_at = now()
         WHERE sq_records.updated_at <= EXCLUDED.updated_at
       RETURNING record_id`,
      params,
    );
    return res.rows.length;
  }

  async list(deviceId, { kind, since } = {}) {
    const where = ['device_id = $1'];
    const params = [deviceId];
    if (kind) {
      params.push(kind);
      where.push(`kind = $${params.length}`);
    }
    if (since) {
      params.push(since);
      where.push(`updated_at > $${params.length}::timestamptz`);
    }
    const res = await this.db.query(
      `SELECT kind, record_id, payload, updated_at FROM sq_records WHERE ${where.join(' AND ')} ORDER BY updated_at ASC LIMIT 20000`,
      params,
    );
    return res.rows.map((r) => ({
      kind: r.kind,
      id: r.record_id,
      payload: typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload,
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }

  async remove(deviceId) {
    const res = await this.db.query(`DELETE FROM sq_devices WHERE device_id = $1 RETURNING device_id`, [deviceId]);
    return res.rows.length > 0;
  }
}

export class MemoryStore {
  constructor() {
    this.label = 'memory';
    this.devices = new Map();
  }
  async migrate() {}
  async upsert(deviceId, _appVersion, records) {
    if (!this.devices.has(deviceId)) this.devices.set(deviceId, new Map());
    const m = this.devices.get(deviceId);
    let n = 0;
    for (const r of records) {
      const k = `${r.kind}\u0000${r.id}`;
      const prev = m.get(k);
      if (prev && Date.parse(prev.updatedAt) > Date.parse(r.updatedAt)) continue;
      m.set(k, { kind: r.kind, id: r.id, payload: structuredClone(r.payload), updatedAt: new Date(r.updatedAt).toISOString() });
      n += 1;
    }
    return n;
  }
  async list(deviceId, { kind, since } = {}) {
    const m = this.devices.get(deviceId);
    if (!m) return [];
    return [...m.values()]
      .filter((r) => (!kind || r.kind === kind) && (!since || Date.parse(r.updatedAt) > Date.parse(since)))
      .sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt));
  }
  async remove(deviceId) {
    return this.devices.delete(deviceId);
  }
}

/** Build the store from the environment. Never logs or exposes the connection string. */
export async function storeFromEnv(env = process.env) {
  if (env.SYNC_DISABLED === '1') return null;
  if (!env.DATABASE_URL) return new MemoryStore();
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false }, max: 5 });
  pool.on('error', (e) => console.error('pg pool error:', e.message));
  return new PgStore(pool);
}
