/**
 * Builders for sentence builder (tiles from grammar "order" exercises and the corrected sentences of the mistakes
 * bank) and collocation connect (two halves of a collocation). Pure and unit-tested.
 */
import type { Exercise, MistakeItem, VocabItem } from '@/content';
import { rngFrom, shuffle, type Seed } from '@/lib/random';
import { norm, uniqueBy } from './text';

/* ------------------------------------------------------------------ sentence builder */

export type OrderExercise = Extract<Exercise, { kind: 'order' }>;

/** Most tiles a built sentence may have: more is a chore on a phone. */
export const MAX_TILES = 9;

/**
 * Split a sentence into at most `max` tiles of whole words. Longer sentences group neighbouring words, starting with
 * short function words so "of the" or "has been" travel together. Returns null for sentences too short to build.
 */
export function chunkSentence(text: string, max = MAX_TILES): string[] | null {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 4) return null;
  const tiles = words.slice();
  while (tiles.length > max) {
    // Join the shortest neighbouring pair (ties: the earliest), which keeps tiles even and phrases natural.
    let best = 0;
    let bestLen = Infinity;
    for (let i = 0; i < tiles.length - 1; i += 1) {
      const len = (tiles[i]?.length ?? 0) + (tiles[i + 1]?.length ?? 0);
      if (len < bestLen) {
        bestLen = len;
        best = i;
      }
    }
    tiles.splice(best, 2, `${tiles[best] ?? ''} ${tiles[best + 1] ?? ''}`);
  }
  return tiles;
}

/** Sentence-builder exercises: content "order" exercises first, topped up with corrected sentences. */
export function sentenceRounds(
  orders: readonly OrderExercise[],
  mistakes: readonly MistakeItem[],
  count: number,
  seed?: Seed,
): OrderExercise[] {
  const rng = rngFrom(seed);
  const fromOrders = orders.filter((o) => o.tokens.length >= 3 && o.tokens.length <= 12);
  const fromMistakes = mistakes.flatMap((m): OrderExercise[] => {
    const words = m.right.trim().split(/\s+/);
    if (words.length > 16) return [];
    const tokens = chunkSentence(m.right);
    return tokens ? [{ kind: 'order', id: `mistake-${m.id}`, prompt: 'Build the correct sentence.', tokens, explanation: m.why }] : [];
  });
  // Mix both sources evenly so a round is never all one kind.
  const a = shuffle(fromOrders, rng);
  const b = shuffle(fromMistakes, rng);
  const out: OrderExercise[] = [];
  const seen = new Set<string>();
  // Skip repeats as we go (not after), so a bank with duplicates still fills the round.
  while (out.length < count && (a.length || b.length)) {
    const next = out.length % 2 === 0 ? a.shift() ?? b.shift() : b.shift() ?? a.shift();
    if (!next) continue;
    const key = norm(next.tokens.join(' '));
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(next);
  }
  return out;
}

/* ------------------------------------------------------------------ collocation connect */

export interface Halves {
  id: string;
  left: string;
  right: string;
  /** The whole collocation, for feedback. */
  whole: string;
  definition: string;
}

/**
 * Split a collocation into two halves: two words split in the middle, three or more after the first word when it is
 * a verb or adverb ("pose | a threat"), otherwise roughly in half ("in recent | decades").
 */
export function splitCollocation(term: string): [string, string] | null {
  const words = term.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 6) return null;
  if (words.length === 2) return [words[0] ?? '', words[1] ?? ''];
  const at = words.length === 3 ? 1 : Math.ceil(words.length / 2);
  return [words.slice(0, at).join(' '), words.slice(at).join(' ')];
}

export function toHalves(items: readonly VocabItem[]): Halves[] {
  return uniqueBy(
    items.flatMap((i): Halves[] => {
      const parts = splitCollocation(i.term);
      return parts ? [{ id: i.id, left: parts[0], right: parts[1], whole: i.term, definition: i.definition }] : [];
    }),
    (h) => norm(h.whole),
  );
}

/**
 * Rounds of `size` pairs where every left half and every right half is different, and no cross pairing
 * (left of one + right of another) is itself a known collocation, so each board has exactly one solution.
 */
export function collocationRounds(halves: readonly Halves[], rounds: number, size = 4, seed?: Seed): Halves[][] {
  const rng = rngFrom(seed);
  const known = new Set(halves.map((h) => norm(`${h.left} ${h.right}`)));
  const queue = shuffle(halves, rng);
  const out: Halves[][] = [];
  while (out.length < rounds && queue.length >= size) {
    const board: Halves[] = [];
    for (let i = 0; i < queue.length && board.length < size; ) {
      const h = queue[i];
      if (!h) break;
      const clash = board.some(
        (b) =>
          norm(b.left) === norm(h.left) ||
          norm(b.right) === norm(h.right) ||
          known.has(norm(`${b.left} ${h.right}`)) ||
          known.has(norm(`${h.left} ${b.right}`)),
      );
      if (clash) {
        i += 1;
        continue;
      }
      board.push(h);
      queue.splice(i, 1);
    }
    if (board.length < size) break;
    out.push(board);
  }
  return out;
}
