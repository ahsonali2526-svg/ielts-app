/**
 * Label and badge placement for MapDiagram (pure, tested in mapLayout.test.ts).
 *
 * Map coordinates run x 0..100 and y 0..spec.height. Everything here is converted to pixels for the real
 * container width, so type keeps a legible size on a 360px phone. Labels are placed in priority order; each one
 * tries a few candidate spots and takes the first that does not collide with what is already there.
 */
import { boxesOverlap, longestSegment, sampleAlong, type Box, type Pt } from './geometry';
import { clamp } from './scale';
import { maxLineWidth, wrapBalanced, type TextStyle } from './text';
import type { MapFeature, MapSpec } from './types';

export type LabelTone = 'ink' | 'muted' | 'water' | 'area' | 'road';
export type LabelHalo = 'land' | 'road' | 'none';

export interface MapLabel {
  key: string;
  kind: 'building' | 'area' | 'point' | 'line' | 'free' | 'here' | 'answer';
  lines: string[];
  /** Centre of the text block, in pixels. */
  x: number;
  y: number;
  /** Rotation about the centre in degrees (labels set along roads and rivers). */
  angle: number;
  size: number;
  weight: 400 | 500 | 600 | 700;
  italic: boolean;
  tone: LabelTone;
  halo: LabelHalo;
  /** Halo colour override (area labels take the colour of the ground they sit on). */
  haloColor?: string;
  lineHeight: number;
  box: Box;
}

const AREA_VARS: Record<Extract<MapFeature, { kind: 'area' }>['fill'], string> = {
  park: 'park', water: 'water', sand: 'sand', farmland: 'farm', 'car-park': 'carpark', plaza: 'plaza', forest: 'forest',
  garden: 'garden', field: 'field', residential: 'residential', industrial: 'industrial',
};

/** CSS variable holding the base colour of an area fill. */
export function areaColor(fill: Extract<MapFeature, { kind: 'area' }>['fill']): string {
  return `var(--c9-map-${AREA_VARS[fill]})`;
}

/** Pattern id suffix for an area fill. */
export function areaPatternKey(fill: Extract<MapFeature, { kind: 'area' }>['fill']): string {
  return AREA_VARS[fill];
}

export interface MapBadge {
  letter: string;
  /** Centre in pixels and as a percentage of the map box (for the HTML overlay). */
  x: number;
  y: number;
  left: number;
  top: number;
}

export interface MapLayout {
  width: number;
  height: number;
  /** Pixels per map unit. */
  scale: number;
  fontSize: number;
  badgeSize: number;
  iconRadius: number;
  labels: MapLabel[];
  badges: MapBadge[];
  /** Feature indexes whose pictogram is hidden because a letter badge stands there instead. */
  hiddenPoints: Set<number>;
  /**
   * Drawn box of every building, in pixels, by feature index. Usually the spec's box; a building whose name
   * almost fits is grown by a few pixels so the name sits inside it rather than beside it.
   */
  buildings: Map<number, Box>;
  /**
   * True when the revealed answers (review mode) sit on the map as pills. On a crowded small map they cannot all
   * fit cleanly; then this is false, the map is laid out as if no answers were given, and the component lists the
   * answers under the map instead.
   */
  answersInline: boolean;
  compass: { x: number; y: number; r: number } | null;
}

export interface MapLayoutOptions {
  showLetters?: boolean;
  answers?: Record<string, string>;
}

type Tagged = Extract<MapFeature, { kind: 'area' | 'building' | 'point' }>;
type LineFeature = Extract<MapFeature, { kind: 'road' | 'path' | 'railway' | 'river' }>;

/** Drawn stroke width of a line feature in pixels (fill only; casings add 2.5). Shared with MapShapes. */
export function lineWidthPx(f: LineFeature, scale: number): number {
  if (f.kind === 'road') return Math.max(5, (f.width ?? 3.4) * scale);
  if (f.kind === 'river') return Math.max(6, (f.width ?? 6) * scale);
  return f.kind === 'railway' ? 7 : 3;
}

