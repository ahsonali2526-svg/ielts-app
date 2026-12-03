/**
 * Text measuring without the DOM.
 *
 * SVG has no automatic line wrapping, and charts must decide whether a label fits BEFORE drawing it. Measuring in
 * the browser is flaky (web fonts may not have loaded on first paint; jsdom cannot measure at all), so the advance
 * widths of the app's UI font (Inter Variable, ASCII 32..126) are baked in here, in hundredths of an em. They were
 * read from the real font in Chromium. Kerning is ignored, which makes the estimate very slightly generous.
 */

/* prettier-ignore */
const INTER_400 = [28,28,46,63,64,98,64,30,36,36,50,61,28,41,28,36,63,40,61,61,64,59,62,56,61,62,28,30,66,59,66,51,96,69,65,73,72,60,59,74,74,26,57,67,56,90,75,76,63,76,64,64,52,74,69,98,68,67,62,36,36,36,47,45,32,56,59,52,59,53,39,59,59,24,24,54,24,87,59,55,59,59,39,52,34,59,56,81,54,56,55,42,33,42,61];
/* prettier-ignore */
const INTER_700 = [23,33,55,64,65,101,67,33,37,37,55,63,33,42,33,38,67,43,63,64,67,62,65,58,65,65,33,34,67,61,67,56,101,74,66,74,72,60,58,75,74,28,58,71,56,93,76,77,64,77,65,65,60,73,74,103,73,73,66,37,38,37,48,47,36,57,61,54,61,55,41,61,62,27,27,57,27,91,62,57,61,61,42,56,38,62,60,85,57,60,57,46,37,46,63];

const EXTRA: Record<string, number> = { '£': 63, '€': 68, '°': 46, '–': 50, '—': 80, '…': 96, '·': 27, '×': 65, '’': 29, '‘': 29, '“': 51, '”': 51, '−': 62, ' ': 28 };
const TABULAR_DIGIT = 65;
const FALLBACK = 62;

export type FontWeight = 400 | 500 | 600 | 700 | 800;

export interface TextStyle {
  size: number;
  weight?: FontWeight;
  /** Digits set with tabular figures (axis ticks, table cells). */
  tabular?: boolean;
  /** Extra tracking in em (e.g. 0.04 for small caps style labels). */
  tracking?: number;
}

/** Estimated rendered width of a single line of text, in pixels. */
export function textWidth(text: string, style: TextStyle): number {
  const { size, weight = 400, tabular = false, tracking = 0 } = style;
  const table = weight >= 600 ? INTER_700 : INTER_400;
  // Medium (500) sits between the two measured weights.
  const bump = weight === 500 ? 1.012 : 1;
  let units = 0;
  let count = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    count += 1;
    if (tabular && code >= 48 && code <= 57) units += TABULAR_DIGIT;
    else if (code >= 32 && code <= 126) units += table[code - 32] ?? FALLBACK;
    else units += EXTRA[ch] ?? FALLBACK;
  }
  return (units * bump * size) / 100 + count * tracking * size;
}

/** Break an over-long word so no piece is wider than maxWidth (URLs, long compound names). */
function breakWord(word: string, maxWidth: number, style: TextStyle): string[] {
  const out: string[] = [];
  let piece = '';
  for (const ch of word) {
    if (piece && textWidth(piece + ch, style) > maxWidth) {
      out.push(piece);
      piece = ch;
    } else {
      piece += ch;
    }
  }
  if (piece) out.push(piece);
  return out;
}

export interface WrapOptions {
  /** Hard cap on lines; the last line gets an ellipsis if text is left over. */
  maxLines?: number;
  /** Split words wider than maxWidth (default true). When false a long word stays whole and may overflow. */
  breakLongWords?: boolean;
}

/** Greedy word wrap. Also breaks after hyphens and slashes, where English compounds naturally split. */
export function wrapText(text: string, maxWidth: number, style: TextStyle, options: WrapOptions = {}): string[] {
  const { maxLines = Infinity, breakLongWords = true } = options;
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  const push = (word: string) => {
    const trial = current ? `${current} ${word}` : word;
    if (textWidth(trial, style) <= maxWidth || !current) current = trial;
    else {
      lines.push(current);
      current = word;
    }
  };
  for (const word of words) {
    if (textWidth(word, style) <= maxWidth) {
      push(word);
      continue;
    }
    // Too wide for a line of its own: try natural break points first, then hard-break.
    const parts = word.split(/(?<=[-/])/).filter(Boolean);
    for (const part of parts) {
      if (textWidth(part, style) <= maxWidth || !breakLongWords) {
        const glued = current && /[-/]$/.test(current) ? `${current}${part}` : null;
        if (glued && textWidth(glued, style) <= maxWidth) current = glued;
        else push(part);
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        const pieces = breakWord(part, maxWidth, style);
        pieces.forEach((piece, i) => {
          if (i < pieces.length - 1) lines.push(piece);
          else current = piece;
        });
      }
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    const rest = lines.slice(maxLines - 1).join(' ');
    kept[maxLines - 1] = truncateText(rest, maxWidth, style);
    return kept;
  }
  return lines;
}

/** Shorten text with an ellipsis so it fits maxWidth. */
export function truncateText(text: string, maxWidth: number, style: TextStyle): string {
  if (textWidth(text, style) <= maxWidth) return text;
  const ell = '…';
  let out = text;
  while (out.length > 1 && textWidth(out.trimEnd() + ell, style) > maxWidth) out = out.slice(0, -1);
  return out.trimEnd() + ell;
}

/** Width of the widest line. */
export function maxLineWidth(lines: readonly string[], style: TextStyle): number {
  let max = 0;
  for (const line of lines) max = Math.max(max, textWidth(line, style));
  return max;
}

/**
 * Wrap into as few lines as possible while keeping them balanced: finds the narrowest width that still gives the
 * same number of lines as wrapping at maxWidth, so a two-line label reads "Sports / centre", not "Sports centre / x".
 */
export function wrapBalanced(text: string, maxWidth: number, style: TextStyle, options: WrapOptions = {}): string[] {
  const base = wrapText(text, maxWidth, style, options);
  if (base.length < 2) return base;
  let lo = maxLineWidth(text.trim().split(/\s+/), style);
  let hi = maxWidth;
  let best = base;
  for (let i = 0; i < 8 && hi - lo > 2; i += 1) {
    const mid = (lo + hi) / 2;
    const trial = wrapText(text, mid, style, options);
    if (trial.length <= base.length && maxLineWidth(trial, style) <= mid) {
      best = trial;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}
