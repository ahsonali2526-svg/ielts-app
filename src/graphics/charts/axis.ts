/**
 * Category-axis label layout (pure). Decides, for a given slot width, whether labels sit flat on one line,
 * wrap onto several lines, are thinned out (time series) or are set at an angle. Unit tested in axis.test.ts.
 */
import { maxLineWidth, textWidth, wrapText, type TextStyle } from './text';

export interface XLabelLayout {
  kind: 'flat' | 'angled';
  /** Lines of each label (always one line when angled). */
  lines: string[][];
  /** Which labels are drawn. Thinned time axes skip some so the rest stay readable; every point keeps its tick. */
  show: boolean[];
  /** Vertical room the labels need below the axis. */
  height: number;
  /** Angle in degrees (0 when flat). Angled labels end at their tick and rise to the right. */
  angle: number;
  /** How far the first drawn label reaches left of its tick (angled) or half its width (flat). */
  overhangLeft: number;
  /** How far the last drawn label reaches right of its tick. */
  overhangRight: number;
  lineHeight: number;
}

export interface XLabelOptions {
  /** Allow skipping labels when they form a sequence (years, months). Right for line charts, wrong for bars. */
  allowThin?: boolean;
  maxLines?: number;
  gap?: number;
}

const ANGLE = 38;

/** Labels that read as a sequence, where showing every second or third one loses nothing. */
export function isSequence(labels: readonly string[]): boolean {
  if (labels.length < 4) return false;
  return labels.every((l) => /^\d/.test(l.trim()) && l.trim().length <= 9) || labels.every((l) => l.trim().length <= 4);
}

export function layoutXLabels(labels: readonly string[], step: number, style: TextStyle, options: XLabelOptions = {}): XLabelLayout {
  const { allowThin = false, maxLines = 3, gap = 8 } = options;
  const lineHeight = Math.round(style.size * 1.25);
  const widths = labels.map((l) => textWidth(l, style));
  const widest = Math.max(0, ...widths);
  const all = labels.map(() => true);
  const single = labels.map((l) => [l]);
  const first = widths[0] ?? 0;
  const flat = (lines: string[][], show: boolean[]): XLabelLayout => {
    const rows = Math.max(1, ...lines.map((l) => l.length));
    const lastShown = show.lastIndexOf(true);
    return {
      kind: 'flat', lines, show, angle: 0, lineHeight,
      height: rows * lineHeight,
      overhangLeft: maxLineWidth(lines[0] ?? [], style) / 2,
      overhangRight: lastShown === labels.length - 1 ? maxLineWidth(lines[lastShown] ?? [], style) / 2 : 0,
    };
  };

  // 1. Everything fits on one line.
  if (widest + gap <= step || labels.length <= 1) return flat(single, all);

  // 2. A sequence: keep every k-th label.
  if (allowThin && isSequence(labels)) {
    for (let k = 2; k <= 6; k += 1) {
      if (widest + gap <= step * k) return flat(single, labels.map((_, i) => i % k === 0));
    }
  }

  // 3. Wrap onto up to maxLines lines, never breaking inside a word.
  const room = step - gap * 0.5;
  const wrapped = labels.map((l) => wrapText(l, room, style, { breakLongWords: false }));
  if (wrapped.every((l) => l.length <= maxLines && maxLineWidth(l, style) <= room)) return flat(wrapped, all);

  // 4. Set at an angle. Angled labels need their own horizontal spacing, so thin them if slots are very narrow.
  const rad = (ANGLE * Math.PI) / 180;
  const need = (style.size * 1.3) / Math.sin(rad);
  const every = Math.max(1, Math.ceil(need / Math.max(1, step)));
  const show = labels.map((_, i) => i % every === 0);
  return {
    kind: 'angled', lines: single, show, angle: ANGLE, lineHeight,
    height: Math.ceil(widest * Math.sin(rad) + style.size * Math.cos(rad)) + 2,
    overhangLeft: Math.max(first * Math.cos(rad), ...widths.map((w, i) => (show[i] ? w * Math.cos(rad) - i * step : 0))) + style.size * 0.4,
    overhangRight: style.size * 0.6,
  };
}
