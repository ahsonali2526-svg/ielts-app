/**
 * Flashcard sessions (Learn and Review), as a pure reducer. The card on screen is `queue[0]`. A card rated
 * "again" comes back a few cards later (at most MAX_RETURNS times, so one stubborn word never traps the learner);
 * the SRS store schedules every rating as it happens, this only decides what to show next in the session.
 */
import type { VocabItem } from '@/content';
import { hashString } from '@/lib/random';
import type { CardState, Rating } from '@/lib/srs';

/** What the front of the card shows: the term (recall its meaning) or the meaning (recall the term). */
export type PromptSide = 'term' | 'meaning';

export type PromptMode = 'mixed' | PromptSide;

export interface StudyCard {
  /** SRS key `${deckId}/${itemId}`. */
  key: string;
  deckId: string;
  deckTitle: string;
  item: VocabItem;
  prompt: PromptSide;
}

export interface FlashState {
  queue: StudyCard[];
  flipped: boolean;
  /** Unique keys in the order they were first shown. */
  order: string[];
  /** First rating of each card in this session (what "known" is based on). */
  first: Record<string, Rating>;
  /** Latest rating of each card. */
  last: Record<string, Rating>;
  /** How many times each card has been sent back. */
  returns: Record<string, number>;
  /** Unique cards the session started with. */
  total: number;
  /** Every rating, repeats included. */
  ratings: number;
  done: boolean;
}

export type FlashAction = { type: 'flip' } | { type: 'rate'; rating: Rating };

/** A card rated "again" returns after this many other cards (or at the end when fewer are left). */
export const AGAIN_GAP = 3;
/** A card returns at most this many times in one session. */
export const MAX_RETURNS = 3;

export function createFlashSession(cards: readonly StudyCard[]): FlashState {
  // Duplicate keys would double-grade a word; keep the first.
  const seen = new Set<string>();
  const queue = cards.filter((c) => {
    if (seen.has(c.key)) return false;
    seen.add(c.key);
    return true;
  });
  return { queue, flipped: false, order: [], first: {}, last: {}, returns: {}, total: queue.length, ratings: 0, done: queue.length === 0 };
}

export function flashReducer(state: FlashState, action: FlashAction): FlashState {
  const current = state.queue[0];
  if (!current || state.done) return state;
  if (action.type === 'flip') {
    const order = state.order.includes(current.key) ? state.order : [...state.order, current.key];
    return { ...state, flipped: !state.flipped, order };
  }
  // A rating needs the answer side first (the buttons only appear then; this guards the 1-4 keys).
  if (!state.flipped) return state;
  const { key } = current;
  const rest = state.queue.slice(1);
  const returns = state.returns[key] ?? 0;
  const sendBack = action.rating === 'again' && returns < MAX_RETURNS;
  if (sendBack) rest.splice(Math.min(AGAIN_GAP, rest.length), 0, current);
  return {
    ...state,
    queue: rest,
    flipped: false,
    order: state.order.includes(key) ? state.order : [...state.order, key],
    first: key in state.first ? state.first : { ...state.first, [key]: action.rating },
    last: { ...state.last, [key]: action.rating },
    returns: sendBack ? { ...state.returns, [key]: returns + 1 } : state.returns,
    ratings: state.ratings + 1,
    done: rest.length === 0,
  };
}

/** Unique cards finished (no longer waiting in the queue). */
export function cardsFinished(state: FlashState): number {
  return state.total - new Set(state.queue.map((c) => c.key)).size;
}

export interface FlashSummary {
  /** Unique cards rated at least once. */
  seen: number;
  /** Rated Hard, Good or Easy the first time. */
  known: number;
  /** Rated Again the first time. */
  missed: number;
  /** How many times each rating was pressed. */
  counts: Record<Rating, number>;
}

export function flashSummary(state: FlashState): FlashSummary {
  const rated = state.order.filter((k) => k in state.first);
  const missed = rated.filter((k) => state.first[k] === 'again').length;
  const counts: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 };
  for (const k of rated) counts[state.last[k] as Rating] += 1;
  return { seen: rated.length, known: rated.length - missed, missed, counts };
}

/* ------------------------------------------------------------------ building sessions */

/** New words for a Learn session: never seen, in deck order, at most `limit`. */
export function pickNewWords(items: readonly VocabItem[], cards: Record<string, CardState>, deckId: string, limit: number): VocabItem[] {
  const n = Math.max(0, Math.floor(limit));
  return items.filter((item) => !(`${deckId}/${item.id}` in cards)).slice(0, n);
}

/**
 * Which side to show first. Words still in their learning steps always show the term (recognise it first); known
 * words alternate by a stable hash, so a review mixes "what does it mean?" with "which word means this?".
 */
export function promptFor(key: string, card: CardState | undefined, mode: PromptMode, seed: string): PromptSide {
  if (mode !== 'mixed') return mode;
  if (!card || card.stage === 'learning') return 'term';
  return hashString(`${key}|${seed}`) % 2 === 0 ? 'meaning' : 'term';
}

export interface DeckContent {
  title: string;
  items: readonly VocabItem[];
}

/**
 * Review cards for the given keys (already sorted most overdue first). Keys whose deck or word no longer exists are
 * skipped, so a content update never breaks a review.
 */
export function buildReviewCards(
  keys: readonly string[],
  decks: ReadonlyMap<string, DeckContent>,
  cards: Record<string, CardState>,
  mode: PromptMode,
  seed: string,
): StudyCard[] {
  const out: StudyCard[] = [];
  for (const key of keys) {
    const slash = key.indexOf('/');
    if (slash <= 0) continue;
    const deckId = key.slice(0, slash);
    const deck = decks.get(deckId);
    const item = deck?.items.find((i) => i.id === key.slice(slash + 1));
    if (!deck || !item) continue;
    out.push({ key, deckId, deckTitle: deck.title, item, prompt: promptFor(key, cards[key], mode, seed) });
  }
  return out;
}

/** Learn cards: always term first (a first meeting with the word). */
export function buildLearnCards(items: readonly VocabItem[], deckId: string, deckTitle: string): StudyCard[] {
  return items.map((item) => ({ key: `${deckId}/${item.id}`, deckId, deckTitle, item, prompt: 'term' as const }));
}
