/**
 * Pure geometry helpers for hand-built SVG: arcs and wedges, polylines, smooth curves, rounded bars and
 * simple collision handling. No DOM: unit tested in geometry.test.ts.
 *
 * Angles are in degrees, measured clockwise from 12 o'clock (the natural reading of a pie or a gauge).
 */

export type Pt = readonly [number, number];

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Print a coordinate with at most two decimals (keeps path strings short and stable). */
export function n(value: number): string {
  const r = Math.round(value * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

export function polar(cx: number, cy: number, r: number, angleDeg: number): Pt {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

/** An open arc (for strokes) from angle a0 to a1, clockwise when a1 > a0. */
export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const sweep = a1 - a0;
  if (Math.abs(sweep) >= 360) {
    // SVG cannot draw a full circle with one arc: use two halves.
    const [x0, y0] = polar(cx, cy, r, a0);
    const [x1, y1] = polar(cx, cy, r, a0 + 180);
    const flag = sweep > 0 ? 1 : 0;
    return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 1 ${flag} ${n(x1)} ${n(y1)}A${n(r)} ${n(r)} 0 1 ${flag} ${n(x0)} ${n(y0)}`;
  }
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const large = Math.abs(sweep) > 180 ? 1 : 0;
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${large} ${sweep > 0 ? 1 : 0} ${n(x1)} ${n(y1)}`;
}

/** A closed wedge (rInner = 0, a pie slice) or ring segment (rInner > 0, a donut slice). */
export function sectorPath(cx: number, cy: number, rOuter: number, rInner: number, a0: number, a1: number): string {
  const sweep = a1 - a0;
  if (Math.abs(sweep) >= 359.999) {
    const outer = `${arcPath(cx, cy, rOuter, a0, a0 + 360)}Z`;
    return rInner > 0 ? `${outer}${arcPath(cx, cy, rInner, a0 + 360, a0)}Z` : outer;
  }
  const large = Math.abs(sweep) > 180 ? 1 : 0;
  const [ox0, oy0] = polar(cx, cy, rOuter, a0);
  const [ox1, oy1] = polar(cx, cy, rOuter, a1);
  if (rInner <= 0) {
    return `M${n(cx)} ${n(cy)}L${n(ox0)} ${n(oy0)}A${n(rOuter)} ${n(rOuter)} 0 ${large} 1 ${n(ox1)} ${n(oy1)}Z`;
  }
  const [ix0, iy0] = polar(cx, cy, rInner, a0);
  const [ix1, iy1] = polar(cx, cy, rInner, a1);
  return `M${n(ox0)} ${n(oy0)}A${n(rOuter)} ${n(rOuter)} 0 ${large} 1 ${n(ox1)} ${n(oy1)}L${n(ix1)} ${n(iy1)}A${n(rInner)} ${n(rInner)} 0 ${large} 0 ${n(ix0)} ${n(iy0)}Z`;
}

export interface PieSlice {
  index: number;
  value: number;
  /** Share of the whole, 0..1. */
  fraction: number;
  start: number;
  end: number;
  mid: number;
}

/** Turn values into clockwise slices starting at `startAngle` (default 12 o'clock). Negative values count as 0. */
export function pieSlices(values: readonly number[], startAngle = 0, totalAngle = 360): PieSlice[] {
  const clean = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = clean.reduce((sum, v) => sum + v, 0);
  let angle = startAngle;
  return clean.map((value, index) => {
    const fraction = total > 0 ? value / total : 0;
    const start = angle;
    const end = angle + fraction * totalAngle;
    angle = end;
    return { index, value, fraction, start, end, mid: (start + end) / 2 };
  });
}

/**
 * Whole-number percentages that add up to exactly 100 (largest remainder method), so pie labels never read
 * 33% + 33% + 33%.
 */
export function roundedPercents(values: readonly number[]): number[] {
  const clean = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = clean.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return clean.map(() => 0);
  const exact = clean.map((v) => (v / total) * 100);
  const floors = exact.map((v) => Math.floor(v + 1e-9));
  let left = 100 - floors.reduce((sum, v) => sum + v, 0);
  const order = exact.map((v, i) => ({ i, rem: v - Math.floor(v + 1e-9) })).sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] = (floors[i] ?? 0) + 1;
    left -= 1;
  }
  return floors;
}

/** Straight polyline: "M x y L x y ...". */
export function linePath(points: readonly Pt[]): string {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join('');
}

/** Closed polygon. */
export function polygonPath(points: readonly Pt[]): string {
  return points.length ? `${linePath(points)}Z` : '';
}

/** Area under a polyline down to a baseline. */
export function areaPath(points: readonly Pt[], baselineY: number): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return '';
  return `${linePath(points)}L${n(last[0])} ${n(baselineY)}L${n(first[0])} ${n(baselineY)}Z`;
}

/**
 * A smooth curve through every point (Catmull-Rom converted to cubic Beziers). `tension` 0 gives straight
 * lines, 1 gives the classic rounded curve. Used for rivers and playful dashboard lines.
 */
export function smoothPath(points: readonly Pt[], tension = 1): string {
  if (points.length < 3) return linePath(points);
  const k = tension / 6;
  let d = '';
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    if (!p0 || !p1 || !p2 || !p3) continue;
    if (i === 0) d += `M${n(p1[0])} ${n(p1[1])}`;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${n(c1[0])} ${n(c1[1])} ${n(c2[0])} ${n(c2[1])} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

export function distance(a: Pt, b: Pt): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export function polylineLength(points: readonly Pt[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) total += distance(a, b);
  }
  return total;
}

