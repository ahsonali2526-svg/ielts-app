/**
 * Word search across every deck. Pure: ranks term matches above synonym, collocation and definition matches, so
 * typing "sustain" lists "sustainable" before a word whose definition mentions it.
 */
import type { VocabItem } from '@/content';

export interface SearchDeck {
  id: string;
  title: string;
  items: readonly VocabItem[];
}

export type HitField = 'term' | 'related' | 'definition';

export interface WordHit {
  deckId: string;
  deckTitle: string;
  item: VocabItem;
  score: number;
  /** What matched: the term itself, a synonym / collocation / family word, or the definition. */
  field: HitField;
}

/** Lower case, straight apostrophes, single spaces. */
export function normaliseQuery(text: string): string {
  return text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
}

const wordStarts = (text: string, q: string) => text === q || text.startsWith(q) || text.includes(` ${q}`) || text.includes(`-${q}`);

/** Score one item against a normalised query (0 = no match). */
export function scoreItem(item: VocabItem, q: string): { score: number; field: HitField } {
  if (!q) return { score: 0, field: 'term' };
  const term = normaliseQuery(item.term);
  if (term === q) return { score: 100, field: 'term' };
  if (term.startsWith(q)) return { score: 85 - Math.min(10, term.length - q.length) / 2, field: 'term' };
  if (wordStarts(term, q)) return { score: 70, field: 'term' };
  if (q.length >= 3 && term.includes(q)) return { score: 55, field: 'term' };

  const related = [...(item.synonyms ?? []), ...(item.collocations ?? []), ...(item.family ?? []), ...(item.antonyms ?? [])].map(normaliseQuery);
  if (related.some((r) => r === q || r.replace(/\s*\(.*\)$/, '') === q)) return { score: 45, field: 'related' };
  if (related.some((r) => wordStarts(r, q))) return { score: 35, field: 'related' };

  if (q.length >= 3 && wordStarts(normaliseQuery(item.definition), q)) return { score: 15, field: 'definition' };
  return { score: 0, field: 'term' };
}

/**
 * Every matching word, best first (ties: shorter term, then A to Z, then deck title). Queries under two characters
 * return nothing, so the list does not flood on the first keystroke.
 */
export function searchWords(decks: readonly SearchDeck[], query: string, limit = 60): WordHit[] {
  const q = normaliseQuery(query);
  if (q.length < 2) return [];
  const hits: WordHit[] = [];
  for (const deck of decks) {
    for (const item of deck.items) {
      const { score, field } = scoreItem(item, q);
      if (score > 0) hits.push({ deckId: deck.id, deckTitle: deck.title, item, score, field });
    }
  }
  hits.sort(
    (a, b) =>
      b.score - a.score ||
      a.item.term.length - b.item.term.length ||
      a.item.term.localeCompare(b.item.term) ||
      a.deckTitle.localeCompare(b.deckTitle),
  );
  return hits.slice(0, Math.max(0, limit));
}
