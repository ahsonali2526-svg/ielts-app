/**
 * Text preparation for speech engines: say what should be HEARD, in pieces short enough to survive Chrome's
 * long-utterance cut-off. Pure functions, no browser APIs.
 */
import { clamp } from './env';

/* ------------------------------------------------------------------ text preparation */

const INVISIBLE_CHARS = /[\u00AD\u200B-\u200D\u2060\uFEFF\uFE0E\uFE0F]/g; // soft hyphen, zero-width, BOM, variation selectors
const ODD_SPACES = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g; // no-break and typographic spaces

/**
 * A spelled-out group: single letters or digits joined by hyphens, where a part may be "double R" or "triple 0"
 * ("Y-A-double R-O-W", as listening scripts write it). Lookbehind is avoided: Safari before 16.4 cannot parse it.
 */
const SPELL_PART = String.raw`(?:(?:[Dd]ouble|[Tt]riple) )?[A-Za-z0-9]`;
const SPELLED_GROUP = new RegExp(String.raw`(^|[^\p{L}\p{N}-])(${SPELL_PART}(?:-${SPELL_PART})+)(?![\p{L}\p{N}-])`, 'gu');
/** "Choose TWO letters, A-E", "paragraphs B-G": two letters here are a range, not a spelling. */
const RANGE_CONTEXT = /\b(?:letters?|paragraphs?|options?|questions?|boxes|headings?|sections?|from|list(?: of \p{L}+)?)\b[\s,:]*$/iu;
/** The text before a group ends inside a spelling ("P-E-N-H-A, double L, O-W"): the group carries it on. */
const SPELLING_BEFORE = /(?:(?:double|triple) [A-Za-z0-9]|[A-Za-z0-9](?:-[A-Za-z0-9])+),\s*$/i;

/** "r" -> "R", "Double l" -> "double L". */
const spellPart = (part: string) => {
  const space = part.lastIndexOf(' ');
  return space < 0 ? part.toUpperCase() : `${part.slice(0, space).toLowerCase()} ${part.slice(space + 1).toUpperCase()}`;
};

function spellGroup(match: string, lead: string, group: string, offset: number, whole: string): string {
  const parts = group.split('-');
  const say = () => lead + parts.map(spellPart).join(', ');
  if (parts.length >= 3 || parts.some((p) => p.includes(' '))) return say();
  const [a = '', b = ''] = parts;
  if (!/^[A-Za-z]$/.test(a) || !/^[A-Za-z]$/.test(b)) return match; // "B-2", "3-4": not a spelling (ranges are below)
  const before = whole.slice(Math.max(0, offset - 40), offset + lead.length);
  if (SPELLING_BEFORE.test(before)) return say();
  const ascending = a.toUpperCase() < b.toUpperCase();
  if (ascending && (a.toUpperCase() === 'A' || RANGE_CONTEXT.test(before))) return `${lead}${a.toUpperCase()} to ${b.toUpperCase()}`;
  return say();
}

/**
 * Prepare content text for a speech engine: what should be HEARD, not what is written.
 *   "H-A-R-T-L-E-Y"  -> "H, A, R, T, L, E, Y"   letters one by one with a small gap
 *   "Well... I mean"  -> "Well, I mean"           a pause, not "dot dot dot"
 *   "10–12 people"    -> "10 to 12 people"
 *   "at 9.30 a.m."    -> "at 9:30 a.m."           British time format, read as a time not a decimal
 * Money ("£12.50") and everyday abbreviations ("Dr", "e.g.") are left alone: engines read them naturally.
 * Markdown marks, brackets, emoji and other characters that engines read aloud by mistake are removed.
 */
