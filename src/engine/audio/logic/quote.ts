/**
 * Finding an evidence quote inside a transcript turn, tolerant of the small differences between a question's
 * `evidence` and the script (case, curly quotes, dashes, spacing, and on a second pass punctuation and ellipses).
 */

export interface QuoteSpan {
  start: number;
  /** Exclusive. */
  end: number;
}

export interface QuoteLocation extends QuoteSpan {
  /** Index of the turn in the script. */
  turn: number;
}

interface Folded {
  text: string;
  /** For every character of `text`, its index in the original string. */
  map: number[];
}

const QUOTE_LIKE: Record<string, string> = { '‘': "'", '’': "'", 'ʼ': "'", '“': '"', '”': '"', '–': '-', '—': '-' };

/**
 * Lowercase, straighten quotes and dashes, collapse whitespace; with `loose`, also treat punctuation as a space.
 * Keeps a map back to the original indices so a match can be highlighted in the untouched text.
 */
function fold(source: string, loose: boolean): Folded {
  let text = '';
  const map: number[] = [];
  let space = true; // no leading space
  for (let i = 0; i < source.length; i += 1) {
    const raw = source.charAt(i);
    const ch = QUOTE_LIKE[raw] ?? raw;
    const blank = /\s/.test(ch) || (loose && !/[\p{L}\p{N}']/u.test(ch));
    if (blank) {
      if (!space) {
        text += ' ';
        map.push(i);
        space = true;
      }
      continue;
    }
    for (const lower of ch.toLowerCase()) {
      text += lower;
      map.push(i);
    }
    space = false;
  }
  if (text.endsWith(' ')) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

function searchFolded(hay: Folded, needle: string): QuoteSpan | null {
  if (!needle) return null;
  const at = hay.text.indexOf(needle);
  if (at < 0) return null;
  const start = hay.map[at];
  const last = hay.map[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  return { start, end: last + 1 };
}

/** Where `quote` appears in `text`, or null. Exact (normalised) match first, then ignoring punctuation. */
export function findQuote(text: string, quote: string | null | undefined): QuoteSpan | null {
  if (!quote || !text) return null;
  const strict = searchFolded(fold(text, false), fold(quote, false).text);
  if (strict) return strict;
  const needle = fold(quote, true).text;
  if (needle.length < 3) return null;
  return searchFolded(fold(text, true), needle);
}

/** The first turn containing `quote` (strict pass over every turn before the loose pass). */
export function locateQuote(turns: readonly { text: string }[], quote: string | null | undefined): QuoteLocation | null {
  if (!quote) return null;
  const strictNeedle = fold(quote, false).text;
  if (!strictNeedle) return null;
  for (let turn = 0; turn < turns.length; turn += 1) {
    const span = searchFolded(fold(turns[turn]?.text ?? '', false), strictNeedle);
    if (span) return { turn, ...span };
  }
  const looseNeedle = fold(quote, true).text;
  if (looseNeedle.length < 3) return null;
  for (let turn = 0; turn < turns.length; turn += 1) {
    const span = searchFolded(fold(turns[turn]?.text ?? '', true), looseNeedle);
    if (span) return { turn, ...span };
  }
  return null;
}
