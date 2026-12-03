/**
 * Find an evidence quote in passage text, ignoring case, whitespace, quote marks and dash styles, and map the hit
 * back to positions in the original string (so the passage can mark exactly those characters).
 */

const QUOTES = /['"‘’‛′“”‟″`«»]/;
const DASHES = /[‐-―−]/;
const SPACE = /\s/;

interface Folded {
  text: string;
  /** Original index of every folded character. */
  map: number[];
}

function fold(s: string): Folded {
  let text = '';
  const map: number[] = [];
  let lastWasSpace = true;
  for (let i = 0; i < s.length; i += 1) {
    let c = s.charAt(i);
    if (QUOTES.test(c)) continue;
    if (c === '…') {
      text += '...';
      map.push(i, i, i);
      lastWasSpace = false;
      continue;
    }
    if (DASHES.test(c)) c = '-';
    if (SPACE.test(c)) {
      if (lastWasSpace) continue;
      c = ' ';
      lastWasSpace = true;
    } else {
      lastWasSpace = false;
    }
    for (const lower of c.toLowerCase()) {
      text += lower;
      map.push(i);
    }
  }
  while (text.endsWith(' ')) {
    text = text.slice(0, -1);
    map.pop();
  }
  return { text, map };
}

function search(hay: Folded, needle: string): [number, number] | null {
  if (needle.length < 3) return null;
  const at = hay.text.indexOf(needle);
  if (at < 0) return null;
  const start = hay.map[at];
  const last = hay.map[at + needle.length - 1];
  if (start === undefined || last === undefined) return null;
  return [start, last + 1];
}

/** Ways to read a quote, most faithful first: as written, without edge punctuation, its longest "..." fragment, its opening. */
function candidates(quote: string): string[] {
  const base = fold(quote).text.trim();
  const bare = base.replace(/^[\s.,;:!?-]+|[\s.,;:!?-]+$/g, '');
  const pieces = bare.split(/\.\.\.|\s-\s/).map((p) => p.trim().replace(/[\s.,;:!?-]+$/g, '')).filter((p) => p.length >= 12);
  const longest = pieces.sort((a, b) => b.length - a.length)[0];
  const opening = bare.length > 48 ? bare.slice(0, 48).replace(/\s\S*$/, '') : '';
  return [...new Set([base, bare, longest ?? '', opening].filter((c) => c.length >= 3))];
}

/** [start, end) of the quote in `text`, or null. */
export function findQuote(text: string, quote: string): [number, number] | null {
  const hay = fold(text);
  for (const c of candidates(quote)) {
    const hit = search(hay, c);
    if (hit) return hit;
  }
  return null;
}

/** Which of several texts holds the quote, and where. Tries the faithful readings across all texts before looser ones. */
export function locateQuote(texts: readonly string[], quote: string): { index: number; start: number; end: number } | null {
  const folded = texts.map(fold);
  for (const c of candidates(quote)) {
    for (let index = 0; index < folded.length; index += 1) {
      const hay = folded[index];
      const hit = hay ? search(hay, c) : null;
      if (hit) return { index, start: hit[0], end: hit[1] };
    }
  }
  return null;
}
