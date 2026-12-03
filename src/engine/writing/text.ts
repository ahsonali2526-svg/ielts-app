/**
 * Pure text helpers for the writing engine: paragraph and sentence splitting with offsets, word tokens, lexical
 * variety, and phrase matching that agrees with the content validator (see normalizeForSearch in @/content/text).
 */
import { normalizeForSearch, wordCount } from '@/content/text';

export interface Span {
  start: number;
  end: number;
  text: string;
}

/**
 * Paragraphs with their offsets in `text`. Blank lines separate paragraphs; when a text has no blank lines at all
 * (a learner pressing Enter once between paragraphs) every line break starts a new paragraph.
 */
export function paragraphSpans(text: string): Span[] {
  const splitter = /\n[ \t\r]*\n/.test(text) ? /\n[ \t\r]*\n[\s]*/g : /\n+/g;
  const out: Span[] = [];
  let cursor = 0;
  const push = (from: number, to: number) => {
    const raw = text.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed) out.push({ start: from + lead, end: from + lead + trimmed.length, text: trimmed });
  };
  for (const m of text.matchAll(splitter)) {
    push(cursor, m.index);
    cursor = m.index + m[0].length;
  }
  push(cursor, text.length);
  return out;
}

/** Lines (trimmed, non-empty) with offsets. */
export function lineSpans(text: string): Span[] {
  const out: Span[] = [];
  let cursor = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (trimmed) {
      const lead = line.length - line.trimStart().length;
      out.push({ start: cursor + lead, end: cursor + lead + trimmed.length, text: trimmed });
    }
    cursor += line.length + 1;
  }
  return out;
}

/** Never end a sentence: titles before a name, and "e.g." / "i.e." inside one. */
const NEVER_ENDS = /\b(?:e\.g|i\.e|vs|mr|mrs|ms|dr|prof|cf|approx|incl)\.$/i;
/** End a sentence only when the next word starts with a capital ("... and so on, etc. However, ..."). */
const MAYBE_ENDS = /\b(?:etc|st|no)\.$/i;

/**
 * Sentences of one paragraph. Splits after . ! ? (and runs of them) followed by a space, but not after common
 * abbreviations ("e.g.", "Mr.") or inside numbers ("2.5"). A paragraph without end punctuation is one sentence.
 */