export function normaliseForSpeech(input: string): string {
  if (typeof input !== 'string' || input.length === 0) return '';
  let t = input;
  t = t.replace(INVISIBLE_CHARS, '').replace(ODD_SPACES, ' ');
  t = t.replace(/<\/?[a-zA-Z][^>\n]{0,80}>/g, ' '); // stray HTML tags
  t = t.replace(/\[[^\]\n]{0,80}\]/g, ' '); // [stage directions]
  t = t.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″«»]/g, '"');
  t = t.replace(/\p{Extended_Pictographic}/gu, '');

  // Bullets at the start of a line, then line breaks become sentence breaks.
  t = t.replace(/^[ \t]*[-–•*][ \t]+/gm, '');
  t = t.replace(/([^\s.!?:;,])[ \t]*\n+[ \t]*/g, '$1. ');
  t = t.replace(/\s*\n+\s*/g, ' ');

  // Names spelled out ("H-A-R-T-L-E-Y", "Y-A-double R-O-W", "double L, O-W"): letter by letter with small gaps.
  // Two letters on their own are a range in instructions ("letters A-E" is "A to E").
  t = t.replace(SPELLED_GROUP, spellGroup);
  // Ranges: "10:15-11:30", "3-4 people", "Questions 8-9", "2019-20". Not phone numbers or dates (more than two parts).
  t = t.replace(/\b(\d{1,2}[:.]\d{2})\s?-\s?(?=\d{1,2}[:.]\d{2}\b)/g, '$1 to ');
  t = t.replace(/(^|[^\p{L}\p{N}-])(\d{1,4})-(\d{1,4})(?![\p{L}\p{N}-])/gu, (match, lead: string, a: string, b: string) =>
    Number(b) > Number(a) || b.length < a.length ? `${lead}${a} to ${b}` : match,
  );

  // British times: "9.30 am" and "at 9.30" are times, not decimals.
  t = t.replace(/\b(\d{1,2})\.([0-5]\d)(\s?)(a\.?m\.?|p\.?m\.?)(?!\p{L})/giu, '$1:$2$3$4');
  t = t.replace(/\b(at|until|till|by|before|after|around)\s(\d{1,2})\.([0-5][05])(?![\d%])(?!\s?(?:per\s?cent|pounds?|dollars?|euros?|degrees?|kilo|metres?|miles?|kg|km|cm|mm|million|billion|times)\b)/giu, '$1 $2:$3');

  // Dashes and dots that should be pauses.
  t = t.replace(/(\d)\s?–\s?(?=\d)/g, '$1 to ');
  t = t.replace(/\s*[—–]\s*/g, ', ');
  t = t.replace(/\s+--+\s+/g, ', ');
  t = t.replace(/\s*(?:…|\.{3,})\s*,?\s*(?=[\p{L}\p{N}"'(])/gu, ', ');
  t = t.replace(/\s*(?:…|\.{3,})/g, '.');

  // Symbols engines mangle.
  t = t.replace(/\s*&\s*/g, ' and ');
  t = t.replace(/\band\/or\b/gi, 'and or').replace(/(\p{L})\/(\p{L})/gu, '$1 or $2');
  t = t.replace(/#(?=\d)/g, 'number ').replace(/~(?=\d)/g, 'about ');
  t = t.replace(/(\d)\s?°\s?C\b/g, '$1 degrees Celsius').replace(/(\d)\s?°\s?F\b/g, '$1 degrees Fahrenheit').replace(/(\d)\s?°/g, '$1 degrees');
  t = t.replace(/\bkm²/g, 'square kilometres').replace(/\bm²/g, 'square metres').replace(/²/g, ' squared').replace(/³/g, ' cubed');
  t = t.replace(/(\d)\s?×\s?(?=\d)/g, '$1 times ').replace(/×/g, ' by ');
  t = t.replace(/[*_#~^`|\\{}<>•·©®™]/g, ' ');

  // Tidy the joins.
  t = t.replace(/\s+/g, ' ');
  t = t.replace(/\s+([,.;:!?])/g, '$1');
  t = t.replace(/,(?:\s*,)+/g, ',');
  t = t.replace(/^[\s,;:.]+/, '');
  return t.trim();
}

/** Characters a speech engine gets through each second at rate 1 (about 165 words a minute). */
export const CHARS_PER_SECOND = 14.5;

/** Roughly how long an engine takes to say `text` at `rate`, in seconds. Voices differ by about a third. */
export function estimateSeconds(text: string, rate = 1): number {
  const t = typeof text === 'string' ? text.trim() : '';
  if (t.length === 0) return 0;
  const r = clampRate(rate);
  const stops = (t.match(/[.!?]+(?:\s|$)/g) ?? []).length;
  const commas = (t.match(/[,;:](?:\s|$)/g) ?? []).length;
  const seconds = (t.length / CHARS_PER_SECOND + stops * 0.35 + commas * 0.15) / r;
  return Math.round(seconds * 10) / 10;
}

/* ------------------------------------------------------------------ chunking */

export interface Span {
  start: number;
  end: number;
}

/** Abbreviations that end in a full stop without ending the sentence, even before a capital ("Dr. Hartley"). */
const TITLE_ABBREVIATIONS = new Set('mr mrs ms mx dr prof st mt sr jr vs fig vol rd ave dept approx inc ltd co gen col capt sgt rev hon'.split(' '));

function isSentenceEnd(text: string, dotIndex: number, nextIndex: number): boolean {
  const word = /[\p{L}\p{N}.]+$/u.exec(text.slice(Math.max(0, dotIndex - 12), dotIndex))?.[0] ?? '';
  if (TITLE_ABBREVIATIONS.has(word.toLowerCase())) return false;
  if (/^\p{Lu}$/u.test(word)) return false; // initials: "J. K. Rowling"
  if (/\p{Ll}/u.test(text.charAt(nextIndex))) return false; // "approx. five", "at 9 p.m. on Friday"
  return true;
}

function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  let start = 0;
  for (const match of text.matchAll(/([.!?…]+)["'”’)\]]*\s+|\n+/gu)) {
    const end = match.index + match[0].length;
    if (match[1] === '.' && !isSentenceEnd(text, match.index, end)) continue;
    if (end > start) spans.push({ start, end });
    start = end;
  }
  if (start < text.length) spans.push({ start, end: text.length });
  return spans;
}

/** Where to cut a sentence that is too long: after a comma if possible, else at a space. */
function findCut(text: string, from: number, end: number, max: number): number {
  let start = from;
  while (start < end && /\s/.test(text.charAt(start))) start += 1;
  const window = text.slice(start, Math.min(end, start + max));
  const floor = Math.floor(max * 0.35);
  // Never break inside a spelled-out name ("H, A, R, T"): the pause would sound like the end of it.
  const insideSpelling = (at: number) =>
    /(?:^|[\s,])[A-Z0-9],\s+$/.test(window.slice(0, at)) && /^[A-Z0-9](?:[,.!?]|\s|$)/.test(window.slice(at));
  let cut = -1;
  for (const match of window.matchAll(/[,;:—–]["'”’)]*\s+/gu)) {
    const at = match.index + match[0].length;
    if (at >= floor && !insideSpelling(at)) cut = at;
  }
  for (let space = window.lastIndexOf(' '); cut < 0 && space >= floor; space = window.lastIndexOf(' ', space - 1)) {
    if (!insideSpelling(space + 1)) cut = space + 1;
  }
  if (cut < 0) {
    const space = window.lastIndexOf(' ');
    cut = space > 0 ? space + 1 : window.length; // a single enormous word: cut it where the limit falls
  }
  return Math.min(end, start + cut);
}

/** Internal: chunk boundaries as offsets into `text`, so a caller can track exactly how far it has got. */
export function chunkSpans(text: string, maxChars: number): Span[] {
  const max = Math.max(20, Math.floor(maxChars));
  const out: Span[] = [];
  const size = (s: number, e: number) => text.slice(s, e).trim().length;
  const push = (span: Span) => {
    if (size(span.start, span.end) > 0) out.push(span);
  };
  let current: Span | null = null;
  for (const sentence of sentenceSpans(text)) {
    if (current && size(current.start, sentence.end) <= max) {
      current = { start: current.start, end: sentence.end };
      continue;
    }
    if (current) push(current);
    let start = sentence.start;
    while (size(start, sentence.end) > max) {
      const cut = findCut(text, start, sentence.end, max);
      if (cut <= start) break;
      push({ start, end: cut });
      start = cut;
    }
    current = { start, end: sentence.end };
  }
  if (current) push(current);
  return out;
}

/** Longest chunk that is safe to hand to an engine in one utterance. */
export const MAX_CHUNK_CHARS = 180;

/**
 * Split text into pieces an engine can speak without being cut off: whole sentences packed up to `maxChars`,
 * over-long sentences broken at commas (never mid-word).
 */
export function chunkText(text: string, maxChars: number = MAX_CHUNK_CHARS): string[] {
  if (typeof text !== 'string') return [];
  return chunkSpans(text, maxChars).map((span) => text.slice(span.start, span.end).trim());
}

export const clampRate = (rate: number) => (Number.isFinite(rate) ? clamp(rate, 0.5, 2) : 1);
export const clampPitch = (pitch: number) => (Number.isFinite(pitch) ? clamp(pitch, 0, 2) : 1);
export const clampVolume = (volume: number) => (Number.isFinite(volume) ? clamp(volume, 0, 1) : 1);

/** Slower speech takes longer per character, so chunks shrink to stay under Chrome's 15 s cut-off. */
export const maxCharsForRate = (rate: number) => Math.max(90, Math.round(MAX_CHUNK_CHARS * Math.min(1, rate)));
