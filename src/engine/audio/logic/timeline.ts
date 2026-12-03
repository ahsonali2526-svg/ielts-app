/**
 * The script as a timeline: where each turn starts and ends as a share of the whole (by characters, exactly as
 * `ScriptSession.progress` counts them), plus the small rules the player's controls follow.
 */
import { normaliseForSpeech } from '@/lib/speech';
import { NARRATOR_ID } from './speakers';

export interface TimelineSegment {
  /** Turn index in the script; -1 for the narrator's introduction. */
  index: number;
  speaker: string;
  /** 0..1 */
  start: number;
  /** 0..1, exclusive. */
  end: number;
}

/** Segments in playing order (the narrator first when there is one). Lengths match the session's own count. */
export function buildTimeline(turns: readonly { speaker: string; text: string }[], narrator?: string | null): TimelineSegment[] {
  const entries: { index: number; speaker: string; length: number }[] = [];
  const intro = typeof narrator === 'string' ? narrator.trim() : '';
  if (intro) entries.push({ index: -1, speaker: NARRATOR_ID, length: normaliseForSpeech(intro).length });
  turns.forEach((turn, index) => entries.push({ index, speaker: turn.speaker, length: normaliseForSpeech(turn.text).length }));
  const total = entries.reduce((sum, e) => sum + e.length, 0);
  if (total === 0) return entries.map((e, i) => ({ index: e.index, speaker: e.speaker, start: i / Math.max(1, entries.length), end: (i + 1) / Math.max(1, entries.length) }));
  let at = 0;
  return entries.map((e) => {
    const start = at / total;
    at += e.length;
    return { index: e.index, speaker: e.speaker, start, end: at / total };
  });
}

/** The segment playing at `progress` (0..1). */
export function segmentAt(timeline: readonly TimelineSegment[], progress: number): TimelineSegment | undefined {
  if (timeline.length === 0) return undefined;
  const p = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : 0;
  return timeline.find((s) => p >= s.start && p < s.end) ?? timeline[timeline.length - 1];
}

/** How far through its own segment `progress` is (0..1). */
export function withinSegment(segment: TimelineSegment | undefined, progress: number): number {
  if (!segment) return 0;
  const span = segment.end - segment.start;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (progress - segment.start) / span));
}

/**
 * Where "previous turn" and "next turn" go, like a music player: back restarts the current turn once it is a
 * little way in, and only steps to the previous turn from near its start. Returns null when there is nowhere to go.
 */
export function skipTarget(timeline: readonly TimelineSegment[], current: number, progress: number, direction: -1 | 1): number | null {
  if (timeline.length === 0) return null;
  const position = timeline.findIndex((s) => s.index === current);
  const here = position >= 0 ? position : 0;
  if (direction === 1) {
    const next = timeline[here + 1];
    return next ? next.index : null;
  }
  const segment = timeline[here];
  if (segment && withinSegment(segment, progress) > 0.2) return segment.index;
  const previous = timeline[here - 1];
  if (previous) return previous.index;
  return segment ? segment.index : null;
}

/** "About 6 min", "Under a minute". */
export function durationLabel(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  if (s < 50) return 'Under a minute';
  return `About ${Math.max(1, Math.round(s / 60))} min`;
}

/** "About 3 min left", "Less than a minute left", "Nearly done". */
export function remainingLabel(totalSeconds: number, progress: number): string {
  const p = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 1) : 0;
  const left = (Number.isFinite(totalSeconds) ? Math.max(0, totalSeconds) : 0) * (1 - p);
  if (left < 8) return 'Nearly done';
  if (left < 50) return 'Less than a minute left';
  return `About ${Math.max(1, Math.round(left / 60))} min left`;
}

/** The speed options of the practice player: multipliers on the learner's own reading speed setting. */
export const SPEEDS = ['0.8', '1', '1.2'] as const;
export type Speed = (typeof SPEEDS)[number];

/** Session rate for a speed choice on top of the learner's base rate (settings.ttsRate, 0.7..1.2). */
export function rateFor(baseRate: number, speed: Speed): number {
  const base = Number.isFinite(baseRate) && baseRate > 0 ? baseRate : 1;
  return Math.round(base * Number(speed) * 100) / 100;
}
