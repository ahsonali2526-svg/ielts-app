import { describe, expect, it } from 'vitest';
import type { DeckEntry, VocabItem } from '@/content';
import type { CardState } from '@/lib/srs';
import { categoryMeta, groupDecks } from './categories';
import { highlightParts } from './highlight';
import { countTechniques, techniqueFamilies } from './paraphrase';
import { deckOf, deckProgress, itemOf, learnedShare, progressByDeck, suggestDeck, wordStage } from './progress';
import { planQuiz, quizGrades, STUDIED_MIN } from './quiz';
import { normaliseQuery, scoreItem, searchWords } from './search';
import { bandCounts, filterWords, practiceRank } from './wordList';

const NOW = new Date(2026, 10, 28, 12).getTime();
const DAY = 86_400_000;

function word(id: string, extra: Partial<VocabItem> = {}): VocabItem {
  return { id, term: id.replace(/-/g, ' '), pos: 'noun', definition: `meaning of ${id}`, example: `An example with ${id.replace(/-/g, ' ')} in it.`, band: 6, ...extra };
}

function card(extra: Partial<CardState> = {}): CardState {
  return { due: NOW + DAY, interval: 1, ease: 2.5, reps: 1, lastAt: NOW - DAY, lapses: 0, stage: 'review', ...extra };
}

const deck = (id: string, category: string, count = 10, title = id): DeckEntry => ({ id, file: `vocab/${id}.json`, title, description: '', category, count, bands: {} });

describe('categories', () => {
  it('orders groups by the fixed category order, unknown last, topic decks A to Z', () => {
    const groups = groupDecks([deck('zz', 'weird'), deck('b', 'topic', 5, 'Zebra'), deck('a', 'academic'), deck('c', 'topic', 7, 'Apple')]);
    expect(groups.map((g) => g.category)).toEqual(['topic', 'academic', 'weird']);
    expect(groups[0]?.decks.map((d) => d.title)).toEqual(['Apple', 'Zebra']);
    expect(groups[0]?.words).toBe(12);
  });
  it('falls back for unknown categories with a readable label', () => {
    expect(categoryMeta('exam-extras').label).toBe('Exam extras');
    expect(categoryMeta('idioms').label).toBe('Idioms');
  });
});

describe('progress', () => {
  const cards = {
    'd1/a': card({ stage: 'learning', interval: 0, due: NOW - 1000 }),
    'd1/b': card({ stage: 'mastered', interval: 30, due: NOW + 30 * DAY, lastAt: NOW - 5 }),
    'd1/c': card({ due: NOW - DAY }),
    'd2/x': card(),
    nodeck: card(),
  };
  it('splits keys', () => {
    expect(deckOf('d1/a')).toBe('d1');
    expect(deckOf('nodeck')).toBe('');
    expect(itemOf('d1/a/b')).toBe('a/b');
  });
  it('counts per deck and caps by the manifest total', () => {
    const rows = progressByDeck(cards, NOW);
    const p = deckProgress(rows, 'd1', 10);
    expect(p).toMatchObject({ seen: 3, learning: 1, learned: 2, mastered: 1, due: 2, fresh: 7, lastAt: NOW - 5 });
    expect(deckProgress(rows, 'd1', 2).fresh).toBe(0);
    expect(deckProgress(rows, 'none', 5).fresh).toBe(5);
    expect(learnedShare({ learned: 0, total: 0 })).toBe(0);
  });
  it('describes one word', () => {
    expect(wordStage(undefined, NOW)).toMatchObject({ strength: 0, label: 'New', when: '' });
    expect(wordStage(card({ due: NOW - 5 }), NOW).when).toBe('Due now');
    expect(wordStage(card({ due: NOW + 3 * DAY, interval: 3 }), NOW).when).toBe('Next in 3 d');
  });
  it('suggests the most recent unfinished deck, else the first untouched one', () => {
    const order = [{ id: 'd0', count: 5 }, { id: 'd1', count: 10 }, { id: 'd2', count: 1 }];
    const rows = progressByDeck(cards, NOW);
    expect(suggestDeck(order, rows)?.id).toBe('d1');
    expect(suggestDeck([{ id: 'd2', count: 1 }, { id: 'd0', count: 5 }], rows)?.id).toBe('d0');
    expect(suggestDeck([{ id: 'd2', count: 1 }], rows)).toBeNull();
  });
});

describe('highlight', () => {
  it('marks an inflected form of the term', () => {
    const parts = highlightParts('The researchers analysed the data.', 'analyse', 'verb');
    expect(parts.find((p) => p.hit)?.text).toBe('analysed');
    expect(parts.map((p) => p.text).join('')).toBe('The researchers analysed the data.');
  });
  it('returns the whole text when the term is missing', () => {
    expect(highlightParts('Nothing here.', 'zebra', 'noun')).toEqual([{ text: 'Nothing here.', hit: false }]);
    expect(highlightParts('', 'a', 'noun')).toEqual([]);
  });
});

