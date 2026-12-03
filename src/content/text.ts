/** Small pure text helpers shared by the content validator, the marking engine and the writing/speaking analysers. */

/** Number of words in a piece of prose (hyphenated words and contractions count as one). */
export function wordCount(s: string): number {
  const m = s.trim().match(/[\p{L}\p{N}£$€%]+(?:[’'.,:\-/][\p{L}\p{N}%]+)*/gu);
  return m ? m.length : 0;
}

/** Straighten quotes and dashes, collapse whitespace, lowercase: for "does this quote appear in the text?" checks. */
export function normalizeForSearch(s: string): string {
  return s
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”‟″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Canonical form of a typed answer for marking: case-insensitive, punctuation-light, whitespace-collapsed.
 * "The  Car-Park." -> "the car park";  "£1,250" -> "1250";  "9.30 am" -> "9.30 am";  "p.m." -> "pm"
 */
export function normalizeAnswer(s: string): string {
  return normalizeForSearch(s)
    .replace(/(\d),(?=\d{3}\b)/g, '$1') // 1,250 -> 1250
    .replace(/\b([ap])\.m\.?/g, '$1m') // a.m. -> am
    .replace(/(\d)\s*(am|pm)\b/g, '$1 $2') // 6.30pm -> 6.30 pm (before the colon rule, so 6:30pm works too)
    .replace(/(\d):(?=\d\d\b)/g, '$1.') // 6:30 -> 6.30
    .replace(/[£$€]/g, '')
    .replace(/["'`]/g, '')
    .replace(/[-/]/g, ' ')
    .replace(/[.,;:!?]+(?=\s|$)/g, '') // trailing punctuation of each token
    .replace(/\s+/g, ' ')
    .replace(/(\d)\s+(?=\d)/g, '$1') // "07700 900 146" -> "07700900146"
    .replace(DATE_MONTH_FIRST, '$2 $1') // "march 21st" -> "21st march"
    .replace(DATE_DAY_FIRST, '$1 $2') // "21st of march" / "21st march" -> "21 march"
    .trim();
}

const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const DATE_MONTH_FIRST = new RegExp(`\\b(${MONTHS}) (\\d{1,2}(?:st|nd|rd|th)?)\\b`, 'g');
const DATE_DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTHS})\\b`, 'g');
const AM_PM = / (?:am|pm)$/;

const ARTICLES = /^(?:the|a|an)\s+/;

/**
 * True when a typed response matches any accepted answer.
 * Forgiving about case, punctuation, hyphens, currency symbols and a leading article.
 */
export function matchesAnswer(response: string, accepted: readonly string[], opts: { strictArticles?: boolean } = {}): boolean {
  const r = normalizeAnswer(response);
  if (!r) return false;
  // Grammar gaps test articles and quantifiers ("a little" vs "little"), so they must not forgive a missing article.
  const rBare = opts.strictArticles ? r : r.replace(ARTICLES, '');
  for (const a of accepted) {
    const n = normalizeAnswer(a);
    if (!n) continue;
    if (r === n || rBare === (opts.strictArticles ? n : n.replace(ARTICLES, ''))) return true;
    // A time with or without "am"/"pm" when only one side gives it: "10.45" vs "10.45 am".
    if (AM_PM.test(r) !== AM_PM.test(n) && /\d/.test(n) && r.replace(AM_PM, '') === n.replace(AM_PM, '')) return true;
  }
  return false;
}

/** Parse an IELTS word-limit rubric such as "NO MORE THAN TWO WORDS AND/OR A NUMBER" or "ONE WORD ONLY". */
export function parseWordLimit(rubric: string | undefined): { maxWords: number; numberAllowed: boolean } | null {
  if (!rubric) return null;
  const u = rubric.toUpperCase();
  const table: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 };
  let maxWords = 0;
  for (const [k, v] of Object.entries(table)) if (new RegExp(`\\b${k}\\s+WORDS?\\b`).test(u)) maxWords = Math.max(maxWords, v);
  const numberAllowed = /\bNUMBERS?\b/.test(u);
  if (!maxWords && !numberAllowed) return null;
  return { maxWords, numberAllowed };
}

const NUMERIC_TOKEN = /^[£$€]?\d[\d.,:/]*(?:%|st|nd|rd|th|am|pm|km|kg|cm|mm|m|g|s)?$/i;

/** Does a typed answer respect the word limit? Numbers count separately when the rubric allows "A NUMBER". */
export function fitsWordLimit(answer: string, limit: { maxWords: number; numberAllowed: boolean }): boolean {
  const tokens = answer.trim().split(/\s+/).filter(Boolean);
  let words = 0;
  let numbers = 0;
  let previousWasNumber = false;
  for (const t of tokens) {
    // Codes that mix letters and digits (postcodes "BS7 4QP", references "TK58214") count as numbers.
    const isNumber = NUMERIC_TOKEN.test(t) || (/\d/.test(t) && /^[A-Za-z0-9]+$/.test(t));
    // A spaced number such as a phone number ("07700 900146") is still one number.
    if (isNumber && !previousWasNumber) numbers += 1;
    else if (!isNumber) words += 1;
    previousWasNumber = isNumber;
  }
  if (limit.numberAllowed) return words <= limit.maxWords && numbers <= 1;
  return words + numbers <= limit.maxWords;
}

/** Split prose into paragraphs on blank lines. */
export function paragraphs(s: string): string[] {
  return s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/** Split prose into sentences (good enough for analysis; not for linguistics). */
export function sentences(s: string): string[] {
  const m = s.replace(/\s+/g, ' ').match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g);
  return m ? m.map((x) => x.trim()).filter(Boolean) : [];
}
