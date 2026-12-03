/**
 * IELTS band arithmetic. Rules follow docs/research/scoring.md:
 *
 * - Listening and Reading: a raw score out of 40 converts to a band through a table. IELTS publishes only anchor
 *   points and says the marks needed vary slightly between test versions, so every conversion is APPROXIMATE and
 *   the UI must say so. The table lives in src/data/facts.json (`rawToBand`) so it can be re-verified without code
 *   changes.
 * - Overall band: the mean of the four section bands, rounded to the nearest half band, where a mean ending in .25
 *   goes UP to the next half band and one ending in .75 goes UP to the next whole band (official rule).
 * - Writing: Task 2 counts twice as much as Task 1. How the result is rounded is not published, so `writingBand`
 *   is an estimate: nearest half band by default, with a conservative 'down' mode for showing a range.
 */
import facts from '@/data/facts.json';

export type BandKind = 'listening' | 'readingAcademic' | 'readingGeneral';
export type BandTone = 'good' | 'info' | 'warn' | 'bad';

/** One row of a conversion table: raw scores `min`..`max` (out of 40) give `band`. */
export interface BandRow {
  band: number;
  min: number;
  max: number;
}

const KINDS: readonly BandKind[] = ['listening', 'readingAcademic', 'readingGeneral'];

/** Minimum raw score for each band, highest first (scoring.md, "engineer form"). Used if facts.json is unusable. */
const FALLBACK: Record<BandKind, readonly (readonly [number, number])[]> = {
  listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [11, 4], [8, 3.5], [6, 3], [4, 2.5]],
  readingAcademic: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5]],
  readingGeneral: [[40, 9], [39, 8.5], [37, 8], [36, 7.5], [34, 7], [32, 6.5], [30, 6], [27, 5.5], [23, 5], [19, 4.5], [15, 4], [12, 3.5], [9, 3], [6, 2.5]],
};

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function withMax(rows: { band: number; min: number }[]): BandRow[] {
  const sorted = rows.slice().sort((a, b) => b.min - a.min);
  return sorted.map((row, i) => {
    const above = sorted[i - 1];
    return { band: row.band, min: row.min, max: above ? above.min - 1 : 40 };
  });
}

/** Accepts `{ band, min, max? }` rows or `[min, band]` pairs; anything else makes the whole table fall back. */
function readTable(raw: unknown, kind: BandKind): BandRow[] {
  const fallback = () => withMax(FALLBACK[kind].map(([min, band]) => ({ band, min })));
  if (!Array.isArray(raw) || raw.length < 3) return fallback();
  const rows: { band: number; min: number }[] = [];
  for (const entry of raw as unknown[]) {
    let band: unknown;
    let min: unknown;
    if (Array.isArray(entry)) {
      [min, band] = entry as unknown[];
    } else if (typeof entry === 'object' && entry !== null) {
      ({ band, min } = entry as { band?: unknown; min?: unknown });
    }
    if (!finite(band) || !finite(min) || band < 0 || band > 9 || min < 0 || min > 40) return fallback();
    rows.push({ band, min });
  }
  return withMax(rows);
}

const source: unknown = (facts as { rawToBand?: unknown }).rawToBand;
const tables = Object.fromEntries(
  KINDS.map((kind) => [kind, readTable(typeof source === 'object' && source !== null ? (source as Record<string, unknown>)[kind] : undefined, kind)]),
) as Record<BandKind, BandRow[]>;

