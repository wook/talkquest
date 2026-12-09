/** Calendar days (local dates) and elapsed time (UTC ms) are deliberately separate. */

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** YYYY-MM-DD of an instant in an IANA timezone. */
export function localDateOf(instant: Date | string, timeZone: string): string {
  const d = typeof instant === 'string' ? new Date(instant) : instant;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function elapsedHours(fromIso: string, toIso: string): number {
  return (Date.parse(toIso) - Date.parse(fromIso)) / HOUR_MS;
}

/** whole calendar-day difference between two YYYY-MM-DD strings (b - a) */
export function localDateDiff(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  const ua = Date.UTC(pa[0] ?? 0, (pa[1] ?? 1) - 1, pa[2] ?? 1);
  const ub = Date.UTC(pb[0] ?? 0, (pb[1] ?? 1) - 1, pb[2] ?? 1);
  return Math.round((ub - ua) / DAY_MS);
}

export function addLocalDays(date: string, days: number): string {
  const p = date.split('-').map(Number);
  const u = new Date(Date.UTC(p[0] ?? 0, (p[1] ?? 1) - 1, (p[2] ?? 1) + days));
  return u.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString();
}

export function formatKoDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('ko-KR', { timeZone, month: 'long', day: 'numeric' }).format(new Date(iso));
}
