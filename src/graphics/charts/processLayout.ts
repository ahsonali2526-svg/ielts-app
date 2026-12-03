/**
 * Layout for process diagrams (pure, tested in processLayout.test.ts).
 *
 * - "snake": numbered cards flow left to right and wrap into rows; every second row runs right to left, so the eye
 *   never has to jump back across the page. One column on phones.
 * - "ring": the steps of a cycle sit round an ellipse with curved arrows between them.
 * - "loop": the fallback for a cycle that cannot fit a ring (narrow screens): a single column plus a return arrow
 *   from the last step back to the first.
 */
import { boxesOverlap, ellipsePoint, linePath, n, pointInBox, type Box, type Pt } from './geometry';
import { clamp } from './scale';
import { wrapText, type TextStyle } from './text';

export interface ProcessStep {
  label: string;
  detail?: string;
  icon?: string;
}

export interface StepCard extends Box {
  index: number;
  labelLines: string[];
  detailLines: string[];
  /** wide = icon on the left with text beside it; tall = icon row on top with text below; centred = ring card. */
  variant: 'wide' | 'tall' | 'centred';
}

export interface Arrow {
  /** Shaft path. */
  d: string;
  /** Tip position and the direction the arrow points (degrees, 0 = right, 90 = down). */
  tip: { x: number; y: number; angle: number };
}

export interface ProcessLayout {
  mode: 'snake' | 'ring' | 'loop';
  width: number;
  height: number;
  columns: number;
  cards: StepCard[];
  arrows: Arrow[];
  /** Centre of the ring, for the "repeats" mark. */
  centre?: { x: number; y: number };
  /** Radii of the ring the cycle runs round (ring mode), for the faint track drawn behind the cards. */
  ring?: { rx: number; ry: number; cy: number };
}

export const LABEL_STYLE: TextStyle = { size: 14, weight: 700 };
export const DETAIL_STYLE: TextStyle = { size: 12.5 };
export const LABEL_LINE = 18;
export const DETAIL_LINE = 17;
export const CARD_PAD = 14;
export const ICON_TILE = 38;
const ARROW_GAP = 36;

function measureCard(step: ProcessStep, index: number, w: number, variant: StepCard['variant']): Omit<StepCard, 'x' | 'y'> {
  const textW = variant === 'wide' ? w - CARD_PAD * 2 - ICON_TILE - 12 : w - CARD_PAD * 2;
  const labelLines = wrapText(step.label, textW, LABEL_STYLE);
  const detailLines = step.detail ? wrapText(step.detail, textW, DETAIL_STYLE) : [];
  const textH = labelLines.length * LABEL_LINE + (detailLines.length ? 4 + detailLines.length * DETAIL_LINE : 0);
  const h = variant === 'wide' ? Math.max(ICON_TILE, textH) + CARD_PAD * 2 : CARD_PAD + ICON_TILE + 10 + textH + CARD_PAD;
  return { index, w, h: Math.ceil(h), labelLines, detailLines, variant };
}

function straightArrow(from: Pt, to: Pt): Arrow {
  const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
  return { d: linePath([from, to]), tip: { x: to[0], y: to[1], angle } };
}

export function columnsFor(width: number, count: number): number {
  const cols = width < 440 ? 1 : width < 680 ? 2 : width < 940 ? 3 : 4;
  return Math.min(cols, count);
}

/** Snake layout for a linear process. */
export function layoutSnake(steps: readonly ProcessStep[], width: number, reserveRight = 0): ProcessLayout {
  const W = Math.max(260, Math.round(width));
  const inner = W - reserveRight;
  const cols = reserveRight > 0 ? 1 : columnsFor(inner, steps.length);
  const gapX = cols > 1 ? ARROW_GAP : 0;
  const gapY = cols > 1 ? ARROW_GAP : 28;
  const cardW = Math.floor((inner - gapX * (cols - 1)) / cols);
  const variant: StepCard['variant'] = cardW >= 280 ? 'wide' : 'tall';
  const sized = steps.map((s, i) => measureCard(s, i, cardW, variant));
  const cards: StepCard[] = [];
  const arrows: Arrow[] = [];
  let y = 1;
  const rows = Math.ceil(sized.length / cols);
  for (let r = 0; r < rows; r += 1) {
    const row = sized.slice(r * cols, r * cols + cols);
    const rowH = Math.max(...row.map((c) => c.h));
    const reverse = r % 2 === 1;
    row.forEach((c, k) => {
      const col = reverse ? cols - 1 - k : k;
      cards.push({ ...c, h: rowH, x: col * (cardW + gapX), y });
    });
    y += rowH + gapY;
  }
  for (let i = 0; i < cards.length - 1; i += 1) {
    const a = cards[i];
    const b = cards[i + 1];
    if (!a || !b) continue;
    if (Math.abs(a.y - b.y) < 1) {
      const midY = a.y + a.h / 2;
      arrows.push(b.x > a.x ? straightArrow([a.x + a.w + 6, midY], [b.x - 7, midY]) : straightArrow([a.x - 6, midY], [b.x + b.w + 7, midY]));
    } else {
      // Row turn (or the single column): straight down from this card to the next.
      const cx = a.x + a.w / 2;
      arrows.push(straightArrow([cx, a.y + a.h + 5], [cx, b.y - 6]));
    }
  }
  return { mode: 'snake', width: W, height: Math.ceil(y - gapY + 1), columns: cols, cards, arrows };
}

