/**
 * Layout maths for one stage of the trail. The trail climbs bottom to top: the stage banner sits at the bottom of its
 * block, the steps zig-zag above it, and the trail comes back to the centre at the top to meet the next banner.
 *
 * x is a percentage of the trail's width and y is in px from the top of the stage block, so the SVG uses
 * `viewBox="0 0 100 <height>"` with `preserveAspectRatio="none"` and non-scaling strokes.
 */
import { trailOffset } from './progress';

export interface Pt { x: number; y: number }

export interface StageGeometry {
  height: number;
  banner: Pt;
  nodes: Pt[];
  /** Points the trail runs through, bottom to top: entry, banner, each step, exit. */
  points: Pt[];
}

export interface TrailMetrics {
  /** Height of the banner row. */
  banner: number;
  /** Height of each step row. */
  row: number;
  /** Space above the last step before the next banner. */
  top: number;
  /** Largest sideways swing from the centre, in % of the width. */
  amp: number;
}

export const MOBILE_METRICS: TrailMetrics = { banner: 148, row: 112, top: 28, amp: 24 };
export const DESKTOP_METRICS: TrailMetrics = { banner: 156, row: 120, top: 36, amp: 22 };

/** `startIndex` is the step's index along the whole path, so the zig-zag flows on from stage to stage. */
export function stageGeometry(count: number, startIndex: number, m: TrailMetrics): StageGeometry {
  const n = Math.max(0, Math.floor(count));
  const height = m.banner + n * m.row + m.top;
  const banner = { x: 50, y: height - m.banner / 2 };
  const nodes = Array.from({ length: n }, (_, i) => ({
    x: 50 + trailOffset(startIndex + i) * m.amp,
    y: height - m.banner - (i + 0.5) * m.row,
  }));
  return { height, banner, nodes, points: [{ x: 50, y: height }, banner, ...nodes, { x: 50, y: 0 }] };
}

const f = (v: number) => (Math.round(v * 100) / 100).toString();

/** A smooth trail through the points: vertical S-curves between each pair. Empty for fewer than two points. */
export function trailPath(points: readonly Pt[]): string {
  const [first, ...rest] = points;
  if (!first || rest.length === 0) return '';
  let d = `M${f(first.x)} ${f(first.y)}`;
  let prev = first;
  for (const p of rest) {
    const midY = (prev.y + p.y) / 2;
    d += `C${f(prev.x)} ${f(midY)} ${f(p.x)} ${f(midY)} ${f(p.x)} ${f(p.y)}`;
    prev = p;
  }
  return d;
}

/**
 * How much of a stage's trail is lit (gold): everything for a stage below the learner, nothing above, and up to the
 * next step in the learner's own stage. Returns the number of points to draw through (0 = none).
 */
export function litPoints(geo: StageGeometry, stageState: 'below' | 'current' | 'above', nextIndex: number): number {
  if (stageState === 'below') return geo.points.length;
  if (stageState === 'above') return 0;
  // entry + banner + steps up to and including the next one
  return Math.min(geo.points.length, 2 + Math.max(0, nextIndex) + 1);
}
