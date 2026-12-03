/**
 * Deck categories: display order, labels and colours for the hub. Derived from the manifest, so a new category or
 * deck appears without code changes (unknown categories fall back to a neutral style and sort last).
 */
import type { DeckEntry } from '@/content';
import type { SkillScopeKey } from '@/ui';

export type VocabCategory = 'topic' | 'academic' | 'collocations' | 'phrasal-verbs' | 'idioms' | 'linking' | 'task1-language' | 'speaking-phrases';

export interface CategoryMeta {
  /** Section heading on the hub. */
  label: string;
  /** Singular label for a deck card eyebrow. */
  short: string;
  /** One friendly line under the heading. */
  blurb: string;
  /**
   * Skill scope used as a categorical colour (tile gradient, bar). Paired with an icon and a label, so colour is
   * never the only signal.
   */
  scope: SkillScopeKey;
}

export const CATEGORY_ORDER: readonly VocabCategory[] = [
  'topic', 'academic', 'collocations', 'phrasal-verbs', 'idioms', 'linking', 'task1-language', 'speaking-phrases',
];

export const CATEGORY_META: Record<VocabCategory, CategoryMeta> = {
  topic: { label: 'Topic decks', short: 'Topic', blurb: 'Words for the themes that come up again and again.', scope: 'vocabulary' },
  academic: { label: 'Academic words', short: 'Academic', blurb: 'The core words of university writing and reading.', scope: 'grammar' },
  collocations: { label: 'Collocations', short: 'Collocations', blurb: 'Word partners that make you sound natural.', scope: 'reading' },
  'phrasal-verbs': { label: 'Phrasal verbs', short: 'Phrasal verbs', blurb: 'Everyday verbs for Speaking, with formal swaps.', scope: 'writing' },
  idioms: { label: 'Idioms', short: 'Idioms', blurb: 'Natural expressions that lift your Speaking.', scope: 'games' },
  linking: { label: 'Linking words', short: 'Linking', blurb: 'Connect ideas clearly in essays and answers.', scope: 'guide' },
  'task1-language': { label: 'Task 1 language', short: 'Task 1', blurb: 'Describe trends, compare figures and explain processes.', scope: 'listening' },
  'speaking-phrases': { label: 'Speaking phrases', short: 'Speaking', blurb: 'Ready phrases to start, extend and finish answers.', scope: 'speaking' },
};

const FALLBACK: CategoryMeta = { label: 'More decks', short: 'Deck', blurb: 'Extra words to explore.', scope: 'vocabulary' };

export function isVocabCategory(value: string): value is VocabCategory {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}

export function categoryMeta(category: string): CategoryMeta {
  return isVocabCategory(category) ? CATEGORY_META[category] : { ...FALLBACK, label: titleCase(category) || FALLBACK.label };
}

function titleCase(slug: string): string {
  const text = slug.replace(/[-_]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

export interface DeckGroup {
  category: string;
  meta: CategoryMeta;
  decks: DeckEntry[];
  /** Words across the group's decks. */
  words: number;
}

/**
 * Decks grouped by category in display order. Inside a group decks keep manifest order, except topic decks, which
 * are sorted by title so a learner can scan for a theme.
 */
export function groupDecks(decks: readonly DeckEntry[]): DeckGroup[] {
  const byCategory = new Map<string, DeckEntry[]>();
  for (const deck of decks) {
    const list = byCategory.get(deck.category);
    if (list) list.push(deck);
    else byCategory.set(deck.category, [deck]);
  }
  const rank = (category: string) => {
    const i = (CATEGORY_ORDER as readonly string[]).indexOf(category);
    return i === -1 ? CATEGORY_ORDER.length : i;
  };
  return [...byCategory.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      meta: categoryMeta(category),
      decks: category === 'topic' ? [...list].sort((a, b) => a.title.localeCompare(b.title)) : list,
      words: list.reduce((sum, d) => sum + d.count, 0),
    }));
}