/** Single column with a return arrow up the right-hand side: a cycle on a narrow screen. */
export function layoutLoop(steps: readonly ProcessStep[], width: number): ProcessLayout {
  const gutter = 30;
  const base = layoutSnake(steps, width, gutter);
  const first = base.cards[0];
  const last = base.cards[base.cards.length - 1];
  if (!first || !last) return { ...base, mode: 'loop' };
  const x0 = first.x + first.w;
  const railX = base.width - 11;
  const yA = last.y + last.h / 2;
  const yB = first.y + first.h / 2;
  const r = 10;
  const d = `M${n(x0 + 5)} ${n(yA)}H${n(railX - r)}Q${n(railX)} ${n(yA)} ${n(railX)} ${n(yA - r)}V${n(yB + r)}Q${n(railX)} ${n(yB)} ${n(railX - r)} ${n(yB)}H${n(x0 + 8)}`;
  return { ...base, mode: 'loop', arrows: [...base.arrows, { d, tip: { x: x0 + 7, y: yB, angle: 180 } }] };
}

function ringCardWidth(count: number): number {
  return count <= 6 ? 172 : count <= 8 ? 154 : 140;
}

/**
 * Ring layout for a cycle. Returns null when the steps cannot sit round an ellipse at this width without
 * touching each other (the caller then falls back to the loop layout).
 */
export function layoutRing(steps: readonly ProcessStep[], width: number): ProcessLayout | null {
  const W = Math.round(width);
  const count = steps.length;
  const cw = ringCardWidth(count);
  if (W < 520 || count < 3) return null;
  const sized = steps.map((s, i) => measureCard(s, i, cw, 'centred'));
  const maxH = Math.max(...sized.map((c) => c.h));
  const rxMax = (W - cw) / 2 - 2;
  // Generous gaps give the arrows room to curve, so the ring reads as a cycle at a glance.
  const minGap = 56;
  const angles = sized.map((_, i) => (360 / count) * i);

  const place = (rx: number, ry: number): StepCard[] => {
    const cx = W / 2;
    const cy = ry + (sized[0]?.h ?? maxH) / 2 + 2;
    return sized.map((c, i) => {
      const [px, py] = ellipsePoint(cx, cy, rx, ry, angles[i] ?? 0);
      return { ...c, x: px - c.w / 2, y: py - c.h / 2 };
    });
  };
  const clear = (cards: StepCard[]): boolean => {
    for (let i = 0; i < cards.length; i += 1) {
      const a = cards[i];
      const b = cards[(i + 1) % cards.length];
      if (!a || !b || a === b) continue;
      const dx = Math.abs(a.x + a.w / 2 - (b.x + b.w / 2)) - (a.w + b.w) / 2;
      const dy = Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) - (a.h + b.h) / 2;
      if (Math.max(dx, dy) < minGap) return false;
      // No card may touch any other card at all.
      for (let j = i + 2; j < cards.length; j += 1) {
        const c = cards[j];
        if (c && boxesOverlap(a, c, 8)) return false;
      }
    }
    return true;
  };

  let found: { cards: StepCard[]; rx: number; ry: number } | null = null;
  for (let ry = Math.max(90, maxH * 0.9); ry <= 460 && !found; ry += 6) {
    // Prefer a circle; widen into an ellipse only as far as the container allows.
    for (const stretch of [1, 1.2, 1.45, 1.7]) {
      const rx = Math.min(rxMax, ry * stretch);
      if (rx < ry * 0.6) continue;
      const cards = place(rx, ry);
      if (clear(cards)) {
        found = { cards, rx, ry };
        break;
      }
    }
  }
  if (!found) return null;
  const { cards, rx, ry } = found;
  const cx = W / 2;
  const cy = ry + (cards[0]?.h ?? maxH) / 2 + 2;
  const height = Math.ceil(Math.max(...cards.map((c) => c.y + c.h)) + 2);

  // Curved arrows: walk the ellipse from each card to the next and keep the part outside both cards.
  const arrows: Arrow[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = cards[i];
    const b = cards[(i + 1) % count];
    if (!a || !b) continue;
    const from = angles[i] ?? 0;
    const to = from + 360 / count;
    const pts: Pt[] = [];
    for (let t = from; t <= to + 1e-6; t += 0.5) {
      const p = ellipsePoint(cx, cy, rx, ry, t);
      if (!pointInBox(p, a, 7) && !pointInBox(p, b, 9)) pts.push(p);
    }
    if (pts.length < 3) continue;
    const tip = pts[pts.length - 1];
    const before = pts[pts.length - 3];
    if (!tip || !before) continue;
    arrows.push({ d: linePath(pts), tip: { x: tip[0], y: tip[1], angle: (Math.atan2(tip[1] - before[1], tip[0] - before[0]) * 180) / Math.PI } });
  }
  return { mode: 'ring', width: W, height, columns: 0, cards, arrows, centre: { x: cx, y: clamp(cy, 0, height) }, ring: { rx, ry, cy } };
}

export function layoutProcess(steps: readonly ProcessStep[], layout: 'linear' | 'cycle', width: number): ProcessLayout {
  if (layout === 'cycle') return layoutRing(steps, width) ?? layoutLoop(steps, width);
  return layoutSnake(steps, width);
}
