import { getCurriculum } from '../../content/loader';
import { uuid } from '../ids';
import { getDB } from '../storage/db';
import { getMeta, setMeta } from '../storage/repo';
import { BackupError, parseBackup, type Backup } from '../storage/backup';

/**
 * Optional server backup to the app's own API (Heroku Postgres), keyed by an anonymous device UUID.
 * Offline-first: IndexedDB is always the source of truth; every failure here is swallowed and
 * the app keeps working locally. This is a backup/restore channel, not a central analytics feed.
 */

export type SyncKind = 'attempt' | 'progress' | 'card' | 'reward' | 'badge' | 'stamp' | 'dueCompletion' | 'inventory';

export interface SyncRecord {
  kind: SyncKind;
  id: string;
  updatedAt: string;
  payload: Record<string, unknown>;
}

export interface SyncStatus {
  enabled: boolean;
  lastOkAt: string | null;
  lastError: string | null;
  lastPushedAt: string | null;
}

const BATCH = 400;
const TIMEOUT_MS = 8000;

export async function getDeviceId(): Promise<string> {
  let id = await getMeta<string | null>('deviceId', null);
  if (!id) {
    id = uuid();
    await setMeta('deviceId', id);
  }
  return id;
}

export async function getSyncStatus(): Promise<SyncStatus> {
  return getMeta<SyncStatus>('syncStatus', { enabled: true, lastOkAt: null, lastError: null, lastPushedAt: null });
}

async function patchStatus(p: Partial<SyncStatus>): Promise<SyncStatus> {
  const next = { ...(await getSyncStatus()), ...p };
  await setMeta('syncStatus', next);
  return next;
}

export async function setSyncEnabled(enabled: boolean): Promise<void> {
  await patchStatus({ enabled });
}

const asRec = (x: object) => x as unknown as Record<string, unknown>;

/** Everything that changed after `since` (small tables are always included). */
export async function collectRecords(since: string | null): Promise<SyncRecord[]> {
  const db = getDB();
  const after = (t: string) => !since || t >= since; // boundary re-sent; upsert is idempotent
  const out: SyncRecord[] = [];
  for (const a of await db.attempts.toArray()) if (after(a.createdAtUtc)) out.push({ kind: 'attempt', id: a.id, updatedAt: a.createdAtUtc, payload: asRec(a) });
  for (const p of await db.progress.toArray()) out.push({ kind: 'progress', id: p.missionId, updatedAt: p.lastCompletedAtUtc, payload: asRec(p) });
  for (const c of await db.cards.toArray()) out.push({ kind: 'card', id: c.skillId, updatedAt: c.lastExposureAt, payload: asRec(c) });
  for (const r of await db.rewards.toArray()) if (after(r.createdAtUtc)) out.push({ kind: 'reward', id: r.rewardKey, updatedAt: r.createdAtUtc, payload: asRec(r) });
  for (const b of await db.badges.toArray()) out.push({ kind: 'badge', id: b.id, updatedAt: b.awardedAtUtc, payload: asRec(b) });
  for (const s of await db.stamps.toArray()) out.push({ kind: 'stamp', id: s.id, updatedAt: s.createdAtUtc, payload: asRec(s) });
  for (const d of await db.dueCompletions.toArray()) if (after(d.completedAtUtc)) out.push({ kind: 'dueCompletion', id: d.dueEventId, updatedAt: d.completedAtUtc, payload: asRec(d) });
  for (const i of await db.inventory.toArray()) out.push({ kind: 'inventory', id: i.id, updatedAt: i.updatedAtUtc ?? i.purchasedAtUtc, payload: asRec(i) });
  return out;
}

async function timedFetch(url: string, init: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** Push local changes. Never throws; returns the resulting status. */
export async function pushSync(): Promise<SyncStatus> {
  try {
    const status = await getSyncStatus();
    if (!status.enabled) return status;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return status;
    const deviceId = await getDeviceId();
    const records = await collectRecords(status.lastPushedAt);
    const newest = records.reduce<string | null>((m, r) => (r.kind === 'attempt' || r.kind === 'reward' || r.kind === 'dueCompletion') && (!m || r.updatedAt > m) ? r.updatedAt : m, status.lastPushedAt);
    for (let i = 0; i < records.length || i === 0; i += BATCH) {
      const r = await timedFetch(`/api/sync/${deviceId}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ schemaVersion: 1, appVersion: getCurriculum().contentVersion, records: records.slice(i, i + BATCH) }),
      });
      if (!r.ok) return patchStatus({ lastError: `서버 응답 ${r.status}` });
      if (records.length === 0) break;
    }
    return patchStatus({ lastOkAt: new Date().toISOString(), lastError: null, lastPushedAt: newest });
  } catch {
    return patchStatus({ lastError: '서버에 연결하지 못했어요' }).catch(() => ({ enabled: true, lastOkAt: null, lastError: 'error', lastPushedAt: null }));
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** debounce: called after missions/reviews; failures are silent */
export function requestSync(delayMs = 1500): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void pushSync();
  }, delayMs);
}

/** Convert server records back into a backup object so restore reuses the same validation path. */
export function recordsToBackup(records: SyncRecord[]): Backup {
  const c = getCurriculum();
  const pick = (k: SyncKind) => records.filter((r) => r.kind === k).map((r) => r.payload);
  const raw = {
    app: 'speakquest',
    schemaVersion: 1,
    dbSchemaVersion: 1,
    contentVersion: c.contentVersion,
    ruleVersion: c.ruleVersion,
    exportedAtUtc: new Date().toISOString(),
    data: {
      attempts: pick('attempt'),
      progress: pick('progress'),
      rewards: pick('reward'),
      cards: pick('card'),
      badges: pick('badge'),
      stamps: pick('stamp'),
      inventory: pick('inventory'),
      dueCompletions: pick('dueCompletion'),
    },
  };
  return parseBackup(JSON.stringify(raw));
}

export async function fetchRemoteBackup(restoreCode: string): Promise<Backup> {
  const code = restoreCode.trim().toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(code)) throw new BackupError('복원 코드 형식이 아니에요.');
  let r: Response;
  try {
    r = await timedFetch(`/api/sync/${code}`, { method: 'GET' });
  } catch {
    throw new BackupError('서버에 연결하지 못했어요. 기기 기록은 그대로예요.');
  }
  if (!r.ok) throw new BackupError(`서버 응답 ${r.status}`);
  const body = (await r.json()) as { records?: SyncRecord[] };
  return recordsToBackup(body.records ?? []);
}

export async function adoptDeviceId(code: string): Promise<void> {
  await setMeta('deviceId', code.trim().toLowerCase());
  await patchStatus({ lastPushedAt: null });
}

export async function deleteRemote(): Promise<boolean> {
  try {
    const id = await getDeviceId();
    const r = await timedFetch(`/api/sync/${id}`, { method: 'DELETE' });
    return r.ok;
  } catch {
    return false;
  }
}
