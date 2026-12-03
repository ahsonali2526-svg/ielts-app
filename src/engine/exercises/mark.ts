/**
 * Marking for the five exercise kinds, plus display helpers (prompt, given and expected text) for feedback banners,
 * summaries and the mistakes log. Pure: no React, no store.
 */
import type { Exercise } from '@/content';
import { matchesAnswer, normalizeAnswer, normalizeForSearch } from '@/content/text';
import type { ExerciseResponse } from './types';

/** The gap marker used in prompts: "I ____ a course". Two or more underscores count. */
export const GAP_RE = /_{2,}/;

/* ------------------------------------------------------------------ contractions */

/** Whole-word contractions whose full form is not "stem + suffix". */
const WHOLE: Record<string, readonly string[]> = {
  "won't": ['will not'],
  "can't": ['can not', 'cannot'],
  cannot: ['can not'],
  "shan't": ['shall not'],
  "let's": ['let us'],
};

/** Suffix contractions, most specific first. "'s" and "'d" are ambiguous, so both readings are tried. */
const SUFFIXES: readonly (readonly [string, readonly string[]])[] = [
  ["n't", [' not']],
  ["'m", [' am']],
  ["'re", [' are']],
  ["'ve", [' have']],
  ["'ll", [' will']],
  ["'s", [' is', ' has']],
  ["'d", [' would', ' had']],
];

/** A bare contraction typed on its own, as in the answer "'m doing". */
const BARE_CONTRACTION = /^'(?:m|s|re|ve|ll|d)$/;

function cleanWord(word: string): string {
  const w = word.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');
  // A leading quote mark is punctuation, unless the "word" is a contraction ("'m").
  return w.startsWith("'") && !BARE_CONTRACTION.test(w) ? w.replace(/^'+/, '') : w;
}

/** Lower-case words with straight apostrophes; punctuation around each word is dropped (inner apostrophes kept). */
export function words(text: string): string[] {
  return normalizeForSearch(text).split(' ').map(cleanWord).filter(Boolean);
}

function alternatives(word: string): string[] {
  const out = [word];
  const whole = WHOLE[word];
  if (whole) return out.concat(whole);
  for (const [suffix, fulls] of SUFFIXES) {
    if (!word.endsWith(suffix)) continue;
    const stem = word.slice(0, -suffix.length);
    for (const full of fulls) out.push(`${stem}${full}`.trim());
    break;
  }
  return out;
}

const MAX_VARIANTS = 64;

/**
 * Every reading of a phrase with its contractions expanded (and the phrase as written), as word lists.
 * "I'm doing" -> [["i'm", "doing"], ["i", "am", "doing"]];  "she's" -> ["she's"], ["she", "is"], ["she", "has"].
 */
export function expansions(text: string): string[][] {
  let out: string[][] = [[]];
  for (const w of words(text)) {
    const next: string[][] = [];
    for (const prefix of out) {
      for (const alt of alternatives(w)) {
        if (next.length >= MAX_VARIANTS) break;
        next.push(prefix.concat(alt.split(' ')));
      }
    }
    out = next;
  }
  return out.filter((v) => v.length > 0);
}

/* ------------------------------------------------------------------ gap */

/**
 * matchesAnswer in its strict-article mode: grammar gaps test articles and quantifiers, so "a bit" is not
 * "the bit" and "global warming" is not "the global warming" (reading answers forgive a missing article).
 */
function sameAnswer(response: string, accepted: string): boolean {
  return matchesAnswer(response, [accepted], { strictArticles: true });
}

const startsWith = (list: readonly string[], head: readonly string[]) =>
  head.length < list.length && head.every((w, i) => normalizeAnswer(w) === normalizeAnswer(list[i] ?? ''));
const endsWith = (list: readonly string[], tail: readonly string[]) =>
  tail.length < list.length && tail.every((w, i) => normalizeAnswer(w) === normalizeAnswer(list[list.length - tail.length + i] ?? ''));

/** The words printed around the gap: up to four before it (nearest last) and three after it. */
export function gapContext(prompt: string): { before: string[]; after: string[] } {
  const at = prompt.search(GAP_RE);
  if (at < 0) return { before: [], after: [] };
  const rest = prompt.slice(at).replace(GAP_RE, '');
  return { before: words(prompt.slice(0, at)).slice(-4), after: words(rest).slice(0, 3) };
}

/**
 * Readings of a typed gap answer worth marking: contractions expanded, and words the learner retyped from the
 * sentence around the gap removed ("I'm doing" for "I ____ a course" -> "am doing").
 */
export function gapCandidates(prompt: string, response: string): string[] {
  const { before, after } = gapContext(prompt);
  const out = new Set<string>();
  for (const variant of expansions(response)) {
    const heads: string[][] = [variant];
    for (let k = 1; k <= before.length; k += 1) {
      const head = before.slice(-k);
      if (startsWith(variant, head)) heads.push(variant.slice(k));
    }
    for (const h of heads) {
      out.add(h.join(' '));
      for (let k = 1; k <= after.length; k += 1) {
        const tail = after.slice(0, k);
        if (endsWith(h, tail)) out.add(h.slice(0, h.length - k).join(' '));
      }
    }
  }
  return [...out].filter(Boolean);
}

/** Is a typed gap response right? Forgiving about case, punctuation, contractions and retyped context words. */
export function markGap(prompt: string, answers: readonly string[], response: string): boolean {
  if (!response.trim()) return false;
  const accepted = answers.flatMap((a) => expansions(a).map((w) => w.join(' ')));
  if (accepted.length === 0) return false;
  return gapCandidates(prompt, response).some((c) => accepted.some((a) => sameAnswer(c, a)));
}

/* ------------------------------------------------------------------ all kinds */

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

function isNumberList(v: unknown): v is readonly number[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'number');
}
function isStringList(v: unknown): v is readonly string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/** True when the right-hand texts of two pairs are the same (so either partner is a correct match). */
function samePartner(pairs: readonly (readonly [string, string])[], a: number, b: number): boolean {
  const x = pairs[a];
  const y = pairs[b];
  return x !== undefined && y !== undefined && normalizeForSearch(x[1]) === normalizeForSearch(y[1]);
}

