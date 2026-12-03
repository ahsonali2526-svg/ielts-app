/**
 * Generators: turn content (vocabulary decks, confusable pairs, spelling, paraphrase and common-mistake packs) into
 * runnable exercises. Pure and seeded: the same input and seed always give the same exercises.
 *
 *   const quiz = fromVocab(deck.items, { count: 10, seed: 'topic-environment', pool: allItems, deckId: deck.id });
 */
export { DEFAULT_COUNT, type GeneratorOptions } from './generate/shared';
export { fromVocab, VOCAB_QUESTION_KINDS, type VocabOptions, type VocabQuestionKind } from './generate/vocab';
export { fromConfused, fromMistakes, fromParaphrase, fromSpelling } from './generate/packs';
