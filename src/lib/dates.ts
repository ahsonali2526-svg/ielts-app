/**
 * Calendar-day helpers. Everything is based on the learner's LOCAL calendar day, written as a `YYYY-MM-DD` day key,
 * because streaks, daily goals and quests follow the day the learner actually lives in, not UTC.
 */

/** A day key (`YYYY-MM-DD`), a timestamp in ms, or a Date. */
export type DayInput = string | number | Date;

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day as `YYYY-MM-DD`. */
export function dayKey(date: Date | number = new Date()): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Year, month (1-12) and day of a day input; `null` when it cannot be read as a real date. */
function parts(input: DayInput): { y: number; m: number; d: number } | null {
  if (typeof input === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]);
      const d = Number(match[3]);
      const check = new Date(y, m - 1, d);
      // Reject impossible dates such as 2026-02-31 instead of letting them roll over.
      return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d ? { y, m, d } : null;
    }
    const parsed = new Date(input);
    return Number.isNaN(parsed.getTime()) ? null : { y: parsed.getFullYear(), m: parsed.getMonth() + 1, d: parsed.getDate() };
  }
  const date = typeof input === 'number' ? new Date(input) : input;
  return Number.isNaN(date.getTime()) ? null : { y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() };
}

/** Day number on a timezone-free calendar, so differences are immune to daylight-saving shifts. */
function ordinal(input: DayInput): number | null {
  const p = parts(input);
  return p ? Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS) : null;
}

/** Local midnight of a day key, or `null` for an invalid key. */
export function parseDay(key: string): Date | null {
  const p = parts(key);
  return p ? new Date(p.y, p.m - 1, p.d) : null;
}

/** True for a well-formed `YYYY-MM-DD` key naming a real date. */
export function isDayKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && parts(value) !== null;
}

/** Move by whole calendar days. A day key gives back a day key, a Date gives back a Date (same clock time). */
export function addDays(day: string, n: number): string;
export function addDays(day: Date, n: number): Date;
export function addDays(day: string | Date, n: number): string | Date {
  if (typeof day === 'string') {
    const p = parts(day);
    if (!p) return day;
    return dayKey(new Date(p.y, p.m - 1, p.d + Math.trunc(n)));
  }
  const next = new Date(day.getTime());
  next.setDate(next.getDate() + Math.trunc(n));
  return next;
}

/** Whole calendar days from `a` to `b` (positive when `b` is later). Invalid input counts as 0. */
export function daysBetween(a: DayInput, b: DayInput): number {
  const from = ordinal(a);
  const to = ordinal(b);
  return from === null || to === null ? 0 : to - from;
}

/** Monday of the week that contains `day`, as a day key. */
export function startOfWeek(day: DayInput = new Date()): string {
  const p = parts(day) ?? parts(new Date());
  if (!p) return dayKey();
  const date = new Date(p.y, p.m - 1, p.d);
  const sinceMonday = (date.getDay() + 6) % 7;
  return dayKey(new Date(p.y, p.m - 1, p.d - sinceMonday));
}

/** The last `n` day keys, oldest first, ending with `today` (the real today when `today` cannot be read). */
export function lastNDays(n: number, today: DayInput = new Date()): string[] {
  const p = parts(today);
  const end = p ? dayKey(new Date(p.y, p.m - 1, p.d)) : dayKey();
  // Ten years is far more than any chart shows; the cap keeps a bad argument from allocating millions of keys.
  const count = Number.isFinite(n) ? Math.min(3660, Math.max(0, Math.floor(n))) : 0;
  return Array.from({ length: count }, (_, i) => addDays(end, i - (count - 1)));
}

/** "Mon" ... "Sun" for a day. */
export function weekdayLabel(day: DayInput): string {
  const p = parts(day);
  if (!p) return '';
  return WEEKDAYS[(new Date(p.y, p.m - 1, p.d).getDay() + 6) % 7] ?? '';
}

/** "27 Nov" (short) or "27 November 2026" (long). */
export function formatDate(day: DayInput, style: 'short' | 'long' = 'short'): string {
  const p = parts(day);
  if (!p) return '';
  const month = MONTHS[p.m - 1] ?? '';
  return style === 'long' ? `${p.d} ${month} ${p.y}` : `${p.d} ${month.slice(0, 3)}`;
}

/** "45 sec", "12 min", "1 h 5 min". */
export function formatDuration(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  if (s < 60) return `${s} sec`;
  const minutes = Math.round(s / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago" (and "tomorrow", "in 4 days" for the future). */
export function formatRelative(timestamp: DayInput, now: DayInput = new Date()): string {
  const days = daysBetween(timestamp, now);
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days === -1) return 'tomorrow';
  if (days < 0) return `in ${-days} days`;
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? 'a year ago' : `${years} years ago`;
}

/** Whole days from today until an ISO date (negative once it has passed); `null` when there is no valid date. */
export function daysUntil(isoDate: string | null | undefined, today: DayInput = new Date()): number | null {
  if (!isoDate) return null;
  const target = ordinal(isoDate);
  const from = ordinal(today);
  return target === null || from === null ? null : target - from;
}
