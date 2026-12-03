/**
 * Round builders for the quick-fire games: synonym sprint, spelling bee, cloud catcher, word scramble and error hunt.
 * Each takes plain content items and a seed and returns ready-to-play rounds. Pure and unit-tested.
 */
import type { MistakeItem, SpellingItem, VocabItem } from '@/content';
import { rngFrom, shuffle, type Seed } from '@/lib/random';
import { hideWord, isPlainWord, norm, uniqueBy } from './text';

/* ------------------------------------------------------------------ synonym sprint */

export interface SynonymRound {
  id: string;
  word: string;
  options: string[];
  answer: number;
  /** All accepted synonyms, for the feedback line. */
  synonyms: string[];
}

/**
 * Four-option synonym questions. The right option is one listed synonym; distractors are synonyms or terms of other
 * items that are never listed as synonyms of this word (either way round), so exactly one option is right.
 */
export function synonymRounds(items: readonly VocabItem[], count: number, seed?: Seed): SynonymRound[] {
  const rng = rngFrom(seed);
  const withSyn = uniqueBy(items.filter((i) => (i.synonyms?.length ?? 0) > 0 && i.term.split(' ').length <= 3), (i) => norm(i.term));
  if (withSyn.length < 4) return [];
  const rounds: SynonymRound[] = [];
  for (const item of shuffle(withSyn, rng)) {
    if (rounds.length >= count) break;
    const syns = (item.synonyms ?? []).filter((s) => norm(s) !== norm(item.term));
    const right = shuffle(syns, rng)[0];
    if (!right) continue;
    const banned = new Set([norm(item.term), ...syns.map(norm)]);
    const pool = shuffle(withSyn.filter((o) => o !== item), rng);
    const distractors: string[] = [];
    for (const other of pool) {
      if (distractors.length >= 3) break;
      // Another item that lists this word (or the right answer) as its synonym is too close in meaning.
      const otherSyns = (other.synonyms ?? []).map(norm);
      if (otherSyns.includes(norm(item.term)) || otherSyns.includes(norm(right))) continue;
      const candidate = shuffle([...(other.synonyms ?? []), other.term], rng).find((c) => !banned.has(norm(c)) && c.split(' ').length <= 3);
      if (!candidate) continue;
      banned.add(norm(candidate));
      distractors.push(candidate);
    }
    if (distractors.length < 3) continue;
    const options = shuffle([right, ...distractors], rng);
    rounds.push({ id: item.id, word: item.term, options, answer: options.indexOf(right), synonyms: syns });
  }
  return rounds;
}

/* ------------------------------------------------------------------ spelling bee */

export interface SpellingRound {
  id: string;
  word: string;
  definition: string;
  /** The example with the word blanked, read as a clue when speech is unavailable. */
  clue: string;
  example: string;
  tip?: string;
  misspellings: string[];
}

export function spellingRounds(items: readonly SpellingItem[], count: number, seed?: Seed): SpellingRound[] {
  return shuffle(uniqueBy(items, (i) => norm(i.word)), seed)
    .slice(0, Math.max(0, count))
    .map((i) => ({
      id: i.id,
      word: i.word,
      definition: i.definition,
      clue: hideWord(i.example, i.word),
      example: i.example,
      tip: i.tip,
      misspellings: i.misspellings,
    }));
}

/** Spelling is checked strictly on letters, forgivingly on case, edge spaces and curly apostrophes. */
export function checkSpelling(typed: string, word: string): boolean {
  const clean = (s: string) => s.trim().toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
  return clean(typed) !== '' && clean(typed) === clean(word);
}

/** Letter-by-letter comparison for the feedback ("separate" vs "seperate"): which typed letters were right. */
export function letterMarks(typed: string, word: string): { char: string; ok: boolean }[] {
  const t = typed.trim().toLowerCase();
  const w = word.toLowerCase();
  return [...w].map((char, i) => ({ char, ok: t[i] === char }));
}

/* ------------------------------------------------------------------ cloud catcher (letter guessing) */

export interface GuessWord {
  id: string;
  word: string;
  clue: string;
  pos: string;
}

