import { clamp } from '../geom';

export interface Pt {
  x: number;
  y: number;
}

/**
 * The climb, in the scene's 480 x 320 art space: the ground start, then one stepping-stone cloud per band
 * (4, 5, 6, 7, 8) and the summit cloud for band 9. Progress is linear in waypoints, so `bandToProgress(6)`
 * lands exactly on the band 6 stone.
 */
export const CLIMB_WAYPOINTS: readonly Pt[] = [
  { x: 66, y: 270 },
  { x: 140, y: 244 },
  { x: 248, y: 224 },
  { x: 368, y: 198 },
  { x: 322, y: 150 },
  { x: 196, y: 122 },
  { x: 300, y: 64 },
];

/** Band shown on each waypoint (the start has none). */
export const CLIMB_BANDS: readonly (number | null)[] = [null, 4, 5, 6, 7, 8, 9];

const LAST = CLIMB_WAYPOINTS.length - 1;

function waypoint(i: number): Pt {
  return CLIMB_WAYPOINTS[clamp(i, 0, LAST)] ?? { x: 0, y: 0 };
}

/** Uniform Catmull-Rom position at parameter u in [0, LAST]. */
function spline(u: number): Pt {
  const i = Math.min(Math.floor(u), LAST - 1);
  const t = u - i;
  const p0 = waypoint(i - 1);
  const p1 = waypoint(i);
  const p2 = waypoint(i + 1);
  const p3 = waypoint(i + 2);
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

/** Where the marker stands for a progress value in 0..1 (clamped; NaN counts as 0). */
export function climbPoint(progress: number): Pt {
  const p = spline(clamp(progress, 0, 1) * LAST);
  return { x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)) };
}

/** SVG path for the stretch of trail between two progress values. */
export function climbTrail(from = 0, to = 1, stepsPerSegment = 12): string {
  const a = clamp(from, 0, 1);
  const b = clamp(to, 0, 1);
  if (b <= a) return '';
  const steps = Math.max(1, Math.ceil((b - a) * LAST * stepsPerSegment));
  const parts: string[] = [];
  for (let s = 0; s <= steps; s += 1) {
    const p = spline((a + ((b - a) * s) / steps) * LAST);
    parts.push(`${s === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  return parts.join('');
}

/** Progress value that puts the marker on a band: band 3 (or lower) is the ground, band 9 the summit. */
export function bandToProgress(band: number): number {
  return clamp((band - 3) / 6, 0, 1);
}

/** Index of the last waypoint the learner has reached. */
export function reachedIndex(progress: number): number {
  return Math.floor(clamp(progress, 0, 1) * LAST + 1e-6);
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type TagSide = 'above' | 'right' | 'left';

/** Scene size in art units. */
export const CLIMB_SCENE = { w: 480, h: 320 } as const;
/** Nimbus marker scale on the 120-unit mascot grid. */
export const MARKER_SCALE = 0.5;
/** Feet to the top of Nimbus's head, in scene units. */
export const MARKER_HEAD = 74 * MARKER_SCALE;

const TAG_W = 50;
const TAG_H = 22;
/** Length of the little pointer on the band tag. */
export const TAG_TAIL = 6;
const GAP = 3;
const HALF_BODY = 48 * MARKER_SCALE;
const EDGE = 8;

/** The pill of the band tag for a marker standing at `at` (the pointer sits outside this box, towards Nimbus). */
export function tagBox(at: Pt, side: TagSide): Box {
  if (side === 'above') return { x: at.x - TAG_W / 2, y: at.y - MARKER_HEAD - GAP - TAG_TAIL - TAG_H, w: TAG_W, h: TAG_H };
  const y = at.y - MARKER_HEAD * 0.72 - TAG_H / 2;
  const off = HALF_BODY + GAP + TAG_TAIL;
  return { x: side === 'right' ? at.x + off : at.x - off - TAG_W, y, w: TAG_W, h: TAG_H };
}

/**
 * Things the band tag must never cover: the summit cloud (its tall middle puff holding the big 9, then its wide
 * body) and the flag. The cloud's soft bottom edge is left out so the tag may tuck under it.
 */
export function climbObstacles(): Box[] {
  const s = CLIMB_WAYPOINTS[CLIMB_WAYPOINTS.length - 1] ?? { x: 300, y: 64 };
  return [
    { x: s.x - 28, y: s.y - 14, w: 56, h: 50 },
    { x: s.x - 54, y: s.y + 2, w: 108, h: 34 },
    { x: s.x + 36, y: s.y - 46, w: 34, h: 46 },
  ];
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function inFrame(b: Box): boolean {
  return b.x >= EDGE && b.y >= EDGE && b.x + b.w <= CLIMB_SCENE.w - EDGE && b.y + b.h <= CLIMB_SCENE.h - EDGE;
}

/**
 * Where the band tag goes: above Nimbus when there is room, otherwise beside him, so it never hides the summit,
 * the flag or runs off the frame.
 */
export function tagSide(at: Pt): TagSide {
  const obstacles = climbObstacles();
  for (const side of ['above', 'right', 'left'] as const) {
    const box = tagBox(at, side);
    const grown = side === 'above' ? { ...box, h: box.h + TAG_TAIL } : box;
    if (inFrame(grown) && !obstacles.some((o) => overlaps(grown, o))) return side;
  }
  return 'left';
}

/** Bands are shown like "6.5" or "7". */
export function formatBand(band: number): string {
  const half = Math.round(clamp(band, 0, 9) * 2) / 2;
  return Number.isInteger(half) ? String(half) : half.toFixed(1);
}