/**
 * Mark one response. mcq: the option index; gap: forgiving text match; order: the built sentence; spot: the
 * segment index (-1 = no error); match: every pair joined correctly. A missing or mistyped response is wrong.
 */
export function markExercise(exercise: Exercise, response: ExerciseResponse | null | undefined): boolean {
  if (response === null || response === undefined) return false;
  switch (exercise.kind) {
    case 'mcq':
      return typeof response === 'number' && response === exercise.answer;
    case 'gap':
      return typeof response === 'string' && markGap(exercise.prompt, exercise.answers, response);
    case 'order':
      return isStringList(response) && response.length === exercise.tokens.length && collapse(response.join(' ')) === collapse(exercise.tokens.join(' '));
    case 'spot':
      return typeof response === 'number' && response === exercise.errorIndex;
    case 'match':
      return (
        isNumberList(response) &&
        response.length === exercise.pairs.length &&
        response.every((right, left) => right >= 0 && samePartner(exercise.pairs, left, right))
      );
  }
}

/** Has the learner given a full response (so "Check" can be pressed)? */
export function isComplete(exercise: Exercise, response: ExerciseResponse | null | undefined): boolean {
  if (response === null || response === undefined) return false;
  switch (exercise.kind) {
    case 'mcq':
      return typeof response === 'number' && response >= 0 && response < exercise.options.length;
    case 'gap':
      return typeof response === 'string' && response.trim().length > 0;
    case 'order':
      return isStringList(response) && response.length === exercise.tokens.length;
    case 'spot':
      return typeof response === 'number' && response >= -1 && response < exercise.segments.length;
    case 'match':
      return isNumberList(response) && response.length === exercise.pairs.length && response.every((r) => r >= 0 && r < exercise.pairs.length);
  }
}

/** Which left items of a match response are joined to a wrong partner (for the review). */
export function wrongPairs(exercise: Extract<Exercise, { kind: 'match' }>, response: readonly number[]): number[] {
  return exercise.pairs.flatMap((_, left) => {
    const right = response[left] ?? -1;
    return right >= 0 && samePartner(exercise.pairs, left, right) ? [] : [left];
  });
}

/* ------------------------------------------------------------------ display text */

/** The sentence a gap or mcq prompt makes once its blank is filled. */
export function fillGap(prompt: string, fill: string): string {
  return prompt.replace(GAP_RE, fill);
}

/** One line that identifies the exercise in a list of mistakes. */
export function promptText(exercise: Exercise): string {
  switch (exercise.kind) {
    case 'mcq':
    case 'gap':
      return exercise.prompt;
    case 'order':
      return exercise.prompt ?? 'Put the words in order.';
    case 'spot':
      return exercise.segments.join(' ');
    case 'match':
      return exercise.prompt;
  }
}

/** The right answer as display text. */
export function answerText(exercise: Exercise): string {
  switch (exercise.kind) {
    case 'mcq':
      return exercise.options[exercise.answer] ?? '';
    case 'gap':
      return exercise.answers[0] ?? '';
    case 'order':
      return collapse(exercise.tokens.join(' '));
    case 'spot': {
      if (exercise.errorIndex < 0) return 'No error';
      const wrong = exercise.segments[exercise.errorIndex] ?? '';
      return exercise.correction ? `${wrong} → ${exercise.correction}` : wrong;
    }
    case 'match':
      return exercise.pairs.map(([l, r]) => `${l} → ${r}`).join('; ');
  }
}

/** What the learner gave, as display text ('' for no response). */
export function responseText(exercise: Exercise, response: ExerciseResponse | null | undefined): string {
  if (response === null || response === undefined) return '';
  switch (exercise.kind) {
    case 'mcq':
      return typeof response === 'number' ? (exercise.options[response] ?? '') : '';
    case 'gap':
      return typeof response === 'string' ? response.trim() : '';
    case 'order':
      return isStringList(response) ? collapse(response.join(' ')) : '';
    case 'spot':
      if (typeof response !== 'number') return '';
      return response < 0 ? 'No error' : (exercise.segments[response] ?? '');
    case 'match': {
      if (!isNumberList(response)) return '';
      return exercise.pairs
        .map(([l], i) => {
          const r = response[i] ?? -1;
          return `${l} → ${r >= 0 ? (exercise.pairs[r]?.[1] ?? '?') : '?'}`;
        })
        .join('; ');
    }
  }
}
