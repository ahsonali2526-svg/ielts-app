/**
 * Pure rules for one writing session: when "Finish" starts a new submission, what gets recorded (once per
 * submission), the learner's last finished answer, and a pause-able clock for active writing time.
 */
import type { Attempt, AttemptInput } from '@/store';
import type { WritingTaskKind } from '@/engine/writing';

/** Longest stretch we count for one submission: a tab left open overnight should not log ten hours. */
export const MAX_SECONDS = 2 * 60 * 60;
/** The finished answer is kept with the attempt (newest 80 attempts keep their detail) so it can be revised later. */
export const TEXT_CAP = 6000;

export interface Submission {
  /** 1, 2, 3 ... within this visit. */
  n: number;
  text: string;
  words: number;
  seconds: number;
  at: number;
  recorded: boolean;
  band?: number;
}

const norm = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** "Finish" makes a new submission only when there is text and it differs from the last one. */
export function needsNewSubmission(prev: Submission | null, text: string): boolean {
  if (!norm(text)) return false;
  return prev === null || norm(prev.text) !== norm(text);
}

export function makeSubmission(prev: Submission | null, text: string, words: number, seconds: number, now = Date.now()): Submission {
  return { n: (prev?.n ?? 0) + 1, text, words, seconds: clampSeconds(seconds), at: now, recorded: false };
}

export function clampSeconds(seconds: number): number {
  return Number.isFinite(seconds) ? Math.max(0, Math.min(MAX_SECONDS, Math.round(seconds))) : 0;
}

export interface RecordMeta {
  kind: WritingTaskKind;
  id: string;
  title: string;
}

/** The `recordAttempt` payload for a submission (ARCHITECTURE.md section 8 and the core writing convention). */
export function attemptInput(meta: RecordMeta, sub: Submission, band?: number, criteria?: Record<string, number>): AttemptInput {
  const detail: Record<string, unknown> = { words: sub.words, task: meta.kind, text: sub.text.slice(0, TEXT_CAP) };
  if (criteria && Object.keys(criteria).length) detail.criteria = criteria;
  const input: AttemptInput = { kind: 'writing', refId: meta.id, title: meta.title, seconds: sub.seconds, mode: meta.kind, detail };
  if (typeof band === 'number' && Number.isFinite(band)) input.band = band;
  return input;
}

export interface LastAnswer {
  text: string;
  words: number;
  at: number;
  band?: number;
}

/** The newest finished answer saved with an attempt for this item, if it still has its text. */
export function lastAnswer(attempts: readonly Attempt[], refId: string): LastAnswer | null {
  for (const a of attempts) {
    if (a.kind !== 'writing' || a.refId !== refId) continue;
    const text = a.detail && typeof a.detail.text === 'string' ? a.detail.text : '';
    if (!text.trim()) continue;
    const words = a.detail && typeof a.detail.words === 'number' ? a.detail.words : text.trim().split(/\s+/).length;
    return typeof a.band === 'number' ? { text, words, at: a.at, band: a.band } : { text, words, at: a.at };
  }
  return null;
}

/* ------------------------------------------------------------------ active-time clock (no re-render per tick) */

export interface Clock {
  /** Milliseconds banked from earlier runs. */
  banked: number;
  /** When the current run started, or null while paused. */
  since: number | null;
}

export const newClock = (): Clock => ({ banked: 0, since: null });
export const startClock = (c: Clock, now: number): Clock => (c.since === null ? { ...c, since: now } : c);
export const stopClock = (c: Clock, now: number): Clock => (c.since === null ? c : { banked: c.banked + Math.max(0, now - c.since), since: null });
export const readClock = (c: Clock, now: number): number => Math.floor((c.banked + (c.since === null ? 0 : Math.max(0, now - c.since))) / 1000);

/**
 * Note activity at `now`. A gap longer than `idleMs` since the last activity is not counted: the clock is banked
 * up to the last activity and restarts now.
 */
export function touchClock(c: Clock, last: number | null, now: number, idleMs: number): Clock {
  if (c.since !== null && last !== null && now - last > idleMs) return startClock(stopClock(c, last), now);
  return startClock(c, now);
}

/** Active seconds so far: an idle tail after the last activity does not count. */
export function readActive(c: Clock, last: number | null, now: number, idleMs: number): number {
  if (c.since !== null && last !== null && now - last > idleMs) return readClock(stopClock(c, last), now);
  return readClock(c, now);
}
