/**
 * Where the learner stands, per deck and overall, worked out from the SRS cards alone (card key
 * `${deckId}/${itemId}`), so list screens never need to load a deck file to draw a progress bar.
 */
import { cardStrength, formatInterval, isDue, STRENGTH_LABELS, type CardState } from '@/lib/srs';

export interface DeckProgress {
  /** Words the deck has (from the manifest). */
  total: number;
  /** Words seen at least once. */
  seen: number;
  /** Still in the short learning steps (or relearning after a lapse). */
  learning: number;
  /** Graduated: on day-long intervals (review + mastered). */
  learned: number;
  mastered: number;
  /** Ready for review now. */
  due: number;
  /** Never seen (total minus seen, never negative). */
  fresh: number;
  /** When a word of this deck was last rated (0 = never). */
  lastAt: number;
}

export type DeckRow = Omit<DeckProgress, 'total' | 'fresh'>;

const EMPTY: DeckRow = { seen: 0, learning: 0, learned: 0, mastered: 0, due: 0, lastAt: 0 };

/** The deck id of a card key, or '' when the key has no deck part. */
export function deckOf(key: string): string {
  const i = key.indexOf('/');
  return i > 0 ? key.slice(0, i) : '';
}

/** The item id of a card key. */
export function itemOf(key: string): string {
  const i = key.indexOf('/');
  return i >= 0 ? key.slice(i + 1) : key;
}

/** One pass over every card: counts per deck id. */
export function progressByDeck(cards: Record<string, CardState>, now: number): Map<string, DeckRow> {
  const map = new Map<string, DeckRow>();
  for (const [key, card] of Object.entries(cards)) {
    const deck = deckOf(key);
    if (!deck) continue;
    let row = map.get(deck);
    if (!row) {
      row = { ...EMPTY };
      map.set(deck, row);
    }
    row.seen += 1;
    if (card.stage === 'learning') row.learning += 1;
    else row.learned += 1;
    if (card.stage === 'mastered') row.mastered += 1;
    if (isDue(card, now)) row.due += 1;
    if (card.lastAt > row.lastAt) row.lastAt = card.lastAt;
  }
  return map;
}

/** Progress of one deck. `total` comes from the manifest; counts are capped by it (a word may have left the deck). */
export function deckProgress(byDeck: Map<string, DeckRow>, deckId: string, total: number): DeckProgress {
  const row = byDeck.get(deckId) ?? EMPTY;
  const cap = (n: number) => Math.min(Math.max(0, total), n);
  const seen = cap(row.seen);
  return {
    total,
    seen,
    learning: cap(row.learning),
    learned: cap(row.learned),
    mastered: cap(row.mastered),
    due: cap(row.due),
    fresh: Math.max(0, total - seen),
    lastAt: row.lastAt,
  };
}

/** 0..1, safe for an empty deck. */
export function learnedShare(p: Pick<DeckProgress, 'learned' | 'total'>): number {
  return p.total > 0 ? Math.min(1, p.learned / p.total) : 0;
}

export interface WordStage {
  /** 0 new, 1 learning, 2 familiar, 3 strong, 4 mastered (from `cardStrength`). */
  strength: 0 | 1 | 2 | 3 | 4;
  label: (typeof STRENGTH_LABELS)[number];
  due: boolean;
  /** "Due now", "Next in 3 d", or "" for a new word. */
  when: string;
}

/** How one word is doing, for a word row or a card. */
export function wordStage(card: CardState | undefined, now: number): WordStage {
  const strength = cardStrength(card);
  const label = STRENGTH_LABELS[strength];
  if (!card) return { strength, label, due: false, when: '' };
  const due = isDue(card, now);
  return { strength, label, due, when: due ? 'Due now' : `Next in ${formatInterval(card.due - now)}` };
}

/**
 * The deck to suggest for new words: the most recently studied deck that still has unseen words, else the first
 * untouched deck in `order` (the hub passes them in display order). Null when every word has been seen.
 */
export function suggestDeck<T extends { id: string; count: number }>(order: readonly T[], byDeck: Map<string, DeckRow>): T | null {
  let best: T | null = null;
  let bestAt = 0;
  for (const deck of order) {
    const row = byDeck.get(deck.id);
    if (!row || row.seen === 0 || row.seen >= deck.count) continue;
    if (row.lastAt > bestAt) {
      best = deck;
      bestAt = row.lastAt;
    }
  }
  if (best) return best;
  return order.find((d) => d.count > 0 && (byDeck.get(d.id)?.seen ?? 0) < d.count) ?? null;
}
