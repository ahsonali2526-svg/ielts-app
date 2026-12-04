/**
 * Test-day band projection: where the learner's recent trend points by their test date. Deliberately cautious:
 * it needs a few results spread over at least a week, it never adds more than one band to the current estimate,
 * never goes beyond 9, and never projects below the current estimate (a dip in practice scores is more often a
 * harder set than lost skill). Always shown as an estimate. Pure.
 */
import { daysUntil } from '@/lib/dates';
import { roundHalf } from '@/lib/scoring';

const DAY_MS = 86_400_000;

export interface TrendPoint {
  /** When (ms). */
  at: number;
  band: number;
}

export interface ProjectionInput {
  /** The current overall estimate (or the estimate from the skills measured so far). */
  current: number | null;
  /** One band trend per skill (as `bandTrend` gives them); skills are fitted apart so their levels do not mix. */
  series: readonly (readonly TrendPoint[])[];
  testDate: string | null;
  today: string;
  /** Results needed in all (default 3). */
  minPoints?: number;
  /** Days the results must span (default 7). */
  minSpanDays?: number;
}

export interface Projection {
  band: number;
  current: number;
  /** band minus current, 0 to 1. */
  gain: number;
  daysLeft: number;
}

/** Most a projection may add to the current estimate. */
export const MAX_GAIN = 1;

/** Least-squares slope in bands per day, or null with fewer than two points or no spread in time. */
export function trendSlope(points: readonly TrendPoint[]): number | null {
  const valid = points.filter((p) => Number.isFinite(p.at) && Number.isFinite(p.band));
  if (valid.length < 2) return null;
  const xs = valid.map((p) => p.at / DAY_MS);
  const ys = valid.map((p) => p.band);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const dx = (xs[i] ?? 0) - mx;
    num += dx * ((ys[i] ?? 0) - my);
    den += dx * dx;
  }
  return den > 0 ? num / den : null;
}

/** The projected band for test day, or null when there is no date, no estimate or not enough data. */
export function projectBand(input: ProjectionInput): Projection | null {
  const { current } = input;
  if (current === null || !Number.isFinite(current)) return null;
  const daysLeft = daysUntil(input.testDate, input.today);
  if (daysLeft === null || daysLeft < 0) return null;

  const all = input.series.flat().filter((p) => Number.isFinite(p.at) && Number.isFinite(p.band));
  if (all.length < (input.minPoints ?? 3)) return null;
  const times = all.map((p) => p.at);
  const span = (Math.max(...times) - Math.min(...times)) / DAY_MS;
  if (span < (input.minSpanDays ?? 7)) return null;

  // Mean of the per-skill slopes, weighted by how many results each rests on.
  let weighted = 0;
  let weight = 0;
  for (const series of input.series) {
    const slope = trendSlope(series);
    if (slope === null) continue;
    weighted += slope * series.length;
    weight += series.length;
  }
  if (weight === 0) return null;
  const slope = weighted / weight;

  const gain = Math.min(MAX_GAIN, Math.max(0, slope * daysLeft));
  const band = Math.min(9, current + MAX_GAIN, Math.max(current, roundHalf(current + gain)));
  return { band, current, gain: band - current, daysLeft };
}