function centreOf(f: Tagged): Pt {
  return f.kind === 'point' ? [f.x, f.y] : [f.x + f.w / 2, f.y + f.h / 2];
}

function textBox(lines: readonly string[], style: TextStyle, lineHeight: number, cx: number, cy: number, angle = 0, pad = 2): Box {
  const w = maxLineWidth(lines, style) + pad * 2;
  const h = lines.length * lineHeight + pad * 2;
  if (!angle) return { x: cx - w / 2, y: cy - h / 2, w, h };
  const a = (Math.abs(angle) * Math.PI) / 180;
  const bw = w * Math.cos(a) + h * Math.sin(a);
  const bh = w * Math.sin(a) + h * Math.cos(a);
  return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
}

export function layoutMap(spec: MapSpec, width: number, options: MapLayoutOptions = {}): MapLayout {
  const { showLetters = true, answers } = options;
  const W = Math.max(240, Math.round(width));
  const s = W / 100;
  const H = Math.round(spec.height * s);
  const fontSize = clamp(W * 0.02, 12, 14.5);
  const lineHeight = Math.round(fontSize * 1.22);
  const badgeSize = Math.round(clamp(W * 0.075, 26, 32));
  const iconRadius = clamp(W * 0.02, 10, 12.5);
  const px = (p: Pt): Pt => [p[0] * s, p[1] * s];

  const labels: MapLabel[] = [];
  const badges: MapBadge[] = [];
  const obstacles: Box[] = [];
  /** The small marks among the obstacles: badges, pictograms, the "you are here" dot and the compass. */
  const marks: Box[] = [];
  const badgeMarks: Box[] = [];
  const hiddenPoints = new Set<number>();
  const inBounds = (b: Box) => b.x >= 1 && b.y >= 1 && b.x + b.w <= W - 1 && b.y + b.h <= H - 1;
  const nudgeInside = (cx: number, cy: number, b: Box): Pt => [
    cx + Math.max(0, 2 - b.x) - Math.max(0, b.x + b.w - (W - 2)),
    cy + Math.max(0, 2 - b.y) - Math.max(0, b.y + b.h - (H - 2)),
  ];

  // Soft obstacles: small boxes along every road, river, path and railway. A label may cross a line when there
  // is no better spot (its halo keeps it readable), but a clear patch of ground always wins.
  const soft: Box[] = [];
  for (const f of spec.features) {
    if (f.kind !== 'road' && f.kind !== 'river' && f.kind !== 'path' && f.kind !== 'railway') continue;
    const lw = lineWidthPx(f, s) + 2;
    const pts = f.points.map((p) => px([p[0], p[1]]));
    for (const t of sampleAlong(pts, 6, 0)) soft.push({ x: t.x - lw / 2, y: t.y - lw / 2, w: lw, h: lw });
  }

  interface Draft {
    key: string;
    kind: MapLabel['kind'];
    lines: string[];
    style: TextStyle;
    tone: LabelTone;
    halo: LabelHalo;
    haloColor?: string;
    italic?: boolean;
  }
  /** A candidate position: centre of the text block and its rotation. */
  interface Spot {
    p: Pt;
    angle: number;
    /** Preference cost (lower is better). Defaults to the spot's place in the list. Keep it well under 100. */
    cost?: number;
  }
  interface Placed {
    label: MapLabel;
    draft: Draft;
    spots: Spot[];
    avoidLines: boolean;
    pad: number;
  }
  interface Trial {
    at: Pt;
    angle: number;
    box: Box;
    score: number;
  }
  const placed: Placed[] = [];
  const flat = (pts: readonly Pt[]): Spot[] => pts.map((p) => ({ p, angle: 0 }));

  /**
   * Score one candidate. Overlapping a badge, icon, building or another label costs a lot, sitting on a road or
   * river costs a little, and later candidates cost a touch more, so the preferred spot wins whenever it is clear.
   * Candidates that poke out of the frame are pulled inside first, at a price.
   */
  const evaluate = (draft: Draft, spot: Spot, order: number, avoidLines: boolean, pad: number, self: MapLabel | null): Trial => {
    let at = spot.p;
    let box = textBox(draft.lines, draft.style, lineHeight, at[0], at[1], spot.angle, pad);
    let score = spot.cost ?? order;
    if (!inBounds(box)) {
      at = nudgeInside(at[0], at[1], box);
      score += 20 + Math.hypot(at[0] - spot.p[0], at[1] - spot.p[1]);
      box = textBox(draft.lines, draft.style, lineHeight, at[0], at[1], spot.angle, pad);
    }
    for (const o of obstacles) if (boxesOverlap(o, box, 1)) score += 100;
    for (const l of labels) if (l !== self && boxesOverlap(l.box, box, 1)) score += 100;
    if (avoidLines) for (const o of soft) if (boxesOverlap(o, box)) score += 3;
    return { at, angle: spot.angle, box, score };
  };
  const bestOf = (item: Pick<Placed, 'draft' | 'spots' | 'avoidLines' | 'pad'>, self: MapLabel | null): Trial | null => {
    let best: Trial | null = null;
    item.spots.forEach((spot, order) => {
      const trial = evaluate(item.draft, spot, order, item.avoidLines, item.pad, self);
      if (!best || trial.score < best.score) best = trial;
    });
    return best;
  };
  const apply = (label: MapLabel, t: Pick<Trial, 'at' | 'angle' | 'box'>) => {
    label.x = t.at[0];
    label.y = t.at[1];
    label.angle = t.angle;
    label.box = t.box;
  };

  /** Place a label at its best candidate and remember the candidates, so the repair pass can move it later. */
  const place = (draft: Draft, spots: Spot[], options: { avoidLines?: boolean; pad?: number } = {}): MapLabel | null => {
    if (draft.lines.length === 0 || spots.length === 0) return null;
    const item = { draft, spots, avoidLines: options.avoidLines ?? true, pad: options.pad ?? 2 };
    const t = bestOf(item, null);
    if (!t) return null;
    const label: MapLabel = {
      key: draft.key, kind: draft.kind, lines: draft.lines, x: t.at[0], y: t.at[1], angle: t.angle,
      size: draft.style.size, weight: (draft.style.weight ?? 400) as MapLabel['weight'], italic: draft.italic ?? false,
      tone: draft.tone, halo: draft.halo, haloColor: draft.haloColor, lineHeight, box: t.box,
    };
    labels.push(label);
    placed.push({ ...item, label });
    return label;
  };

  /** Does this label still sit on top of a mark or another label? */
  const collides = (label: MapLabel) =>
    obstacles.some((o) => boxesOverlap(o, label.box, 1)) || labels.some((l) => l !== label && boxesOverlap(l.box, label.box, 1));

  /**
   * Repair pass for crowded maps (phones): a label that still collides first looks for a clear candidate of its
   * own; failing that, it takes a candidate blocked only by one or two other labels if those can step aside to a
   * clear candidate of theirs. Greedy placement plus this one level of give and take sorts out nearly every clash.
   */
  const repair = () => {
    for (let round = 0; round < 3; round += 1) {
      let moved = false;
      for (const item of placed) {
        if (!collides(item.label)) continue;
        const own = bestOf(item, item.label);
        if (own && own.score < 100) {
          apply(item.label, own);
          moved = true;
          continue;
        }
        const trials = item.spots
          .map((spot, order) => evaluate(item.draft, spot, order, item.avoidLines, item.pad, item.label))
          .sort((a, b) => a.score - b.score);
        for (const t of trials) {
          if (obstacles.some((o) => boxesOverlap(o, t.box, 1))) continue;
          const blockers = placed.filter((other) => other !== item && boxesOverlap(other.label.box, t.box, 1));
          if (blockers.length === 0 || blockers.length > 2) continue;
          const saved = [item, ...blockers].map((x) => ({ label: x.label, at: [x.label.x, x.label.y] as Pt, angle: x.label.angle, box: x.label.box }));
          apply(item.label, t);
          let ok = true;
          for (const b of blockers) {
            const next = bestOf(b, b.label);
            if (!next || next.score >= 100) {
              ok = false;
              break;
            }
            apply(b.label, next);
          }
          if (ok) {
            moved = true;
            break;
          }
          for (const sv of saved) apply(sv.label, sv);
        }
      }
      if (!moved) break;
    }
  };
  /**
   * Spots round a box: below, above, right, left. With `diagonal`, four more follow: below and above again, but
   * hung off one side of the mark rather than centred on it (for small marks on a crowded phone map).
   */
  const around = (b: Box, lines: readonly string[], style: TextStyle, gap = 4, diagonal = false): Pt[] => {
    const w = maxLineWidth(lines, style);
    const h = lines.length * lineHeight;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const below = b.y + b.h + gap + h / 2;
    const above = b.y - gap - h / 2;
    const spots: Pt[] = [
      [cx, below],
      [cx, above],
      [b.x + b.w + gap + w / 2 + 2, cy],
      [b.x - gap - w / 2 - 2, cy],
    ];
    if (diagonal) {
      const shift = Math.max(0, w / 2 - b.w * 0.3);
      spots.push([cx + shift, below], [cx - shift, below], [cx + shift, above], [cx - shift, above]);
    }
    return spots;
  };

  /* ---- 1. fixed marks: badges, pictograms, the "you are here" dot */
  spec.features.forEach((f, i) => {
    if (f.kind !== 'area' && f.kind !== 'building' && f.kind !== 'point') return;
    if (f.letter && showLetters) {
      const [cx, cy] = px(centreOf(f));
      badges.push({ letter: f.letter, x: cx, y: cy, left: (cx / W) * 100, top: (cy / H) * 100 });
      const badgeBox = { x: cx - badgeSize / 2 - 1, y: cy - badgeSize / 2 - 1, w: badgeSize + 2, h: badgeSize + 2 };
      marks.push(badgeBox);
      badgeMarks.push(badgeBox);
      if (f.kind === 'point') hiddenPoints.add(i);
    } else if (f.kind === 'point') {
      marks.push({ x: f.x * s - iconRadius, y: f.y * s - iconRadius, w: iconRadius * 2, h: iconRadius * 2 });
    }
  });
  const here = spec.features.find((f): f is Extract<MapFeature, { kind: 'you-are-here' }> => f.kind === 'you-are-here');
  if (here) marks.push({ x: here.x * s - 8, y: here.y * s - 8, w: 16, h: 16 });
  obstacles.push(...marks);

  /* ---- 2. buildings: label inside when it fits (growing the building a little if that is all it takes),
   *         otherwise beside the building */
  const strong: TextStyle = { size: fontSize, weight: 600 };
  const buildings = new Map<number, Box>();
  spec.features.forEach((f, i) => {
    if (f.kind === 'building') buildings.set(i, { x: f.x * s, y: f.y * s, w: f.w * s, h: f.h * s });
  });
  const badgeBoxes = obstacles.slice();
  const outside: { f: Extract<MapFeature, { kind: 'building' }>; i: number; box: Box }[] = [];
  const inside = (i: number, lines: string[], box: Box) => {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    labels.push({
      key: `b${i}`, kind: 'building', lines, x: cx, y: cy, angle: 0, size: fontSize, weight: 600,
      italic: false, tone: 'ink', halo: 'none', lineHeight, box: textBox(lines, strong, lineHeight, cx, cy),
    });
  };
  spec.features.forEach((f, i) => {
    if (f.kind !== 'building') return;
    const box = buildings.get(i);
    if (!box) return;
    const badge = Boolean(f.letter && showLetters);
    if (f.label && !badge) {
      const lines = wrapBalanced(f.label, Math.max(20, box.w - 8), strong, { breakLongWords: false });
      const needW = maxLineWidth(lines, strong) + 10;
      const needH = lines.length * lineHeight + 6;
      if (needW <= box.w + 4 && needH <= box.h + 2) {
        inside(i, lines, box);
      } else if (needW <= box.w + 26 && needH <= box.h + 14) {
        const w = Math.max(box.w, needW);
        const h = Math.max(box.h, needH);
        const raw: Box = { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h };
        const grown: Box = { ...raw, x: clamp(raw.x, 2, W - 2 - w), y: clamp(raw.y, 2, H - 2 - h) };
        // Grow only into open ground: never into another building, a badge or across a road or river.
        const onLines = (b: Box) => soft.filter((o) => boxesOverlap(o, b)).length;
        const blocked =
          [...buildings].some(([j, o]) => j !== i && boxesOverlap(o, grown, 3)) ||
          badgeBoxes.some((o) => boxesOverlap(o, grown, 2)) ||
          onLines(grown) > onLines(box);
        if (blocked) outside.push({ f, i, box });
        else {
          buildings.set(i, grown);
          inside(i, lines, grown);
        }
      } else outside.push({ f, i, box });
    } else if (f.label) outside.push({ f, i, box });
  });
  for (const box of buildings.values()) obstacles.push(box);

  /* ---- 3. compass rose: the corner with the least going on. It is set before any name, so names keep clear
   *         of it rather than the other way round. A rose may sit over a road or river (the line runs on
   *         beneath it), but covering a building, a mark or a named piece of ground would push that name out of
   *         its own place, so those weigh far more. */
  let compass: MapLayout['compass'] = null;
  if (spec.compass) {
    const r = clamp(W * 0.034, 13, 17);
    const m = r + 12;
    const corners: Pt[] = [[W - m, m + 8], [m, m + 8], [W - m, H - m], [m, H - m]];
    // One point every 8px of line, so a score counts how much line the rose would cover.
    const linePoints: Pt[] = [];
    for (const f of spec.features) {
      if (f.kind !== 'road' && f.kind !== 'river' && f.kind !== 'path' && f.kind !== 'railway') continue;
      for (const t of sampleAlong(f.points.map((p) => px([p[0], p[1]])), 8, 0)) linePoints.push([t.x, t.y]);
    }
    const areaBoxes = spec.features.flatMap((f) => (f.kind === 'area' ? [{ x: f.x * s, y: f.y * s, w: f.w * s, h: f.h * s, named: Boolean(f.label) }] : []));
    let best: Pt = corners[0] ?? [W - m, m];
    let bestScore = Infinity;
    corners.forEach((c, order) => {
      const box: Box = { x: c[0] - r - 6, y: c[1] - r - 14, w: r * 2 + 12, h: r * 2 + 22 };
      const score =
        obstacles.filter((o) => boxesOverlap(o, box, 2)).length * 10 +
        linePoints.filter((p) => p[0] > box.x - 4 && p[0] < box.x + box.w + 4 && p[1] > box.y - 4 && p[1] < box.y + box.h + 4).length +
        areaBoxes.filter((o) => boxesOverlap(o, box)).reduce((sum, o) => sum + (o.named ? 8 : 2), 0) +
        // On a near tie the usual place wins: top right, then top left.
        order * 1.5;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    });
    compass = { x: best[0], y: best[1], r };
    const rose = { x: best[0] - r - 2, y: best[1] - r - 18, w: r * 2 + 4, h: r * 2 + 20 };
    obstacles.push(rose);
    marks.push(rose);
  }

  /* ---- 4. answers revealed in review: a pill under each badge */
  if (answers && showLetters) {
    for (const b of badges) {
      const text = answers[b.letter];
      if (!text) continue;
      const lines = wrapBalanced(text, 120, strong);
      const h = lines.length * lineHeight;
      const w = maxLineWidth(lines, strong);
      // The box includes the pill's padding (pad 5), so pills keep clear of everything as drawn.
      place({ key: `a${b.letter}`, kind: 'answer', lines, style: strong, tone: 'ink', halo: 'none' }, flat([
        [b.x, b.y + badgeSize / 2 + 8 + h / 2],
        [b.x, b.y - badgeSize / 2 - 8 - h / 2],
        [b.x + badgeSize / 2 + 12 + w / 2, b.y],
        [b.x - badgeSize / 2 - 12 - w / 2, b.y],
      ]), { pad: 5 });
    }
  }

  /* ---- 5. roads, rivers, paths and railways: the name along the longest straight run. These go early because
   *         a line label has few places it can go, while area and point names can move round. */
  spec.features.forEach((f, i) => {
    if ((f.kind !== 'road' && f.kind !== 'river' && f.kind !== 'path' && f.kind !== 'railway') || !f.label) return;
    const pts = f.points.map((p) => px([p[0], p[1]]));
    const style: TextStyle = { size: Math.max(12, fontSize - 0.5), weight: f.kind === 'river' ? 500 : 600, tracking: 0.02 };
    const w = maxLineWidth([f.label], style);
    const segments: { a: Pt; b: Pt; length: number; angle: number }[] = [];
    for (let k = 1; k < pts.length; k += 1) {
      const a = pts[k - 1];
      const b = pts[k];
      if (!a || !b) continue;
      const seg = longestSegment([a, b]);
      if (seg) segments.push({ a, b, length: seg.length, angle: seg.textAngle });
    }
    segments.sort((m, o) => o.length - m.length);
    const longest = segments[0];
    if (!longest) return;
    // Paths and railways are thin: the name sits beside the line, not on top of it. Road and river names sit on
    // the line, and only step beside it (either side) when every spot on it is taken.
    const thin = f.kind === 'path' || f.kind === 'railway';
    const beside = (thin ? 0 : lineWidthPx(f, s) / 2) + style.size * 0.5 + 5;
    const at = (seg: { a: Pt; b: Pt; angle: number }, t: number, lift: number): Pt => {
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * t;
      const y = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
      const rad = (seg.angle * Math.PI) / 180;
      return [x + Math.sin(rad) * lift, y - Math.cos(rad) * lift];
    };
    const roomy = segments.filter((seg) => seg.length >= w + 6);
    // Every roomy run is scanned from its middle out towards its ends in small steps, so a name can slip into the
    // gap between a bridge and a junction. Costs: 1 per 12px away from the middle, a little per shorter run, and
    // more for stepping off the line, so the middle of the longest run wins whenever it is clear. Runs that are
    // only just long enough (and, failing all else, the longest run) are late fallbacks at their middle.
    const spots: Spot[] = [];
    const tight = segments.filter((seg) => seg.length < w + 6 && seg.length >= w * 0.9);
    // The outer pair stands a little further off, clear of a pictogram sitting on the line (a bridge, a gate).
    const far = beside + 8;
    const lifts = thin ? [beside, -beside, far, -far] : [0, beside, -beside, far, -far];
    lifts.forEach((lift, li) => {
      roomy.forEach((seg, si) => {
        const half = (w / 2 + 3) / Math.max(1, seg.length);
        const step = Math.max(6, seg.length / 40) / Math.max(1, seg.length);
        for (let k = 0; 0.5 - k * step >= half; k += 1) {
          for (const t of k === 0 ? [0.5] : [0.5 - k * step, 0.5 + k * step]) {
            spots.push({ p: at(seg, t, lift), angle: seg.angle, cost: li * 10 + si * 2 + Math.min(30, (Math.abs(t - 0.5) * seg.length) / 12) });
          }
        }
      });
      for (const seg of tight) spots.push({ p: at(seg, 0.5, lift), angle: seg.angle, cost: li * 10 + 32 });
    });
    if (spots.length === 0) lifts.forEach((lift, li) => spots.push({ p: at(longest, 0.5, lift), angle: longest.angle, cost: li * 10 }));
    const tone: LabelTone = f.kind === 'river' ? 'water' : f.kind === 'road' ? 'road' : 'muted';
    place({ key: `l${i}`, kind: 'line', lines: [f.label], style, tone, halo: f.kind === 'road' ? 'road' : 'land', italic: f.kind === 'river' }, spots, { avoidLines: false, pad: 1 });
  });

  /* ---- 6. building names that did not fit inside: beside their building, clear of the road names */
  for (const { f, i, box } of outside) {
    const grown = buildings.get(i) ?? box;
    const lines = wrapBalanced(f.label ?? '', Math.max(84, grown.w + 16), strong);
    place({ key: `b${i}`, kind: 'building', lines, style: strong, tone: 'ink', halo: 'land' }, flat(around(grown, lines, strong, 4)));
  }

  /* ---- 7. areas */
  const areaStyle: TextStyle = { size: fontSize, weight: 600 };
  const areaOf = new Map<string, Box>();
  spec.features.forEach((f, i) => {
    if (f.kind !== 'area' || !f.label) return;
    const box: Box = { x: f.x * s, y: f.y * s, w: f.w * s, h: f.h * s };
    areaOf.set(`r${i}`, box);
    const lines = wrapBalanced(f.label, Math.max(64, box.w - 10), areaStyle);
    const h = lines.length * lineHeight;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const badge = Boolean(f.letter && showLetters);
    const spots: Pt[] = badge
      ? [[cx, cy + badgeSize / 2 + 5 + h / 2], [cx, cy - badgeSize / 2 - 5 - h / 2]]
      : [
          [cx, cy], [cx, box.y + box.h * 0.28], [cx, box.y + box.h * 0.72], [box.x + box.w * 0.3, cy], [box.x + box.w * 0.7, cy],
          [cx, box.y + h / 2 + 6], [cx, box.y + box.h - h / 2 - 6],
          // Corners of the ground, for crowded maps.
          [box.x + box.w * 0.3, box.y + box.h * 0.28], [box.x + box.w * 0.7, box.y + box.h * 0.28],
          [box.x + box.w * 0.3, box.y + box.h * 0.72], [box.x + box.w * 0.7, box.y + box.h * 0.72],
          // Last resort on a small phone: just outside the ground, like a building name that does not fit.
          ...around(box, lines, areaStyle, 4),
        ];
    place({ key: `r${i}`, kind: 'area', lines, style: areaStyle, tone: f.fill === 'water' ? 'water' : 'area', halo: 'land', haloColor: areaColor(f.fill), italic: f.fill === 'water' }, flat(spots));
  });

  /* ---- 8. points */
  const pointStyle: TextStyle = { size: fontSize, weight: 500 };
  spec.features.forEach((f, i) => {
    if (f.kind !== 'point' || !f.label) return;
    const r = hiddenPoints.has(i) ? badgeSize / 2 : iconRadius;
    const lines = wrapBalanced(f.label, 96, pointStyle);
    place({ key: `p${i}`, kind: 'point', lines, style: pointStyle, tone: 'ink', halo: 'land' }, flat(around({ x: f.x * s - r, y: f.y * s - r, w: r * 2, h: r * 2 }, lines, pointStyle, 3, true)));
  });
  if (here) {
    const style: TextStyle = { size: fontSize, weight: 700 };
    const lines = ['You are here'];
    place({ key: 'here', kind: 'here', lines, style, tone: 'ink', halo: 'land' }, flat(around({ x: here.x * s - 9, y: here.y * s - 9, w: 18, h: 18 }, lines, style, 3, true)));
  }

  /* ---- 9. free labels */
  spec.features.forEach((f, i) => {
    if (f.kind !== 'label') return;
    const size = f.size === 'lg' ? fontSize + 3.5 : f.size === 'sm' ? Math.max(12, fontSize - 0.5) : fontSize + 1;
    const style: TextStyle = { size, weight: f.size === 'lg' ? 700 : f.size === 'sm' ? 500 : 600 };
    const lines = wrapBalanced(f.text, f.size === 'lg' ? 220 : 130, style);
    const cx = f.x * s;
    const cy = f.y * s;
    const step = lineHeight * 0.9;
    place({ key: `t${i}`, kind: 'free', lines, style, tone: f.size === 'sm' ? 'muted' : 'ink', halo: 'land' }, flat([[cx, cy], [cx, cy + step], [cx, cy - step], [cx, cy + step * 2], [cx, cy - step * 2]]));
  });

  repair();
  // A ground name that had to step outside its ground wears the land halo, not a patch of the ground's colour.
  for (const l of labels) {
    const area = l.kind === 'area' ? areaOf.get(l.key) : undefined;
    if (area && !(l.x >= area.x && l.x <= area.x + area.w && l.y >= area.y && l.y <= area.y + area.h)) l.haloColor = undefined;
  }
  // Letter badges are drawn above the map, so a name still under one after the repair pass could not be read
  // anyway: on a crowded phone map it is left out rather than half hidden. (Building names are never dropped.)
  for (let k = labels.length - 1; k >= 0; k -= 1) {
    const l = labels[k];
    if (l && l.kind !== 'building' && l.kind !== 'answer' && badgeMarks.some((m) => boxesOverlap(m, l.box, -4))) labels.splice(k, 1);
  }

  // Review mode: the revealed answers must read cleanly. If any pill still clashes with a mark, another pill or an
  // important name, lay the map out again without them; the component then lists the answers under the map.
  // Otherwise a minor name (a point, a ground, a path) still sitting on a pill steps out of the way.
  const pills = labels.filter((l) => l.kind === 'answer');
  if (pills.length > 0) {
    const important = labels.filter((l) => l.kind === 'building' || (l.kind === 'line' && l.tone !== 'muted'));
    const clash = pills.some(
      (p) =>
        !inBounds(p.box) ||
        marks.some((m) => boxesOverlap(m, p.box)) ||
        pills.some((q) => q !== p && boxesOverlap(q.box, p.box)) ||
        important.some((l) => boxesOverlap(l.box, p.box)),
    );
    if (clash) return { ...layoutMap(spec, width, { showLetters }), answersInline: false };
    for (let k = labels.length - 1; k >= 0; k -= 1) {
      const l = labels[k];
      const minor = l && (l.kind === 'point' || l.kind === 'free' || l.kind === 'here' || l.kind === 'area' || (l.kind === 'line' && l.tone === 'muted'));
      if (l && minor && pills.some((p) => boxesOverlap(p.box, l.box))) labels.splice(k, 1);
    }
  }

  return { width: W, height: H, scale: s, fontSize, badgeSize, iconRadius, labels, badges, hiddenPoints, buildings, compass, answersInline: pills.length > 0 };
}

/** Names a screen reader should hear for this map. */
export function describeMap(spec: MapSpec, showLetters = true): string {
  const names: string[] = [];
  const letters: string[] = [];
  for (const f of spec.features) {
    if ('label' in f && f.label) names.push(f.label);
    if (f.kind === 'label') names.push(f.text);
    if ('letter' in f && f.letter && showLetters) letters.push(f.letter);
  }
  letters.sort();
  const places = names.length ? ` Labelled: ${names.join(', ')}.` : '';
  const marks = letters.length ? ` Positions to choose from: ${letters.join(', ')}.` : '';
  return `Map.${places}${marks}`;
}