export interface PathPoint {
  x: number;
  y: number;
  /** Direction of travel in degrees (0 = towards +x, 90 = towards +y). */
  angle: number;
}

/** The point a given distance along a polyline (clamped to its ends). */
export function pointAlong(points: readonly Pt[], dist: number): PathPoint {
  const first = points[0];
  if (!first) return { x: 0, y: 0, angle: 0 };
  let remaining = Math.max(0, dist);
  let angle = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const len = distance(a, b);
    if (len === 0) continue;
    angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    if (remaining <= len) {
      const t = remaining / len;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle };
    }
    remaining -= len;
  }
  const last = points[points.length - 1] ?? first;
  return { x: last[0], y: last[1], angle };
}

/** Evenly spaced points along a polyline (railway sleepers, footprints ...). */
export function sampleAlong(points: readonly Pt[], spacing: number, offset = spacing / 2): PathPoint[] {
  const total = polylineLength(points);
  const out: PathPoint[] = [];
  if (!(spacing > 0)) return out;
  for (let d = offset; d < total; d += spacing) out.push(pointAlong(points, d));
  return out;
}

export interface Segment {
  a: Pt;
  b: Pt;
  mid: Pt;
  length: number;
  /** Angle normalised to -90..90 so text set along the segment is never upside down. */
  textAngle: number;
}

/** The longest straight run of a polyline: the best place to set a label along a road or river. */
export function longestSegment(points: readonly Pt[]): Segment | null {
  let best: Segment | null = null;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const length = distance(a, b);
    if (!best || length > best.length) {
      let angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle <= -90) angle += 180;
      best = { a, b, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], length, textAngle: angle };
    }
  }
  return best;
}

export type BarEnd = 'top' | 'bottom' | 'left' | 'right';

/** A bar with a rounded data end and a square baseline end. */
export function roundedBarPath(x: number, y: number, w: number, h: number, radius: number, end: BarEnd): string {
  const width = Math.max(0, w);
  const height = Math.max(0, h);
  const vertical = end === 'top' || end === 'bottom';
  const r = Math.max(0, vertical ? Math.min(radius, width / 2, height) : Math.min(radius, height / 2, width));
  const x1 = x + width;
  const y1 = y + height;
  if (r === 0) return `M${n(x)} ${n(y)}H${n(x1)}V${n(y1)}H${n(x)}Z`;
  switch (end) {
    case 'top':
      return `M${n(x)} ${n(y1)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}H${n(x1 - r)}Q${n(x1)} ${n(y)} ${n(x1)} ${n(y + r)}V${n(y1)}Z`;
    case 'bottom':
      return `M${n(x)} ${n(y)}H${n(x1)}V${n(y1 - r)}Q${n(x1)} ${n(y1)} ${n(x1 - r)} ${n(y1)}H${n(x + r)}Q${n(x)} ${n(y1)} ${n(x)} ${n(y1 - r)}Z`;
    case 'right':
      return `M${n(x)} ${n(y)}H${n(x1 - r)}Q${n(x1)} ${n(y)} ${n(x1)} ${n(y + r)}V${n(y1 - r)}Q${n(x1)} ${n(y1)} ${n(x1 - r)} ${n(y1)}H${n(x)}Z`;
    case 'left':
      return `M${n(x1)} ${n(y)}H${n(x + r)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + r)}V${n(y1 - r)}Q${n(x)} ${n(y1)} ${n(x + r)} ${n(y1)}H${n(x1)}Z`;
  }
}

export function boxesOverlap(a: Box, b: Box, pad = 0): boolean {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

/**
 * Push label positions apart along one axis so neighbours are at least `minGap` apart, keeping them inside
 * [lo, hi] where possible and as close to where they wanted to be as the gap allows. Returns the new positions in
 * the ORIGINAL order.
 */
export function spreadLabels(wanted: readonly number[], minGap: number, lo: number, hi: number): number[] {
  const order = wanted.map((pos, index) => ({ pos, index })).sort((a, b) => a.pos - b.pos || a.index - b.index);
  const placed = order.map((o) => clamp(o.pos, lo, hi));
  // Forward pass pushes down, backward pass pulls back up from the far edge.
  for (let i = 1; i < placed.length; i += 1) {
    const prev = placed[i - 1] ?? lo;
    if ((placed[i] ?? 0) < prev + minGap) placed[i] = prev + minGap;
  }
  const overflow = (placed[placed.length - 1] ?? lo) - hi;
  if (overflow > 0) {
    placed[placed.length - 1] = hi;
    for (let i = placed.length - 2; i >= 0; i -= 1) {
      const next = placed[i + 1] ?? hi;
      if ((placed[i] ?? 0) > next - minGap) placed[i] = next - minGap;
    }
  }
  const out = new Array<number>(wanted.length).fill(0);
  order.forEach((o, i) => { out[o.index] = placed[i] ?? o.pos; });
  return out;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

/** Point on an axis-aligned ellipse, same angle convention as `polar`. */
export function ellipsePoint(cx: number, cy: number, rx: number, ry: number, angleDeg: number): Pt {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
}

/** Is the point inside the box grown by `pad` on every side? */
export function pointInBox(p: Pt, box: Box, pad = 0): boolean {
  return p[0] >= box.x - pad && p[0] <= box.x + box.w + pad && p[1] >= box.y - pad && p[1] <= box.y + box.h + pad;
}