/** The conversion table for a paper, highest band first. Approximate: label it so wherever it is shown. */
export function bandTable(kind: BandKind): readonly BandRow[] {
  return tables[kind];
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * Round to the nearest half band; exact quarters go up (6.25 -> 6.5, 6.75 -> 7.0, 6.125 -> 6.0).
 * The tiny epsilon keeps values such as 19/3 * 3 that are a hair under a boundary from rounding the wrong way.
 */
export function roundHalf(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.floor(x * 2 + 0.5 + 1e-9) / 2;
}

/**
 * Approximate band for a Listening or Reading score.
 *
 * A set with fewer than 40 questions is scaled to /40 first (10 of 13 counts as 31 of 40). Scores under the lowest
 * row of the table step down half a band per missing mark and stop at band 1, because no reliable published mapping
 * exists down there.
 */
export function rawToBand(kind: BandKind, correct: number, total = 40): number {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return 1;
  const raw = clamp(Math.round((clamp(correct, 0, total) / total) * 40), 0, 40);
  const table = tables[kind];
  for (const row of table) if (raw >= row.min) return row.band;
  const lowest = table[table.length - 1];
  if (!lowest) return 1;
  return Math.max(1, lowest.band - 0.5 * (lowest.min - raw));
}

/** Rough band for a fraction correct (0..1; values above 1 are read as a percentage). Listening table by default. */
export function pctToBandEstimate(pct: number, kind: BandKind = 'listening'): number {
  if (!Number.isFinite(pct)) return 1;
  const fraction = clamp(pct > 1 ? pct / 100 : pct, 0, 1);
  return rawToBand(kind, fraction * 40, 40);
}

/**
 * How many more correct answers reach the next band, for "one more gets you to band 7" nudges.
 * `null` when the score is already in the top band of the table.
 */
export function marksToNextBand(kind: BandKind, correct: number, total = 40): { band: number; nextBand: number; marks: number } | null {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return null;
  const start = clamp(Math.round(correct), 0, total);
  const band = rawToBand(kind, start, total);
  for (let c = start + 1; c <= total; c += 1) {
    const next = rawToBand(kind, c, total);
    if (next > band) return { band, nextBand: next, marks: c - start };
  }
  return null;
}

/** Overall band from the four section bands, with the official rounding. */
export function overallBand(listening: number, reading: number, writing: number, speaking: number): number {
  const sum = listening + reading + writing + speaking;
  if (!Number.isFinite(sum)) return 0;
  return clamp(roundHalf(sum / 4), 0, 9);
}

/**
 * Estimated Writing band: Task 2 counts double. 'nearest' rounds to the nearest half band (quarters up);
 * 'down' rounds down to a half band, the conservative reading reported by former examiners.
 */
export function writingBand(task1: number, task2: number, mode: 'nearest' | 'down' = 'nearest'): number {
  const mean = (task1 + 2 * task2) / 3;
  if (!Number.isFinite(mean)) return 0;
  const rounded = mode === 'down' ? Math.floor(mean * 2 + 1e-9) / 2 : roundHalf(mean);
  return clamp(rounded, 0, 9);
}

const LABELS = ['Did not attempt', 'Non-user', 'Intermittent', 'Extremely limited', 'Limited', 'Modest', 'Competent', 'Good', 'Very good', 'Expert'] as const;

/** Official skill-level name for a band: 9 Expert, 8 Very good, 7 Good, 6 Competent ... Half bands use the band below. */
export function bandLabel(band: number): string {
  const index = Number.isFinite(band) ? clamp(Math.floor(band), 0, 9) : 0;
  return LABELS[index] ?? LABELS[0];
}

/** State token for a band: 7+ good, 5.5 to 6.5 info, 4 to 5 warn, below 4 bad. Pair it with text, never colour alone. */
export function bandTone(band: number): BandTone {
  if (!Number.isFinite(band)) return 'bad';
  if (band >= 7) return 'good';
  if (band >= 5.5) return 'info';
  if (band >= 4) return 'warn';
  return 'bad';
}

/** Theme-aware CSS colour for a band, for charts and SVG fills (`fill={bandColor(6.5)}`). */
export function bandColor(band: number): string {
  return `var(--${bandTone(band)})`;
}

/** "6.5", "7.0": bands always show one decimal. */
export function formatBand(band: number): string {
  return Number.isFinite(band) ? clamp(band, 0, 9).toFixed(1) : '0.0';
}

/** Section bands must sum to at least this for an overall band of `target` (7.0 needs 27, 6.5 needs 25). */
export function sumNeededForOverall(target: number): number {
  return clamp(4 * target - 1, 0, 36);
}
