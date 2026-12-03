/**
 * Pronunciation lab logic: merge every pronunciation pack in the bank, build seeded game rounds, mark answers and
 * turn the shadowing mark-up (CAPITALS for stressed words, " / " for pauses) into renderable chunks. Pure.
 */
import type { PronunciationPack } from '@/content';
import { shuffle, type Seed } from '@/lib/random';

type Defined<T> = NonNullable<T>;
export type MinimalPairSet = Defined<PronunciationPack['minimalPairs']>[number];
export type TongueTwister = Defined<PronunciationPack['tongueTwisters']>[number];
export type StressWord = Defined<PronunciationPack['wordStress']>[number];
export type ShadowLine = Defined<PronunciationPack['shadowing']>[number];

export interface PronunciationBank {
  minimalPairs: MinimalPairSet[];
  tongueTwisters: TongueTwister[];
  wordStress: StressWord[];
  shadowing: ShadowLine[];
}

export const EMPTY_BANK: PronunciationBank = { minimalPairs: [], tongueTwisters: [], wordStress: [], shadowing: [] };

function uniqueById<T extends { id: string }>(lists: readonly (readonly T[] | undefined)[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const list of lists) for (const item of list ?? []) if (!seen.has(item.id)) { seen.add(item.id); out.push(item); }
  return out;
}

/** All packs as one bank (first pack wins on duplicate ids; stress items with an out-of-range index are dropped). */
export function mergePacks(packs: readonly PronunciationPack[]): PronunciationBank {
  return {
    minimalPairs: uniqueById(packs.map((p) => p.minimalPairs)).filter((s) => s.pairs.length > 0),
    tongueTwisters: uniqueById(packs.map((p) => p.tongueTwisters)),
    wordStress: uniqueById(packs.map((p) => p.wordStress)).filter((w) => w.stress >= 0 && w.stress < w.syllables.length),
    shadowing: uniqueById(packs.map((p) => p.shadowing)),
  };
}

/* ------------------------------------------------------------------ minimal pairs */

export interface PairRound {
  /** The two words on the buttons, in pair order (first sound, second sound). */
  words: readonly [string, string];
  /** Which one is spoken: 0 or 1. */
  answer: 0 | 1;
}

/**
 * `count` listening rounds from one set: each pair is used before any repeats, the spoken side is balanced (never
 * more than one apart between the two sounds), and the order is fixed by `seed`.
 */
export function pairRounds(set: Pick<MinimalPairSet, 'pairs'>, count: number, seed: Seed): PairRound[] {
  if (set.pairs.length === 0 || count <= 0) return [];
  const rounds: PairRound[] = [];
  let cycle = 0;
  while (rounds.length < count) {
    for (const pair of shuffle(set.pairs, `${String(seed)}:${cycle}`)) {
      if (rounds.length >= count) break;
      rounds.push({ words: [pair[0], pair[1]], answer: 0 });
    }
    cycle += 1;
  }
  // Half the rounds speak the first sound, half the second, in a seeded order.
  const sides = shuffle(rounds.map((_, i) => (i % 2 === 0 ? 0 : 1) as 0 | 1), `${String(seed)}:sides`);
  return rounds.map((r, i) => ({ ...r, answer: sides[i] ?? 0 }));
}

/* ------------------------------------------------------------------ word stress */

/** A round of words: optionally only the noun / verb pairs (entries with `pos`). */
export function stressRounds(words: readonly StressWord[], count: number, seed: Seed, onlyPos = false): StressWord[] {
  const pool = onlyPos ? words.filter((w) => w.pos) : words;
  return shuffle(pool, seed).slice(0, Math.max(0, count));
}

export function isStressCorrect(word: Pick<StressWord, 'stress'>, choice: number): boolean {
  return word.stress === choice;
}

/** "in-TERES-ting": the stressed beat in capitals, beats joined by hyphens. */
export function stressedForm(word: Pick<StressWord, 'syllables' | 'stress'>): string {
  return word.syllables.map((s, i) => (i === word.stress ? s.toUpperCase() : s.toLowerCase())).join('-');
}

/** Big / small beat pattern, e.g. [true, false, false] for "IN-teres-ting". */
export function stressPattern(word: Pick<StressWord, 'syllables' | 'stress'>): boolean[] {
  return word.syllables.map((_, i) => i === word.stress);
}

/** How many entries share the same spelling (record / record): those need the part-of-speech label. */
export function sharedSpellings(words: readonly Pick<StressWord, 'word'>[]): Set<string> {
  const counts = new Map<string, number>();
  for (const w of words) counts.set(w.word.toLowerCase(), (counts.get(w.word.toLowerCase()) ?? 0) + 1);
  return new Set([...counts].filter(([, n]) => n > 1).map(([k]) => k));
}

/* ------------------------------------------------------------------ shadowing mark-up */

export interface MarkedWord {
  /** The word as it is normally written (from the plain sentence when the two line up). */
  text: string;
  stressed: boolean;
}

/** Chunks between pauses, each a list of words. */
export type MarkedChunks = MarkedWord[][];

const letters = (w: string) => w.replace(/[^A-Za-z]/g, '');
const isCaps = (w: string) => {
  const l = letters(w);
  return l.length >= 2 && l === l.toUpperCase();
};

/**
 * Parse "I USUALLY get UP at about SEVEN, / have a QUICK BREAKFAST" into chunks of words with a stressed flag. When
 * the plain sentence has the same words, its spelling is shown (so "USUALLY" reads "usually") and words that are
 * capitals in plain text too ("I", "TV") are not counted as stressed.
 */
export function parseMarked(marked: string, plain?: string): MarkedChunks {
  const chunks = marked.split(/\s*(?:\/|\|)\s*/).map((c) => c.trim()).filter(Boolean);
  const markedWords = chunks.flatMap((c) => c.split(/\s+/));
  const plainWords = plain ? plain.trim().split(/\s+/) : [];
  const aligned = plainWords.length === markedWords.length && plainWords.every((p, i) => letters(p).toLowerCase() === letters(markedWords[i] ?? '').toLowerCase());
  let k = 0;
  return chunks.map((chunk) =>
    chunk.split(/\s+/).map((word) => {
      const shown = aligned ? (plainWords[k] ?? word) : word;
      const stressed = isCaps(word) && !(aligned && isCaps(shown));
      k += 1;
      return { text: aligned ? shown : stressed ? word.toLowerCase() : word, stressed };
    }),
  );
}

/** Chunk text for speaking one chunk on its own. */
export function chunkText(chunk: readonly MarkedWord[]): string {
  return chunk.map((w) => w.text).join(' ');
}

export function countStressed(chunks: MarkedChunks): number {
  return chunks.reduce((n, c) => n + c.filter((w) => w.stressed).length, 0);
}

/* ------------------------------------------------------------------ scores */

export function scorePct(correct: number, total: number): number {
  return total > 0 ? Math.round((correct / total) * 100) : 0;
}

/** A short, kind verdict for a game score. */
export function scoreVerdict(correct: number, total: number): string {
  const pct = total > 0 ? correct / total : 0;
  if (pct === 1) return 'Perfect ear!';
  if (pct >= 0.8) return 'Excellent work';
  if (pct >= 0.6) return 'Good progress';
  if (pct >= 0.4) return 'Getting there';
  return 'Keep practising';
}
