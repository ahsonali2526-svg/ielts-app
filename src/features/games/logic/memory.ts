/**
 * Word match: a memory game of term cards and definition cards. Building the board and every flip are pure, so the
 * rules (two cards at a time, a mismatch flips back, a match stays) are unit-tested.
 */
import { shuffle, type Seed } from '@/lib/random';
import { norm, uniqueBy } from './text';

export interface PairSource {
  id: string;
  term: string;
  definition: string;
}

export interface MemoryCard {
  /** Position-independent id, e.g. "sustain:term". */
  id: string;
  pairId: string;
  face: 'term' | 'definition';
  text: string;
}

/** A shuffled board of `pairs` term/definition pairs (fewer when the source is short). Duplicate terms are dropped. */
export function buildBoard(source: readonly PairSource[], pairs: number, seed?: Seed): MemoryCard[] {
  const usable = uniqueBy(
    source.filter((s) => s.term.trim() && s.definition.trim()),
    (s) => norm(s.term),
  );
  const picked = uniqueBy(shuffle(usable, seed), (s) => norm(s.definition)).slice(0, Math.max(0, pairs));
  const cards = picked.flatMap((p): MemoryCard[] => [
    { id: `${p.id}:term`, pairId: p.id, face: 'term', text: p.term },
    { id: `${p.id}:definition`, pairId: p.id, face: 'definition', text: p.definition },
  ]);
  return shuffle(cards, typeof seed === 'function' ? seed : `${String(seed ?? '')}|cards`);
}

export interface MemoryState {
  cards: MemoryCard[];
  /** Indexes of the face-up, unmatched cards (0, 1 or 2). */
  open: number[];
  /** Pair ids already found. */
  matched: string[];
  /** Pairs of cards turned over. */
  moves: number;
  /** Set when the last two open cards did not match (the UI flips them back after a short look). */
  mismatch: boolean;
}

export function startMemory(cards: MemoryCard[]): MemoryState {
  return { cards, open: [], matched: [], moves: 0, mismatch: false };
}

export type FlipOutcome = 'ignored' | 'opened' | 'match' | 'mismatch';

/**
 * Turn card `index` over. Ignored when it is matched, already open, out of range, or two cards are waiting to be
 * hidden. Opening a third card while a mismatch is showing first hides the two, so fast players are never blocked.
 */
export function flip(state: MemoryState, index: number): { state: MemoryState; outcome: FlipOutcome } {
  const card = state.cards[index];
  if (!card || state.matched.includes(card.pairId)) return { state, outcome: 'ignored' };
  let open = state.mismatch ? [] : state.open;
  if (open.includes(index)) return { state, outcome: 'ignored' };
  open = [...open, index];
  if (open.length < 2) return { state: { ...state, open, mismatch: false }, outcome: 'opened' };
  const [a, b] = open;
  const first = a === undefined ? undefined : state.cards[a];
  const second = b === undefined ? undefined : state.cards[b];
  const moves = state.moves + 1;
  if (first && second && first.pairId === second.pairId && first.face !== second.face) {
    return { state: { ...state, open: [], matched: [...state.matched, first.pairId], moves, mismatch: false }, outcome: 'match' };
  }
  return { state: { ...state, open, moves, mismatch: true }, outcome: 'mismatch' };
}

/** Hide a showing mismatch. */
export function settle(state: MemoryState): MemoryState {
  return state.mismatch ? { ...state, open: [], mismatch: false } : state;
}

export function isSolved(state: MemoryState): boolean {
  return state.cards.length > 0 && state.matched.length * 2 === state.cards.length;
}

/** Fewest possible moves is one per pair; this rates how close the player came (0..1). */
export function memoryAccuracy(pairs: number, moves: number): number {
  if (pairs <= 0 || moves <= 0) return 0;
  // A perfect memory needs about 1.6 moves a pair on a fresh board (you must see cards first), so 1.6x counts as 100%.
  return Math.max(0, Math.min(1, (pairs * 1.6) / moves));
}
