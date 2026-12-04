import { describe, expect, it } from 'vitest';
import type { ArticleEntry, DeckEntry } from '@/content';
import { gamesInHubOrder, linkingDecks, plural, strategyGroups, strategyRead, sumCounts } from './logic';

const article = (id: string, section: string, questionType?: string): ArticleEntry =>
  ({ id, file: 'guide/x.json', section, title: id, summary: '', minutes: 3, ...(questionType ? { questionType } : {}) }) as ArticleEntry;

const deck = (id: string, category: string, count: number): DeckEntry =>
  ({ id, file: `vocab/${id}.json`, title: id, description: '', category, count, bands: {} }) as DeckEntry;

describe('strategyGroups', () => {
  it('keeps only question-type articles and groups them by skill, Listening first', () => {
    const groups = strategyGroups([
      article('r1', 'reading', 'matching-headings'),
      article('basics', 'about'),
      article('l1', 'listening', 'form-completion'),
      article('r2', 'reading', 'true-false-not-given'),
      article('w1', 'writing', 'short-answer'),
      article('x1', 'zeta-extras', 'matching'),
    ]);
    expect(groups.map((g) => g.skill)).toEqual(['listening', 'reading', 'writing', 'zeta-extras']);
    expect(groups.map((g) => g.label)).toEqual(['Listening', 'Reading', 'Writing', 'Zeta extras']);
    expect(groups[1]?.articles.map((a) => a.id)).toEqual(['r1', 'r2']);
    expect(groups[0]?.scope).toBe('listening');
    expect(groups[3]?.scope).toBe('guide');
  });

  it('is empty without strategy articles', () => {
    expect(strategyGroups([article('basics', 'about')])).toEqual([]);
  });
});

describe('strategyRead', () => {
  it('counts the articles marked done in the progress store', () => {
    const groups = strategyGroups([article('l1', 'listening', 'matching'), article('r1', 'reading', 'matching'), article('r2', 'reading', 'matching')]);
    expect(strategyRead(groups, { 'guide/r1': 1, 'grammar/r2': 2 })).toEqual({ read: 1, total: 3 });
  });
});

describe('linkingDecks', () => {
  it('finds the linking decks and totals their words', () => {
    const result = linkingDecks([deck('a', 'topic', 40), deck('link-1', 'linking', 90), deck('link-2', 'linking', 10)]);
    expect(result.first?.id).toBe('link-1');
    expect(result.words).toBe(100);
    expect(result.count).toBe(2);
  });

  it('copes with none', () => {
    expect(linkingDecks([deck('a', 'topic', 40)])).toEqual({ first: null, words: 0, count: 0 });
  });
});

describe('gamesInHubOrder', () => {
  it('puts the daily challenge first and keeps the rest in order', () => {
    expect(gamesInHubOrder([{ id: 'a' }, { id: 'b' }, { id: 'daily' }, { id: 'c' }], 'daily').map((g) => g.id)).toEqual(['daily', 'a', 'b', 'c']);
  });
});

describe('small helpers', () => {
  it('sums counts, ignoring junk', () => {
    expect(sumCounts([{ count: 3 }, { count: -1 }, { count: Number.NaN }, { count: 4 }])).toBe(7);
  });

  it('pluralises with British number formatting', () => {
    expect(plural(1, 'word')).toBe('1 word');
    expect(plural(1250, 'word')).toBe('1,250 words');
  });
});
