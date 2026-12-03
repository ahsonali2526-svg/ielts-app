/**
 * Band calculator maths on top of @/lib/scoring: the step-by-step story of the overall rounding, the score
 * combinations that reach a target, and how many correct answers a Listening or Reading band means.
 * Pure functions only; every result agrees with `overallBand` and `rawToBand` (the tests check that).
 */
import { bandTable, overallBand, rawToBand, sumNeededForOverall, type BandKind, type BandRow } from '@/lib/scoring';
import { FOUR_SKILLS, type FourSkill } from './facts';

export type Bands = Record<FourSkill, number>;

export const SKILL_LABEL: Record<FourSkill, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };

/** Half bands from `min` to `max`, both included. */
export function halfSteps(min: number, max: number): number[] {
  const out: number[] = [];
  for (let b = Math.ceil(min * 2) / 2; b <= max + 1e-9; b += 0.5) out.push(b);
  return out;
}

/** Snap any number to a half band inside 0..9 (bad input becomes 0). */
export function clampBand(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(9, Math.max(0, Math.round(value * 2) / 2));
}

/** "6.0", "6.25", "6.375": at least one decimal, no trailing zeros beyond it. */
export function formatMean(value: number): string {
  if (!Number.isFinite(value)) return '0.0';
  const fixed = value.toFixed(3).replace(/0+$/, '');
  return fixed.endsWith('.') ? `${fixed}0` : fixed;
}

/* ------------------------------------------------------------------ overall rounding, explained */

/**
 * What the rounding did:
 * - `stays`: the mean is already a whole or half band.
 * - `quarter-up`: the official tie rule (.25 goes up to .5, .75 up to the next whole band).
 * - `nearest-up` / `nearest-down`: .375 and .875 round up, .125 and .625 round down to the nearest half band.
 */
export type RoundingKind = 'stays' | 'quarter-up' | 'nearest-up' | 'nearest-down';

export interface OverallExplanation {
  bands: Bands;
  sum: number;
  mean: number;
  /** Part of the mean after the last half band: 0, .125 or .25 or .375 (always below .5). */
  remainder: number;
  /** Half bands either side of the mean. */
  lower: number;
  upper: number;
  kind: RoundingKind;
  overall: number;
  /** One plain-English sentence for step 3. */
  rule: string;
}

export function explainOverall(bands: Bands): OverallExplanation {
  const clean = Object.fromEntries(FOUR_SKILLS.map((skill) => [skill, clampBand(bands[skill])])) as Bands;
  const sum = FOUR_SKILLS.reduce((total, skill) => total + clean[skill], 0);
  const mean = sum / 4;
  const overall = overallBand(clean.listening, clean.reading, clean.writing, clean.speaking);
  const lower = Math.floor(mean * 2 + 1e-9) / 2;
  const upper = lower + 0.5;
  const remainder = Math.round((mean - lower) * 1000) / 1000;
  const m = formatMean(mean);
  const whole = Number.isInteger(overall);

  let kind: RoundingKind;
  let rule: string;
  if (remainder === 0) {
    kind = 'stays';
    rule = `${m} is already a ${Number.isInteger(mean) ? 'whole' : 'half'} band, so nothing changes.`;
  } else if (remainder === 0.25) {
    kind = 'quarter-up';
    rule = whole
      ? `${m} ends in .75, and the official rule rounds .75 up to the next whole band.`
      : `${m} ends in .25, and the official rule rounds .25 up to the next half band.`;
  } else if (overall === upper) {
    kind = 'nearest-up';
    rule = `${m} is closer to ${upper.toFixed(1)} than to ${lower.toFixed(1)}, so it rounds up.`;
  } else {
    kind = 'nearest-down';
    rule = `${m} is closer to ${lower.toFixed(1)} than to ${upper.toFixed(1)}, so it rounds down.`;
  }
  return { bands: clean, sum, mean, remainder, lower, upper, kind, overall, rule };
}

export interface NextStep {
  target: number;
  /** Section bands still to gain, in total (a multiple of 0.5). */
  more: number;
}

/** How much more, across the four skills, reaches the next half band overall. `null` at 9. */
export function nextOverallStep(bands: Bands): NextStep | null {
  const { sum, overall } = explainOverall(bands);
  if (overall >= 9) return null;
  const target = overall + 0.5;
  return { target, more: Math.max(0.5, sumNeededForOverall(target) - sum) };
}

