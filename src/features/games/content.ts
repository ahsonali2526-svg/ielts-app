/**
 * Content for the games, derived from the manifest so new decks, lessons and packs join in automatically.
 * Loaders pull a seeded handful of files (not the whole bank) so a game starts quickly, and every list may be empty.
 */
import {
  loadConfused, loadDeck, loadGrammar, loadMistakes, loadParaphrase, loadSpelling, manifest,
  type DeckEntry, type Manifest, type MistakeItem, type VocabItem,
} from '@/content';
import { dailySeed, pick, sample, type Seed } from '@/lib/random';
import type { OrderExercise } from './logic/builders';
import type { DailyPools } from './logic/daily';
import type { GameNeed } from './meta';

/** Decks whose items are single words with definitions and synonyms (best for the word games). */
const WORD_CATEGORIES = new Set(['topic', 'academic']);

export function wordDecks(m: Manifest = manifest): DeckEntry[] {
  return m.vocabDecks.filter((d) => WORD_CATEGORIES.has(d.category));
}

export function collocationDecks(m: Manifest = manifest): DeckEntry[] {
  return m.vocabDecks.filter((d) => d.category === 'collocations');
}

/** Whether the bank has what a game needs. */
export function hasContent(need: GameNeed, m: Manifest = manifest): boolean {
  switch (need) {
    case 'vocab':
      return m.vocabDecks.length > 0;
    case 'synonyms':
      return m.vocabDecks.length > 0;
    case 'spelling':
      return m.spelling.length > 0;
    case 'sentences':
      return m.grammar.length > 0 || m.mistakes.length > 0;
    case 'collocations':
      return collocationDecks(m).length > 0 || m.vocabDecks.length > 0;
    case 'mistakes':
      return m.mistakes.length > 0;
    case 'mixed':
      return m.vocabDecks.length + m.grammar.length + m.mistakes.length + m.confused.length + m.paraphrase.length > 0;
  }
}

/** Items of several decks, loaded in parallel. A deck that fails to load is skipped, not fatal. */
async function itemsOf(decks: readonly DeckEntry[]): Promise<VocabItem[]> {
  const loaded = await Promise.allSettled(decks.map((d) => loadDeck(d.id)));
  return loaded.flatMap((r) => (r.status === 'fulfilled' ? r.value.items : []));
}

/** One deck's items (word match plays a chosen deck). */
export async function loadDeckItems(deckId: string): Promise<VocabItem[]> {
  return (await loadDeck(deckId)).items;
}

/** A seeded mix of word decks (falls back to any decks when there are no topic/academic ones). */
export async function loadWordPool(seed: Seed, decks = 4): Promise<VocabItem[]> {
  const list = wordDecks().length ? wordDecks() : manifest.vocabDecks;
  return itemsOf(sample(list, decks, seed));
}

export async function loadCollocations(): Promise<VocabItem[]> {
  const list = collocationDecks();
  if (list.length) return itemsOf(list);
  // No collocation decks yet: use the multi-word items of a few other decks.
  const items = await itemsOf(sample(manifest.vocabDecks, 6, 'collocations'));
  return items.filter((i) => i.term.includes(' '));
}

export async function loadMistakeItems(): Promise<MistakeItem[]> {
  if (!manifest.mistakes.length) return [];
  return (await loadMistakes()).flatMap((p) => p.items);
}

export async function loadSpellingItems() {
  if (!manifest.spelling.length) return [];
  return (await loadSpelling()).flatMap((p) => p.items);
}

/** Order exercises of a seeded handful of grammar lessons. */
export async function loadOrderExercises(seed: Seed, lessons = 10): Promise<OrderExercise[]> {
  const picked = sample(manifest.grammar, lessons, seed);
  const loaded = await Promise.allSettled(picked.map((g) => loadGrammar(g.id)));
  return loaded.flatMap((r) =>
    r.status === 'fulfilled' ? r.value.exercises.filter((e): e is OrderExercise => e.kind === 'order') : [],
  );
}

/** Everything the daily challenge draws on, chosen by the day so everyone gets the same set. */
export async function loadDailyPools(day: string): Promise<DailyPools> {
  const seed = (salt: string) => dailySeed(day, `daily-challenge|${salt}`);
  const deck = pick(wordDecks().length ? wordDecks() : manifest.vocabDecks, seed('deck'));
  const lesson = pick(manifest.grammar, seed('lesson'));
  const [vocab, grammar, mistakes, confused, paraphrase] = await Promise.all([
    deck ? loadDeckItems(deck.id).catch(() => []) : Promise.resolve([]),
    lesson ? loadGrammar(lesson.id).then((l) => l.exercises).catch(() => []) : Promise.resolve([]),
    loadMistakeItems().catch(() => []),
    manifest.confused.length ? loadConfused().then((ps) => ps.flatMap((p) => p.items)).catch(() => []) : Promise.resolve([]),
    manifest.paraphrase.length ? loadParaphrase().then((ps) => ps.flatMap((p) => p.items)).catch(() => []) : Promise.resolve([]),
  ]);
  return { vocab, grammar, mistakes, confused, paraphrase };
}