/** Single plain words of 4 to 10 letters, with the definition (word hidden) as the clue. */
export function guessWords(items: readonly VocabItem[], count: number, seed?: Seed): GuessWord[] {
  const usable = uniqueBy(items.filter((i) => isPlainWord(i.term, 4, 10)), (i) => norm(i.term));
  return shuffle(usable, seed)
    .slice(0, Math.max(0, count))
    .map((i) => ({ id: i.id, word: i.term.toLowerCase(), clue: hideWord(i.definition, i.term), pos: i.pos }));
}

export interface GuessState {
  word: string;
  guessed: string[];
  misses: number;
  maxMisses: number;
  status: 'playing' | 'won' | 'lost';
}

export function startGuess(word: string, maxMisses = 6): GuessState {
  return { word: word.toLowerCase(), guessed: [], misses: 0, maxMisses, status: 'playing' };
}

export type GuessOutcome = 'ignored' | 'hit' | 'miss';

/** Guess one letter. Repeats, non-letters and guesses after the end are ignored. */
export function guessLetter(state: GuessState, letter: string): { state: GuessState; outcome: GuessOutcome; found: number } {
  const l = letter.toLowerCase();
  if (state.status !== 'playing' || !/^[a-z]$/.test(l) || state.guessed.includes(l)) return { state, outcome: 'ignored', found: 0 };
  const guessed = [...state.guessed, l];
  const found = [...state.word].filter((c) => c === l).length;
  const misses = found ? state.misses : state.misses + 1;
  const won = [...state.word].every((c) => !/[a-z]/.test(c) || guessed.includes(c));
  const status = won ? 'won' : misses >= state.maxMisses ? 'lost' : 'playing';
  return { state: { ...state, guessed, misses, status }, outcome: found ? 'hit' : 'miss', found };
}

/** The word as shown: guessed letters revealed, others null. */
export function maskWord(state: GuessState): (string | null)[] {
  return [...state.word].map((c) => (state.guessed.includes(c) || state.status === 'lost' ? c : null));
}

/* ------------------------------------------------------------------ word scramble */

export interface ScrambleRound {
  id: string;
  word: string;
  letters: string[];
  clue: string;
}

/** The letters of `word` in a seeded order that is never the word itself (when that is possible). */
export function scramble(word: string, seed?: Seed): string[] {
  const letters = [...word.toLowerCase()];
  if (new Set(letters).size < 2) return letters;
  const rng = rngFrom(seed);
  for (let i = 0; i < 12; i += 1) {
    const out = shuffle(letters, rng);
    if (out.join('') !== letters.join('')) return out;
  }
  // Fallback: rotate by one, which always differs for two or more distinct letters.
  return [...letters.slice(1), ...letters.slice(0, 1)];
}

export function scrambleRounds(items: readonly VocabItem[], count: number, seed?: Seed): ScrambleRound[] {
  const rng = rngFrom(seed);
  const usable = uniqueBy(items.filter((i) => isPlainWord(i.term, 5, 10)), (i) => norm(i.term));
  return shuffle(usable, rng)
    .slice(0, Math.max(0, count))
    .map((i) => ({ id: i.id, word: i.term.toLowerCase(), letters: scramble(i.term, rng), clue: hideWord(i.definition, i.term) }));
}

/* ------------------------------------------------------------------ error hunt */

export interface ErrorRound {
  id: string;
  options: [string, string];
  /** Index of the correct sentence. */
  answer: 0 | 1;
  why: string;
  category: string;
}

export function errorRounds(items: readonly MistakeItem[], count: number, seed?: Seed): ErrorRound[] {
  const rng = rngFrom(seed);
  return shuffle(
    items.filter((i) => norm(i.wrong) !== norm(i.right)),
    rng,
  )
    .slice(0, Math.max(0, count))
    .map((i) => {
      const rightFirst = rng() < 0.5;
      return {
        id: i.id,
        options: rightFirst ? [i.right, i.wrong] : [i.wrong, i.right],
        answer: rightFirst ? 0 : 1,
        why: i.why,
        category: i.category,
      };
    });
}
