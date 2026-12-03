/**
 * Pure maths and copy for the speaking timers and the pace gauge.
 */
import { formatClock } from '@/ui';
import { PACE, type PaceZone } from '@/lib/speech';

/* ------------------------------------------------------------------ the speaking turn */

export type TurnZone = 'warm-up' | 'in-zone' | 'over';

/** Before the minimum, inside the target zone, or past the maximum (when the examiner would stop you). */
export function turnZone(seconds: number, minSeconds: number, maxSeconds: number): TurnZone {
  const s = Number.isFinite(seconds) ? seconds : 0;
  if (s >= maxSeconds) return 'over';
  if (s >= minSeconds) return 'in-zone';
  return 'warm-up';
}

const words = (n: number) => {
  const s = Math.max(0, Math.round(n));
  if (s % 60 === 0) return s === 60 ? 'one minute' : s === 120 ? 'two minutes' : `${s / 60} minutes`;
  return formatClock(s);
};

/** One friendly line for under the turn timer. */
export function zoneMessage(seconds: number, minSeconds: number, maxSeconds: number): string {
  const zone = turnZone(seconds, minSeconds, maxSeconds);
  if (zone === 'over') return `Time is up. The examiner would stop you at ${words(maxSeconds)}.`;
  if (zone === 'in-zone') return seconds < 1 ? 'In the zone.' : `In the zone. Keep going until ${words(maxSeconds)}.`;
  if (seconds < 1) return `Aim to talk for ${words(minSeconds)} to ${words(maxSeconds)}.`;
  return `${formatClock(Math.ceil(minSeconds - seconds))} more to reach ${words(minSeconds)}.`;
}

/** Short centre label for the ring. */
export function zoneLabel(zone: TurnZone): string {
  return zone === 'over' ? 'Time is up' : zone === 'in-zone' ? 'In the zone' : 'Warming up';
}

export interface RingGeometry {
  /** Degrees from the top, clockwise: where the target zone begins and ends. */
  zoneStart: number;
  zoneEnd: number;
  /** Degrees reached so far (0..360). */
  progress: number;
}

/** The ring runs from 0 to `maxSeconds`; the target zone is the arc from `minSeconds` to the end. */
export function ringGeometry(seconds: number, minSeconds: number, maxSeconds: number): RingGeometry {
  const max = Number.isFinite(maxSeconds) && maxSeconds > 0 ? maxSeconds : 1;
  const min = Math.min(Math.max(Number.isFinite(minSeconds) ? minSeconds : 0, 0), max);
  const s = Math.min(Math.max(Number.isFinite(seconds) ? seconds : 0, 0), max);
  return { zoneStart: (min / max) * 360, zoneEnd: 360, progress: (s / max) * 360 };
}

/* ------------------------------------------------------------------ Part 2 notes */

export interface NotesAdvice {
  /** Words written. */
  words: number;
  /** Non-empty lines. */
  lines: number;
  /** A nudge, or null when the notes look like good notes (or are empty). */
  tip: string | null;
}

/**
 * Part 2 notes should be keywords, not sentences (docs/research/speaking.md 6.2): a minute is enough for ten or
 * so keywords, never for a script.
 */
export function notesAdvice(notes: string): NotesAdvice {
  const lines = notes.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const count = lines.reduce((sum, line) => sum + line.split(/\s+/).filter(Boolean).length, 0);
  if (count === 0) return { words: 0, lines: 0, tip: null };
  const longest = lines.reduce((m, line) => Math.max(m, line.split(/\s+/).filter(Boolean).length), 0);
  const sentences = (notes.match(/[a-z][.!?](\s|$)/gi) ?? []).length;
  let tip: string | null = null;
  if (longest >= 9 || sentences >= 2) tip = 'Try keywords, not full sentences: there is only a minute.';
  else if (count > 45) tip = 'That is plenty. Pick the three ideas you most want to talk about.';
  else if (lines.length === 1 && count >= 6) tip = 'Put each idea on its own line so you can glance at it while you speak.';
  return { words: count, lines: lines.length, tip };
}

/* ------------------------------------------------------------------ the pace gauge */

/** The gauge shows 60 to 200 words a minute: wide enough for slow and very fast speech. */
export const PACE_SCALE = { min: 60, max: 200 } as const;

/** Degrees from the top for a pace on the semicircle (-90 = 60 wpm on the left, +90 = 200 wpm on the right). */
export function paceAngle(wpm: number): number {
  const v = Number.isFinite(wpm) ? Math.min(Math.max(wpm, PACE_SCALE.min), PACE_SCALE.max) : PACE_SCALE.min;
  return -90 + ((v - PACE_SCALE.min) / (PACE_SCALE.max - PACE_SCALE.min)) * 180;
}

export interface PaceBand {
  zone: PaceZone;
  from: number;
  to: number;
  tone: 'good' | 'warn' | 'bad';
}

/** The gauge's coloured bands, from the thresholds in `@/lib/speech` (speaking.md 8.2). */
export const PACE_BANDS: readonly PaceBand[] = [
  { zone: 'slow', from: PACE_SCALE.min, to: PACE.slow, tone: 'bad' },
  { zone: 'careful', from: PACE.slow, to: PACE.min, tone: 'warn' },
  { zone: 'comfortable', from: PACE.min, to: PACE.max, tone: 'good' },
  { zone: 'fast', from: PACE.max, to: PACE.veryFast, tone: 'warn' },
  { zone: 'very fast', from: PACE.veryFast, to: PACE_SCALE.max, tone: 'bad' },
];

const ZONE_COPY: Record<PaceZone, string> = {
  slow: 'Slow',
  careful: 'Careful',
  comfortable: 'Comfortable',
  fast: 'Fast',
  'very fast': 'Very fast',
};

export function paceZoneLabel(zone: PaceZone): string {
  return ZONE_COPY[zone];
}
