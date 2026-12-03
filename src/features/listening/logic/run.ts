/**
 * Full-test runs and set links. A run plays parts 1 to 4 of one test in order; the scores so far travel in the
 * URL (`?run=7-10.8-10`), so a run needs no storage, survives a reload and ends with a whole-test result.
 */
import { rawToBand } from '@/lib/scoring';

export type SetMode = 'exam' | 'practice';

export interface PartScore {
  correct: number;
  total: number;
}

const START = 'start';

/** Scores of the parts already played in this run, or null when the screen is not part of a run. */
export function parseRun(value: string | null): PartScore[] | null {
  if (value === null) return null;
  if (value === '' || value === START) return [];
  const out: PartScore[] = [];
  for (const piece of value.split('.').slice(0, 3)) {
    const m = /^(\d{1,2})-(\d{1,2})$/.exec(piece);
    if (!m) return [];
    const correct = Number(m[1]);
    const total = Number(m[2]);
    if (total < 1 || correct > total) return [];
    out.push({ correct, total });
  }
  return out;
}

/**
 * Keeps only the scores that can belong to the parts before `part` (a hand-edited or stale link may carry more), so
 * a run never shows more than four parts and part labels stay right. Use `firstRunPart` to label them.
 */
export function fitRun(run: readonly PartScore[] | null, part: number): PartScore[] | null {
  if (!run) return null;
  const room = Math.max(0, Math.floor(part) - 1);
  return room === 0 ? [] : run.slice(Math.max(0, run.length - room));
}

/** The part number of the first score in a run that reaches `part` with `earlier` scores before it. */
export function firstRunPart(part: number, earlier: number): number {
  return Math.max(1, part - earlier);
}

export function formatRun(scores: readonly PartScore[]): string {
  return scores.length ? scores.map((s) => `${s.correct}-${s.total}`).join('.') : START;
}

export function parseMode(value: string | null): SetMode | null {
  return value === 'exam' || value === 'practice' ? value : null;
}

/** Route of a set, with an optional mode preset and run state. */
export function setHref(id: string, opts: { mode?: SetMode | null; run?: readonly PartScore[] | null } = {}): string {
  const params = new URLSearchParams();
  if (opts.run) params.set('run', formatRun(opts.run));
  if (opts.mode) params.set('mode', opts.mode);
  const q = params.toString();
  return `/listening/${encodeURIComponent(id)}${q ? `?${q}` : ''}`;
}

export interface RunTotals {
  correct: number;
  total: number;
  /** Band from the official table (exact when all four parts of 10 were played). */
  band: number;
}

export function runTotals(scores: readonly PartScore[]): RunTotals {
  const correct = scores.reduce((s, p) => s + p.correct, 0);
  const total = scores.reduce((s, p) => s + p.total, 0);
  return { correct, total, band: total > 0 ? rawToBand('listening', correct, total) : 0 };
}

interface RunEntry {
  id: string;
  test: number;
  part: number;
}

export type RunStep =
  /** Not part of a run. */
  | { kind: 'single' }
  /** More parts to play: go to `href`. */
  | { kind: 'next'; href: string; part: number; scores: PartScore[] }
  /** The last part is done: `scores` holds every part played. */
  | { kind: 'finished'; scores: PartScore[] };

/**
 * Where a full-test run goes after this part: the next part of the same test (carrying the scores so far in the
 * URL, in the same mode), or the whole-test result once there is no later part.
 */
export function runStep(
  entries: readonly RunEntry[],
  current: { test: number; part: number },
  run: readonly PartScore[] | null,
  score: PartScore,
  mode: SetMode,
): RunStep {
  if (!run) return { kind: 'single' };
  const scores = [...run, score];
  const next = entries
    .filter((e) => e.test === current.test && e.part > current.part)
    .sort((a, b) => a.part - b.part)[0];
  if (!next || scores.length >= 4) return { kind: 'finished', scores };
  return { kind: 'next', href: setHref(next.id, { mode, run: scores }), part: next.part, scores };
}
