/**
 * The whole content bank through the engine: every lesson exercise marks its own key as right and can never be
 * shown pre-solved, and every generator turns every real pack into answerable questions.
 */
import { describe, expect, it } from 'vitest';
import type { ConfusedPack, Exercise, GrammarLesson, MistakePack, ParaphrasePack, SpellingPack, VocabDeck } from '@/content';
import { fromConfused, fromMistakes, fromParaphrase, fromSpelling, fromVocab } from './generators';
import { findTerm } from './inflect';
import { isComplete, markExercise } from './mark';
import { columnOrder, tileOrder } from './shuffle';

type Any = { kind: string };
const files = Object.values(import.meta.glob<{ default: Any }>(['../../content/data/grammar/*.json', '../../content/data/vocab/*.json'], { eager: true })).map((m) => m.default);
const ofKind = <T>(kind: string) => files.filter((f) => f.kind === kind) as unknown as T[];

const lessons = ofKind<GrammarLesson>('grammar-lesson');
const decks = ofKind<VocabDeck>('vocab-deck');
const confused = ofKind<ConfusedPack>('confused-words').flatMap((p) => p.items);
const spelling = ofKind<SpellingPack>('spelling').flatMap((p) => p.items);
const paraphrase = ofKind<ParaphrasePack>('paraphrase').flatMap((p) => p.items);
const mistakes = ofKind<MistakePack>('mistakes').flatMap((p) => p.items);

/** The exercise's own key, as a response. */
function key(e: Exercise): Parameters<typeof markExercise>[1] {
  switch (e.kind) {
    case 'mcq':
      return e.answer;
    case 'gap':
      return e.answers[0] ?? '';
    case 'order':
      return e.tokens;
    case 'spot':
      return e.errorIndex;
    case 'match':
      return e.pairs.map((_, i) => i);
  }
}

function assertSound(e: Exercise, where: string) {
  const k = key(e);
  expect(isComplete(e, k), `${where}: key is a complete response`).toBe(true);
  expect(markExercise(e, k), `${where}: key marks as right`).toBe(true);
  if (e.kind === 'gap') {
    expect(e.prompt.match(/_{2,}/g), `${where}: one gap`).toHaveLength(1);
    for (const a of e.answers) expect(markExercise(e, a), `${where}: accepts "${a}"`).toBe(true);
  }
  if (e.kind === 'order') {
    const order = tileOrder(e.tokens, e.id);
    expect(order.map((i) => e.tokens[i]).join(' '), `${where}: tiles never start solved`).not.toBe(e.tokens.join(' '));
  }
  if (e.kind === 'match') {
    const order = columnOrder(e.pairs.map((p) => p[1]), e.id);
    expect(order.every((r, i) => e.pairs[r]?.[1] === e.pairs[i]?.[1]), `${where}: columns never start solved`).toBe(false);
  }
  if (e.kind === 'mcq') expect(new Set(e.options).size, `${where}: distinct options`).toBe(e.options.length);
}

describe('the real content bank', () => {
  it('has content to test', () => {
    expect(lessons.length).toBeGreaterThanOrEqual(10);
    expect(decks.length).toBeGreaterThanOrEqual(10);
  });

  it('every grammar lesson exercise marks its own key as right', () => {
    let n = 0;
    for (const lesson of lessons) {
      for (const e of lesson.exercises) {
        assertSound(e, `${lesson.id}/${e.id}`);
        n += 1;
      }
    }
    expect(n).toBeGreaterThan(100);
  });

  it('a keyed gap answer is accepted with the word before the gap retyped', () => {
    for (const lesson of lessons) {
      for (const e of lesson.exercises) {
        if (e.kind !== 'gap') continue;
        const before = e.prompt.split(/_{2,}/)[0]?.trim().split(/\s+/).pop()?.replace(/[^\p{L}']/gu, '');
        if (!before) continue;
        expect(markExercise(e, `${before} ${e.answers[0] ?? ''}`), `${lesson.id}/${e.id}`).toBe(true);
      }
    }
  });

  it('every vocabulary deck makes a sound quiz, and most words are found in their examples', () => {
    let total = 0;
    let found = 0;
    for (const deck of decks) {
      const quiz = fromVocab(deck.items, { count: 12, seed: deck.id, deckId: deck.id });
      expect(quiz.length, deck.id).toBeGreaterThanOrEqual(Math.min(12, deck.items.length));
      quiz.forEach((e) => assertSound(e, `${deck.id}/${e.id}`));
      for (const item of deck.items) {
        total += 1;
        if (findTerm(item.term, item.pos, item.example)) found += 1;
      }
    }
    expect(found / total).toBeGreaterThan(0.9);
  }, 60_000);

  it('every confusable, spelling, paraphrase and mistake item becomes a sound question', () => {
    const all = [
      ...fromConfused(confused, { count: 9999, seed: 1 }),
      ...fromSpelling(spelling, { count: 9999, seed: 1 }),
      ...fromParaphrase(paraphrase, { count: 9999, seed: 1 }),
      ...fromMistakes(mistakes, { count: 9999, seed: 1 }),
    ];
    expect(all.length).toBe(confused.reduce((s, p) => s + p.quiz.length, 0) + spelling.length + paraphrase.length + mistakes.length);
    all.forEach((e) => assertSound(e, e.id));
    // Spelling questions put the word in its own sentence whenever the example has it.
    const blanked = all.filter((e) => e.id.startsWith('spelling-') && e.kind === 'mcq' && e.prompt.includes('____'));
    expect(blanked.length).toBeGreaterThan(spelling.length * 0.9);
  });
});
