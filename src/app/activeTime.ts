/**
 * 활성 학습 시간 (guide §5 시간 관리): counts time only while the page is visible AND the learner
 * interacted recently. Long idle periods and background tabs are not study time.
 * Reported to the server as heartbeats with a per-session increasing seq (the server ignores repeats).
 */
import { api } from '../api.ts';

export const IDLE_CUTOFF_MS = 90_000;
const TICK_MS = 1000;
const BEAT_EVERY_MS = 30_000;

let lastInput = Date.now();
let lastTick = Date.now();
let pendingMs = 0; // not yet sent to the server
let itemMs = 0; // since the current item was shown
let started = false;

function visible() {
  return typeof document === 'undefined' || document.visibilityState === 'visible';
}

function tick() {
  const t = Date.now();
  const dt = Math.min(t - lastTick, 5 * TICK_MS);
  lastTick = t;
  if (visible() && t - lastInput <= IDLE_CUTOFF_MS) {
    pendingMs += dt;
    itemMs += dt;
  }
}

export function startActiveTracking() {
  if (started || typeof window === 'undefined') return;
  started = true;
  for (const ev of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const) window.addEventListener(ev, () => (lastInput = Date.now()), { passive: true });
  document.addEventListener('visibilitychange', () => {
    tick();
    lastTick = Date.now();
    if (visible()) lastInput = Date.now();
  });
  setInterval(tick, TICK_MS);
}

/** Active ms since the current item appeared; resets the item counter. */
export function takeItemMs(): number {
  tick();
  const v = itemMs;
  itemMs = 0;
  return v;
}
export function resetItemTimer() {
  tick();
  itemMs = 0;
}

const seqKey = (sid: string) => `bureung.beat.${sid}`;
let beatTimer: ReturnType<typeof setInterval> | null = null;
let beatSession: string | null = null;

let inflight: { sid: string; seq: number; ms: number } | null = null;

/**
 * Sends pending active time. A heartbeat that failed on the network is re-sent with the SAME seq and ms,
 * so if the first one did reach the server it is ignored there (never counted twice; at worst undercounted).
 */
async function flush(keepalive = false) {
  tick();
  const sid = beatSession;
  if (!sid) return;
  if (!inflight || inflight.sid !== sid) {
    if (pendingMs < 1000) return;
    const ms = Math.min(pendingMs, 120_000);
    const seq = Number(sessionStorage.getItem(seqKey(sid)) || '0') + 1;
    sessionStorage.setItem(seqKey(sid), String(seq));
    pendingMs -= ms;
    inflight = { sid, seq, ms };
  }
  const beat = inflight;
  try {
    await api.heartbeat(beat.sid, beat.seq, beat.ms, keepalive);
    inflight = null; // delivered (or refused by the server: never resent)
  } catch {
    /* network: keep `inflight` for the next flush */
  }
}

const onHide = () => {
  if (!visible()) void flush(true);
};

/** Sends heartbeats for one learning session until stopped. */
export function trackSession(sessionId: string): () => void {
  startActiveTracking();
  if (beatSession && beatSession !== sessionId) void flush();
  beatSession = sessionId;
  pendingMs = 0;
  if (beatTimer) clearInterval(beatTimer);
  beatTimer = setInterval(() => void flush(), BEAT_EVERY_MS);
  document.addEventListener('visibilitychange', onHide);
  return () => {
    void flush(true);
    if (beatTimer) clearInterval(beatTimer);
    beatTimer = null;
    document.removeEventListener('visibilitychange', onHide);
    beatSession = null;
  };
}
