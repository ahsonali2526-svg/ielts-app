import { describe, expect, it } from 'vitest';
import type { VocabItem } from '@/content';
import type { CardState } from '@/lib/srs';
import { shapeHint } from '../study/Flashcard';
import {
  AGAIN_GAP, MAX_RETURNS, buildLearnCards, buildReviewCards, cardsFinished, createFlashSession, flashReducer, flashSummary, pickNewWords, promptFor,
  type FlashState,
} from './session';
import { alignSpelling, checkSpelling, editDistance, hideWord, missedSpellingIds, normaliseSpelling, spellingMistakeKey, spellingRound } from './spelling';

const word = (id: string): VocabItem => ({ id, term: id, pos: 'noun', definition: `d ${id}`, example: `e ${id}`, band: 6 });
const card = (extra: Partial<CardState> = {}): CardState => ({ due: 0, interval: 3, ease: 2.5, reps: 2, lastAt: 0, lapses: 0, stage: 'review', ...extra });

const rate = (s: FlashState, rating: 'again' | 'hard' | 'good' | 'easy') => flashReducer(flashReducer(s, { type: 'flip' }), { type: 'rate', rating });

describe('flash session', () => {
  const cards = buildLearnCards(['a', 'b', 'c', 'd', 'e'].map(word), 'deck', 'Deck');

  it('drops duplicate keys and starts unflipped', () => {
    const s = createFlashSession([...cards, cards[0]!]);
    expect(s.total).toBe(5);
    expect(s.flipped).toBe(false);
    expect(createFlashSession([]).done).toBe(true);
  });

  it('ignores a rating before the card is turned over', () => {
    const s = createFlashSession(cards);
    expect(flashReducer(s, { type: 'rate', rating: 'good' })).toBe(s);
  });

  it('treats a second rating in a row (double tap) as a no-op and ignores ratings once done', () => {
    const once = rate(createFlashSession(cards), 'good');
    const twice = flashReducer(once, { type: 'rate', rating: 'easy' });
    expect(twice).toBe(once);
    expect(twice.ratings).toBe(1);
    let s = createFlashSession(cards.slice(0, 1));
    s = rate(s, 'good');
    expect(s.done).toBe(true);
    expect(flashReducer(s, { type: 'flip' })).toBe(s);
  });

  it('flips back to the prompt on a second flip', () => {
    const s = flashReducer(flashReducer(createFlashSession(cards), { type: 'flip' }), { type: 'flip' });
    expect(s.flipped).toBe(false);
    expect(s.order).toEqual(['deck/a']);
  });

  it('sends "again" back a few cards later, at most MAX_RETURNS times', () => {
    let s = rate(createFlashSession(cards), 'again');
    expect(s.queue[AGAIN_GAP]?.key).toBe('deck/a');
    expect(cardsFinished(s)).toBe(0);
    s = createFlashSession(cards.slice(0, 1));
    for (let i = 0; i < MAX_RETURNS; i += 1) s = rate(s, 'again');
    expect(s.done).toBe(false);
    s = rate(s, 'again');
    expect(s.done).toBe(true);
    expect(s.ratings).toBe(MAX_RETURNS + 1);
  });

  it('summarises first ratings as known or missed and counts last ratings', () => {
    let s = createFlashSession(cards.slice(0, 2));
    s = rate(s, 'again');
    s = rate(s, 'good');
    s = rate(s, 'hard');
    expect(s.done).toBe(true);
    expect(flashSummary(s)).toEqual({ seen: 2, known: 1, missed: 1, counts: { again: 0, hard: 1, good: 1, easy: 0 } });
  });

  it('picks unseen words in deck order up to the limit', () => {
    const items = ['a', 'b', 'c', 'd'].map(word);
    expect(pickNewWords(items, { 'x/a': card(), 'x/c': card() }, 'x', 5).map((i) => i.id)).toEqual(['b', 'd']);
    expect(pickNewWords(items, {}, 'x', 0)).toEqual([]);
  });

  it('chooses prompts: learning words show the term, known words mix stably', () => {
    expect(promptFor('d/a', card({ stage: 'learning' }), 'mixed', 's')).toBe('term');
    expect(promptFor('d/a', card(), 'meaning', 's')).toBe('meaning');
    const sides = new Set(Array.from({ length: 30 }, (_, i) => promptFor(`d/w${i}`, card(), 'mixed', 'seed')));
    expect(sides.size).toBe(2);
    expect(promptFor('d/w1', card(), 'mixed', 'seed')).toBe(promptFor('d/w1', card(), 'mixed', 'seed'));
  });

  it('builds review cards in key order and skips missing decks or words', () => {
    const decks = new Map([['d', { title: 'D', items: [word('a'), word('b')] }]]);
    const out = buildReviewCards(['d/b', 'gone/a', 'd/zz', 'bad', 'd/a'], decks, {}, 'term', 's');
    expect(out.map((c) => c.key)).toEqual(['d/b', 'd/a']);
    expect(out[0]?.deckTitle).toBe('D');
  });

  it('gives a shape hint without the answer', () => {
    expect(shapeHint('carbon footprint')).toBe('2 words, starts with “c”');
    expect(shapeHint('victim')).toBe('6 letters, starts with “v”');
  });
});

describe('spelling', () => {
  it('normalises case, spaces, apostrophes and hyphens', () => {
    expect(normaliseSpelling('  Well‐Known  ')).toBe('well-known');
    expect(normaliseSpelling('Don’t')).toBe("don't");
  });
  it('checks spellings with a "so close" for one slip', () => {
    expect(checkSpelling('Accommodation', 'accommodation')).toMatchObject({ ok: true, distance: 0 });
    expect(checkSpelling('acommodation', 'accommodation')).toMatchObject({ ok: false, close: true });
    expect(checkSpelling('  ', 'word')).toMatchObject({ empty: true, ok: false });
    expect(editDistance('kitten', 'sitting')).toBe(3);
  });
  it('aligns letters to show where a spelling differs', () => {
    const { target, given } = alignSpelling('recieve', 'receive');
    expect(target.map((l) => l.ch).join('')).toBe('receive');
    expect(given.map((l) => l.ch).join('')).toBe('recieve');
    expect(target.filter((l) => !l.ok).length).toBeGreaterThan(0);
    const missing = alignSpelling('acommodation', 'accommodation');
    expect(missing.target.filter((l) => !l.ok)).toHaveLength(1);
  });
  it('builds rounds with at least half old mistakes when there are enough and no repeats', () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: `w${i}`, word: `w${i}`, misspellings: ['x'], definition: 'd', example: 'e' }));
    const missed = new Set(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7']);
    const round = spellingRound(items, missed, 42, 10);
    expect(round).toHaveLength(10);
    expect(new Set(round.map((r) => r.id)).size).toBe(10);
    expect(round.filter((r) => missed.has(r.id)).length).toBeGreaterThanOrEqual(5);
    expect(spellingRound(items, missed, 42, 10).map((r) => r.id)).toEqual(round.map((r) => r.id));
  });
  it('hides the exact word in its example', () => {
    expect(hideWord('I read a lot of books.', 'a lot')).toBe('I read ____ of books.');
    expect(hideWord('Nothing to see.', 'zebra')).toBeNull();
  });
  it('reads open spelling mistakes back as ids', () => {
    const key = spellingMistakeKey('a-lot');
    expect(key).toBe('vocabulary/spelling#spelling-a-lot');
    expect([...missedSpellingIds([{ key, resolved: false }, { key: spellingMistakeKey('b'), resolved: true }, { key: 'grammar/x#y', resolved: false }])]).toEqual(['a-lot']);
  });
});
