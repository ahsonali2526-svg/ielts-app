/**
 * The deck screen's word list: search, band filter, "saved only" and sort. Pure.
 */
import type { VocabItem } from '@/content';
import { cardStrength, isDue, type CardState } from '@/lib/srs';
import { normaliseQuery } from './search';

export type WordSort = 'deck' | 'az' | 'band' | 'practice';

export const WORD_SORTS: readonly { value: WordSort; label: string }[] = [
  { value: 'deck', label: 'Deck order' },
  { value: 'az', label: 'A to Z' },
  { value: 'band', label: 'Band, easiest first' },
  { value: 'practice', label: 'Needs practice first' },
];

export type BandFilter = 'all' | 'saved' | '5' | '6' | '7' | '8';

export interface WordListOptions {
  query?: string;
  filter?: BandFilter;
  sort?: WordSort;
  /** Card states keyed `${deckId}/${itemId}`. */
  cards?: Record<string, CardState>;
  deckId?: string;
  /** Item ids the learner saved. */
  saved?: ReadonlySet<string>;
  now?: number;
}

/** Lower is "needs practice sooner": due first, then learning, new, familiar, strong and mastered last. */
export function practiceRank(card: CardState | undefined, now: number): number {
  if (!card) return 2;
  if (isDue(card, now)) return 0;
  const strength = cardStrength(card);
  return strength === 1 ? 1 : strength + 1;
}

function matches(item: VocabItem, q: string): boolean {
  if (!q) return true;
  if (normaliseQuery(item.term).includes(q)) return true;
  if (normaliseQuery(item.definition).includes(q)) return true;
  return [...(item.synonyms ?? []), ...(item.collocations ?? [])].some((s) => normaliseQuery(s).includes(q));
}

export function filterWords(items: readonly VocabItem[], options: WordListOptions = {}): VocabItem[] {
  const { query = '', filter = 'all', sort = 'deck', cards = {}, deckId = '', saved, now = Date.now() } = options;
  const q = normaliseQuery(query);
  const list = items.filter((item) => {
    if (filter === 'saved') {
      if (!saved?.has(item.id)) return false;
    } else if (filter !== 'all' && String(item.band) !== filter) {
      return false;
    }
    return matches(item, q);
  });
  const order = new Map(items.map((item, i) => [item.id, i]));
  const index = (item: VocabItem) => order.get(item.id) ?? 0;
  switch (sort) {
    case 'az':
      return list.sort((a, b) => a.term.localeCompare(b.term, 'en-GB', { sensitivity: 'base' }));
    case 'band':
      return list.sort((a, b) => a.band - b.band || index(a) - index(b));
    case 'practice': {
      const rank = (item: VocabItem) => practiceRank(cards[`${deckId}/${item.id}`], now);
      const due = (item: VocabItem) => cards[`${deckId}/${item.id}`]?.due ?? 0;
      return list.sort((a, b) => rank(a) - rank(b) || due(a) - due(b) || index(a) - index(b));
    }
    default:
      return list;
  }
}

/** Words per band, for the filter chips ("Band 6 · 31"). */
export function bandCounts(items: readonly VocabItem[]): Record<'5' | '6' | '7' | '8', number> {
  const counts = { '5': 0, '6': 0, '7': 0, '8': 0 };
  for (const item of items) counts[String(item.band) as keyof typeof counts] += 1;
  return counts;
}