describe('search', () => {
  const items = [word('sustainable'), word('sustain'), word('maintain', { synonyms: ['sustain'] }), word('keep', { definition: 'to sustain something' })];
  it('normalises queries', () => {
    expect(normaliseQuery('  It’s   OK ')).toBe("it's ok");
  });
  it('ranks exact term, prefix, related, then definition', () => {
    const hits = searchWords([{ id: 'd', title: 'Deck', items }], 'sustain');
    expect(hits.map((h) => h.item.id)).toEqual(['sustain', 'sustainable', 'maintain', 'keep']);
    expect(hits[2]?.field).toBe('related');
    expect(hits[0]?.deckTitle).toBe('Deck');
  });
  it('needs two characters and respects the limit', () => {
    expect(searchWords([{ id: 'd', title: 'D', items }], 's')).toEqual([]);
    expect(searchWords([{ id: 'd', title: 'D', items }], 'sustain', 2)).toHaveLength(2);
    expect(scoreItem(word('cat'), 'dog').score).toBe(0);
  });
});

describe('word list', () => {
  const items = [word('b-word', { band: 7 }), word('a-word', { band: 5 }), word('c-word', { band: 6 })];
  it('filters by band, saved and query', () => {
    expect(filterWords(items, { filter: '5' }).map((i) => i.id)).toEqual(['a-word']);
    expect(filterWords(items, { filter: 'saved', saved: new Set(['c-word']) }).map((i) => i.id)).toEqual(['c-word']);
    expect(filterWords(items, { query: 'B WORD' }).map((i) => i.id)).toEqual(['b-word']);
  });
  it('sorts A to Z, by band and by practice need', () => {
    expect(filterWords(items, { sort: 'az' }).map((i) => i.id)).toEqual(['a-word', 'b-word', 'c-word']);
    expect(filterWords(items, { sort: 'band' }).map((i) => i.id)).toEqual(['a-word', 'c-word', 'b-word']);
    const cards = { 'd/c-word': card({ due: NOW - 10 }), 'd/a-word': card({ stage: 'mastered', interval: 40, due: NOW + 40 * DAY }) };
    expect(filterWords(items, { sort: 'practice', cards, deckId: 'd', now: NOW }).map((i) => i.id)).toEqual(['c-word', 'b-word', 'a-word']);
    expect(practiceRank(undefined, NOW)).toBe(2);
  });
  it('counts bands', () => {
    expect(bandCounts(items)).toEqual({ '5': 1, '6': 1, '7': 1, '8': 0 });
  });
});

describe('quiz', () => {
  const items = Array.from({ length: 12 }, (_, i) => word(`w${i}`));
  it('quizzes chosen words with the deck as the distractor pool', () => {
    const plan = planQuiz(items, {}, 'd', ['w1', 'w3', 'nope']);
    expect(plan.focus).toBe('chosen');
    expect(plan.items.map((i) => i.id)).toEqual(['w1', 'w3']);
    expect(plan.pool).toHaveLength(12);
  });
  it('quizzes studied words once there are enough, else the whole deck', () => {
    const few = Object.fromEntries(items.slice(0, 3).map((i) => [`d/${i.id}`, card()]));
    expect(planQuiz(items, few, 'd').focus).toBe('all');
    const many = Object.fromEntries(items.slice(0, STUDIED_MIN).map((i) => [`d/${i.id}`, card()]));
    expect(planQuiz(items, many, 'd')).toMatchObject({ focus: 'studied' });
  });
  it('grades only studied words: misses are again, hits count only when due', () => {
    const cards = { 'd/a': card({ due: NOW - 1 }), 'd/b': card({ due: NOW + 5 * DAY, interval: 5 }), 'd/c': card() };
    const grades = quizGrades(
      [
        { ref: 'd/a', correct: true, round: 'main' },
        { ref: 'd/b', correct: true, round: 'main' },
        { ref: 'd/c', correct: false, round: 'main' },
        { ref: 'd/c', correct: true, round: 'review' },
        { ref: 'd/new', correct: false, round: 'main' },
        { ref: 'd', correct: false, round: 'main' },
      ],
      cards,
      NOW,
    );
    expect(grades).toEqual([['d/a', 'good'], ['d/c', 'again']]);
  });
});

describe('paraphrase techniques', () => {
  it('reads the technique names, not the bracketed examples', () => {
    expect(techniqueFamilies('synonyms (but → yet, many → a large number of)')).toEqual(['synonyms']);
    expect(techniqueFamilies('passive voice + verb to noun')).toEqual(['word-form', 'voice']);
    expect(techniqueFamilies('a clever rewrite')).toEqual(['structure']);
  });
  it('counts families in display order', () => {
    expect(countTechniques(['synonyms', 'synonyms + numbers', "'although' → 'while' linker"])).toEqual([
      { family: 'synonyms', count: 2 },
      { family: 'linkers', count: 1 },
      { family: 'numbers', count: 1 },
    ]);
  });
});