export function splitSentences(paragraph: string): string[] {
  const text = paragraph.replace(/\s+/g, ' ').trim();
  if (!text) return [];
  const out: string[] = [];
  let start = 0;
  const re = /[.!?]+["'’”)]*(?=\s+|$)/g;
  for (const m of text.matchAll(re)) {
    const end = m.index + m[0].length;
    const candidate = text.slice(start, end);
    if (m[0] === '.' && NEVER_ENDS.test(candidate)) continue;
    if (m[0] === '.' && MAYBE_ENDS.test(candidate) && !/^\s*["'“‘(]?\p{Lu}/u.test(text.slice(end))) continue;
    // A quoted question inside a sentence ("the question 'Where are you from?' is hard") does not end it.
    if (/[?!]["'’”]/.test(m[0]) && !/^\s*["'“‘(]?[\p{Lu}\d]/u.test(text.slice(end))) continue;
    const sentence = candidate.trim();
    if (sentence) out.push(sentence);
    start = end;
  }
  const rest = text.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** Lower-case word tokens (letters, with inner apostrophes and hyphens). Numbers are left out. */
export function wordTokens(text: string): string[] {
  const m = text.toLowerCase().match(/\p{L}+(?:['’-]\p{L}+)*/gu);
  return m ? m.map((w) => w.replace(/’/g, "'")) : [];
}

export { wordCount };

/**
 * Moving-average type-token ratio: the share of different words in every window of `window` words, averaged.
 * Unlike a plain type-token ratio it does not fall just because a text is longer. Short texts use the plain ratio.
 */
export function mattr(tokens: readonly string[], window = 50): number {
  if (tokens.length === 0) return 0;
  if (tokens.length <= window) return new Set(tokens).size / tokens.length;
  const counts = new Map<string, number>();
  let distinct = 0;
  const add = (w: string, by: number) => {
    const next = (counts.get(w) ?? 0) + by;
    if (next === 0) {
      counts.delete(w);
      distinct -= 1;
    } else {
      if (next === 1 && by === 1) distinct += 1;
      counts.set(w, next);
    }
  };
  for (let i = 0; i < window; i += 1) add(tokens[i] as string, 1);
  let total = distinct / window;
  let windows = 1;
  for (let i = window; i < tokens.length; i += 1) {
    add(tokens[i - window] as string, -1);
    add(tokens[i] as string, 1);
    total += distinct / window;
    windows += 1;
  }
  return total / windows;
}

/* ------------------------------------------------------------------ phrase matching */

export interface PhraseRange {
  /** Offsets in the original text (end exclusive). */
  start: number;
  end: number;
  /** Index into the `phrases` list. */
  phraseIndex: number;
}

export interface FindPhraseOptions {
  /** Every occurrence instead of the first one per phrase. Default false. */
  all?: boolean;
  /** Drop ranges that overlap an earlier one (the earlier, then the longer, wins). Default true. */
  dropOverlaps?: boolean;
}

/**
 * The text folded exactly like `normalizeForSearch` (straight quotes and dashes, "…" as "...", collapsed
 * whitespace, lower case, trimmed), plus a map from each folded character back to its index in the original.
 */
export function foldWithMap(text: string): { folded: string; map: number[] } {
  let folded = '';
  const map: number[] = [];
  const emit = (s: string, at: number) => {
    for (const ch of s) {
      folded += ch;
      map.push(at);
    }
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] as string;
    if (/\s/.test(ch)) {
      if (folded.length > 0 && !folded.endsWith(' ')) emit(' ', i);
      continue;
    }
    if (/[‘’‛′]/.test(ch)) emit("'", i);
    else if (/[“”‟″]/.test(ch)) emit('"', i);
    else if (/[‐-―−]/.test(ch)) emit('-', i);
    else if (ch === '…') emit('...', i);
    else emit(ch.toLowerCase(), i);
  }
  if (folded.endsWith(' ')) {
    folded = folded.slice(0, -1);
    map.pop();
  }
  return { folded, map };
}

/**
 * Where each phrase occurs in `text`, matched the way the content validator matches quotes: case-insensitive and
 * forgiving about curly quotes, dashes and whitespace. Ranges are sorted by position. Phrases that are not found
 * are simply absent (compare `phraseIndex` values to spot them).
 */
export function findPhraseRanges(text: string, phrases: readonly string[], options: FindPhraseOptions = {}): PhraseRange[] {
  const { all = false, dropOverlaps = true } = options;
  const { folded, map } = foldWithMap(text);
  const found: PhraseRange[] = [];
  phrases.forEach((phrase, phraseIndex) => {
    const needle = normalizeForSearch(phrase);
    if (!needle) return;
    let from = 0;
    for (;;) {
      const at = folded.indexOf(needle, from);
      if (at < 0) break;
      const start = map[at] as number;
      const end = (map[at + needle.length - 1] as number) + 1;
      found.push({ start, end, phraseIndex });
      if (!all) break;
      from = at + needle.length;
    }
  });
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start) || a.phraseIndex - b.phraseIndex);
  if (!dropOverlaps) return found;
  const out: PhraseRange[] = [];
  let reach = -1;
  for (const r of found) {
    if (r.start < reach) continue;
    out.push(r);
    reach = r.end;
  }
  return out;
}

export interface TextSegment {
  text: string;
  start: number;
  end: number;
  /** The range this segment belongs to, if any. */
  range: PhraseRange | null;
}

/** Cut `text` (or the slice `from`..`to`) into plain and highlighted segments, for rendering. */
export function segmentText(text: string, ranges: readonly PhraseRange[], from = 0, to = text.length): TextSegment[] {
  const out: TextSegment[] = [];
  let cursor = from;
  for (const r of ranges) {
    const start = Math.max(r.start, from);
    const end = Math.min(r.end, to);
    if (end <= start || start < cursor) continue;
    if (start > cursor) out.push({ text: text.slice(cursor, start), start: cursor, end: start, range: null });
    out.push({ text: text.slice(start, end), start, end, range: r });
    cursor = end;
  }
  if (cursor < to) out.push({ text: text.slice(cursor, to), start: cursor, end: to, range: null });
  return out;
}

/**
 * Blank out quoted speech or titles ("Well done!", ‘clever’, 'You kept going'), keeping offsets, so detectors judge
 * the writer's own words. A quote opens after a space, bracket or line start (never inside a word, so "children's"
 * is safe) and closes before a space, punctuation or the end.
 */
export function stripQuotations(text: string): string {
  const blank = (m: string, lead: string) => lead + ' '.repeat(m.length - lead.length);
  return text
    .replace(/(^|[\s(—–-])“[^“”\n]{1,200}”(?=$|[\s.,;:!?)—–-])/g, blank)
    .replace(/(^|[\s(—–-])‘[^‘’\n]{1,200}’(?=$|[\s.,;:!?)—–-])/g, blank)
    .replace(/(^|[\s(—–-])"[^"\n]{1,200}"(?=$|[\s.,;:!?)—–-])/g, blank)
    .replace(/(^|[\s(—–-])'[^'\n]{1,200}?'(?=$|[\s.,;:!?)—–-])/g, blank);
}

/** "The first eight words of a long sentence…" */
export function preview(sentence: string, words = 8): string {
  const parts = sentence.split(/\s+/);
  return parts.length <= words ? sentence : `${parts.slice(0, words).join(' ')}…`;
}

/** Count matches of a global regular expression and return the distinct matched strings (as written). */
export function collect(text: string, pattern: RegExp, limit = 6): { count: number; examples: string[] } {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  let count = 0;
  const seen = new Map<string, string>();
  for (const m of text.matchAll(re)) {
    count += 1;
    const key = m[0].toLowerCase();
    if (!seen.has(key) && seen.size < limit) seen.set(key, m[0]);
  }
  return { count, examples: [...seen.values()] };
}

/** Escape a literal for use inside a RegExp. */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
