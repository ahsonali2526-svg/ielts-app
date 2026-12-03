/** Helpers shared by the generators: options, text tidying and answer placement. Pure. */
import { shuffle, type Rng, type Seed } from '@/lib/random';

export interface GeneratorOptions {
  /** How many exercises (default 10, or fewer when the content runs out). */
  count?: number;
  /** Same seed, same exercises. Leave out for a fresh mix. */
  seed?: Seed;
}

export const DEFAULT_COUNT = 10;

/** Comparison key: trimmed, lower case. */
export const key = (s: string) => s.trim().toLowerCase();
export const capitalise = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** Ends a clause with a full stop unless it already has final punctuation. */
export const sentence = (s: string) => {
  const t = s.trim();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
};

/** Options with the answer in a random place. Duplicates (ignoring case) are dropped; at most five options. */
export function withAnswer(correct: string, distractors: readonly string[], rng: Rng): { options: string[]; answer: number } {
  const seen = new Set([key(correct)]);
  const rest = distractors.filter((d) => {
    const k = key(d);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const options = shuffle([correct, ...rest.slice(0, 4)], rng);
  return { options, answer: options.indexOf(correct) };
}

/** Take up to `count` items in a seeded random order. */
export function take<T>(list: readonly T[], options: GeneratorOptions, rng: Rng): T[] {
  const count = Math.max(0, Math.floor(options.count ?? DEFAULT_COUNT));
  return shuffle(list, rng).slice(0, count);
}
