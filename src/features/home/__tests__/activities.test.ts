import { describe, expect, it } from 'vitest';
import { countDone, hub, nextActivity, nextDeck, nextGrammar, nextListening, nextMock, nextReading, nextSpeaking, nextVocabulary, nextWriting, readingFor, task1For, touched } from '../logic/activities';
import { makeBank, makeCtx } from './fixtures';

describe('activities', () => {
  it('touched and countDone read done, best and inProgress', () => {
    const ctx = makeCtx({ done: { 'grammar/inversion': 1 }, best: { 'reading/ac-t01-p1': { pct: 0.5, at: 1, count: 1 } }, inProgress: { 'listening/ls-t01-p1': { answers: {}, elapsed: 0, at: 1 } } });
    expect(touched(ctx, 'grammar', 'inversion')).toBe(true);
    expect(touched(ctx, 'listening', 'ls-t01-p1')).toBe(true);
    expect(touched(ctx, 'grammar', 'present-perfect')).toBe(false);
    expect(countDone(ctx, 'reading', ['ac-t01-p1', 'ac-t01-p2'])).toBe(1);
    // in progress does not count as done
    expect(countDone(ctx, 'listening', ['ls-t01-p1'])).toBe(0);
  });

  it('readingFor keeps the module in test order, falling back to everything', () => {
    const bank = makeBank();
    expect(readingFor(bank, 'academic').map((r) => r.id)).toEqual(['ac-t01-p1', 'ac-t01-p2']);
    expect(readingFor(bank, 'general').map((r) => r.id)).toEqual(['gt-t01-s1']);
    const onlyAcademic = makeBank({ reading: makeBank().reading.filter((r) => r.module === 'academic') });
    expect(readingFor(onlyAcademic, 'general')).toHaveLength(2);
  });

  it('task1For gives letters to General Training', () => {
    expect(task1For(makeBank(), 'general').kind).toBe('letter');
    expect(task1For(makeBank(), 'academic').kind).toBe('task1');
    expect(task1For(makeBank({ letters: [] }), 'general').kind).toBe('task1');
  });

  it('nextReading picks the first untouched set, then the weakest', () => {
    expect(nextReading(makeCtx()).id).toBe('ac-t01-p1');
    expect(nextReading(makeCtx({ done: { 'reading/ac-t01-p1': 1 } })).id).toBe('ac-t01-p2');
    const both = makeCtx({ best: { 'reading/ac-t01-p1': { pct: 0.9, at: 1, count: 1 }, 'reading/ac-t01-p2': { pct: 0.4, at: 1, count: 1 } } });
    expect(nextReading(both).id).toBe('ac-t01-p2');
    expect(nextReading(makeCtx()).meta).toBe('Passage 1 · 13 questions');
    expect(nextReading(makeCtx({ module: 'general' })).meta).toMatch(/^Section 1/);
  });

  it('falls back to section hubs when the bank is empty', () => {
    const empty = makeCtx({ bank: makeBank({ reading: [], listening: [], grammar: [], task1: [], letters: [], task2: [], part1: [], cueCards: [], vocabDecks: [], articles: [], mockTests: [] }) });
    expect(nextReading(empty)).toEqual(hub('reading'));
    expect(nextListening(empty).route).toBe('/listening');
    expect(nextWriting(empty).route).toBe('/writing');
    expect(nextSpeaking(empty).route).toBe('/speaking');
    expect(nextVocabulary(empty).route).toBe('/vocabulary');
    expect(nextGrammar(empty).route).toBe('/grammar');
    expect(nextMock(empty).route).toBe('/mock');
    expect(nextActivity(empty, 'guide').route).toBe('/guide');
    expect(nextActivity(empty, 'game').route).toBe('/games');
  });

  it('nextWriting alternates Task 1 and Task 2', () => {
    expect(nextWriting(makeCtx()).route).toBe('/writing/task1/t1-bar-1');
    expect(nextWriting(makeCtx({ module: 'general' })).route).toBe('/writing/letter/lt-formal-1');
    expect(nextWriting(makeCtx({ done: { 'writing/t1-bar-1': 1 } })).route).toBe('/writing/task2/t2-education-1');
  });

  it('nextSpeaking moves from Part 1 to cue cards', () => {
    expect(nextSpeaking(makeCtx()).route).toBe('/speaking/part1/p1-work');
    expect(nextSpeaking(makeCtx({ done: { 'speaking/p1-work': 1 } })).route).toBe('/speaking/cue/cc-person-1');
  });

  it('nextVocabulary prefers due reviews, then an unopened deck', () => {
    expect(nextVocabulary(makeCtx({ srs: { total: 5, learned: 2, due: 3, decks: new Set(['deck-a']) } })).route).toBe('/vocabulary/review');
    const ctx = makeCtx({ srs: { total: 3, learned: 0, due: 0, decks: new Set(['deck-a']) } });
    expect(nextDeck(ctx)?.id).toBe('deck-b');
    expect(nextVocabulary(ctx).route).toBe('/vocabulary/learn/deck-b');
  });

  it('nextMock prefers the learner module', () => {
    expect(nextMock(makeCtx({ module: 'general' })).id).toBe('general-1');
    expect(nextMock(makeCtx()).title).toBe('Academic mock test 1');
  });
});