/* ------------------------------------------------------------------ correct answers */

export type ReadingModule = 'academic' | 'general';

export function readingKind(module: ReadingModule): BandKind {
  return module === 'general' ? 'readingGeneral' : 'readingAcademic';
}

/** The raw-score row for a band, or `null` when the table has no row for it (below the floor). */
export function rowForBand(kind: BandKind, band: number): BandRow | null {
  return bandTable(kind).find((row) => row.band === band) ?? null;
}

/**
 * Fewest correct answers (out of 40) that give at least `band`. Bands between table rows (impossible here, since
 * the tables cover every half band) and bands below the floor return `null`.
 */
export function minCorrectFor(kind: BandKind, band: number): number | null {
  const rows = bandTable(kind).filter((row) => row.band >= band);
  if (rows.length === 0) return null;
  const lowest = rows.reduce((best, row) => (row.min < best.min ? row : best));
  return rawToBand(kind, lowest.min) >= band ? lowest.min : null;
}

/** The band for a raw score, as a pure re-export so screens import one module. */
export function bandForCorrect(kind: BandKind, correct: number): number {
  return rawToBand(kind, correct, 40);
}

/* ------------------------------------------------------------------ "What do I need?" */

export interface Combo {
  id: string;
  title: string;
  blurb: string;
  bands: Bands;
  sum: number;
  overall: number;
}

/** Strongest-first offsets from the target. Every pattern sums to -1 or more, so it reaches the target exactly. */
const PATTERNS: readonly { id: string; title: string; blurb: string; offsets: readonly [number, number, number, number] }[] = [
  { id: 'balanced', title: 'Even all round', blurb: 'The same band in every skill.', offsets: [0, 0, 0, 0] },
  { id: 'two-half', title: 'Two skills a little lower', blurb: 'Half a band lower in your two weaker skills.', offsets: [0, 0, -0.5, -0.5] },
  { id: 'one-lower', title: 'One weaker skill', blurb: 'A full band lower in your weakest skill.', offsets: [0, 0, 0, -1] },
  { id: 'carry', title: 'A strength carries a weakness', blurb: 'Half a band up in your best skill covers more below.', offsets: [0.5, 0, -0.5, -1] },
  { id: 'spiky', title: 'One big strength', blurb: 'A full band up in your best skill balances two weaker ones.', offsets: [1, 0, -1, -1] },
];

/** Usual order from strongest to weakest for most learners; the chosen weakest skill moves to the end. */
export const DEFAULT_ORDER: readonly FourSkill[] = ['listening', 'reading', 'speaking', 'writing'];

export function skillOrder(weakest: FourSkill | null): FourSkill[] {
  if (!weakest) return [...DEFAULT_ORDER];
  return [...DEFAULT_ORDER.filter((skill) => skill !== weakest), weakest];
}

export interface ComboOptions {
  weakest?: FourSkill | null;
  /** No skill may be below this band (`null` = any). */
  minEach?: number | null;
}

/** Example section scores that give exactly `target` overall, most even first. */
export function targetCombos(target: number, options: ComboOptions = {}): Combo[] {
  const goal = clampBand(target);
  const order = skillOrder(options.weakest ?? null);
  const floor = options.minEach ?? null;
  const seen = new Set<string>();
  const out: Combo[] = [];
  for (const pattern of PATTERNS) {
    const bands = { listening: 0, reading: 0, writing: 0, speaking: 0 } as Bands;
    order.forEach((skill, i) => {
      bands[skill] = goal + (pattern.offsets[i] ?? 0);
    });
    const values = FOUR_SKILLS.map((skill) => bands[skill]);
    if (values.some((v) => v < 1 || v > 9)) continue;
    if (floor !== null && values.some((v) => v < floor)) continue;
    const overall = overallBand(bands.listening, bands.reading, bands.writing, bands.speaking);
    if (overall !== goal) continue;
    const signature = values.join('|');
    if (seen.has(signature)) continue;
    seen.add(signature);
    out.push({ id: pattern.id, title: pattern.title, blurb: pattern.blurb, bands, sum: values.reduce((a, b) => a + b, 0), overall });
  }
  return out;
}
