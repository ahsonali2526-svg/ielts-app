import { describe, expect, it } from 'vitest';
import { manifest, type ListeningEntry } from '@/content';
import {
  activeFilterCount, answeredCount, applyFilters, bestScore, filtersToParams, groupByTest, listText, listeningKey,
  listeningNumbers, nextSetId, NO_FILTERS, parseFilters, sortEntries, suggestNext, testNumbers, typeCounts,
} from './catalogue';

const entry = (test: number, part: 1 | 2 | 3 | 4, extra: Partial<ListeningEntry> = {}): ListeningEntry => ({
  id: `ls-t${String(test).padStart(2, '0')}-p${part}`,
  file: `listening/ls-t${test}-p${part}.json`,
  test,
  part,
  title: `Test ${test} part ${part}`,
  blurb: 'A blurb.',
  topic: 'arts',
  questions: 10,
  words: 900,
  seconds: 360,
  types: ['multiple-choice'],
  accents: ['british'],
  hasMap: false,
  ...extra,
});

const bank: ListeningEntry[] = [entry(2, 1), entry(1, 2, { types: ['map-labelling', 'multiple-choice'], hasMap: true }), entry(1, 1, { types: ['form-completion'] }), entry(1, 4), entry(1, 3), entry(2, 3)];

describe('ordering and grouping', () => {
  it('sorts by test then part', () => {
    expect(sortEntries(bank).map((e) => e.id)).toEqual(['ls-t01-p1', 'ls-t01-p2', 'ls-t01-p3', 'ls-t01-p4', 'ls-t02-p1', 'ls-t02-p3']);
  });

  it('groups by test and knows which tests are complete', () => {
    const groups = groupByTest(bank);
    expect(groups.map((g) => [g.test, g.complete, g.entries.length])).toEqual([[1, true, 4], [2, false, 2]]);
    expect(groups[0]?.partIds).toEqual(['ls-t01-p1', 'ls-t01-p2', 'ls-t01-p3', 'ls-t01-p4']);
    expect(groups[0]?.questions).toBe(40);
    expect(groups[0]?.seconds).toBe(1440);
  });

  it('handles an empty bank', () => {
    expect(groupByTest([])).toEqual([]);
    expect(testNumbers([])).toEqual([]);
    expect(typeCounts([])).toEqual([]);
    expect(suggestNext([], {}, {})).toBeNull();
    expect(nextSetId([], 'x', () => false)).toBeNull();
  });
});

describe('filters', () => {
  const types = ['multiple-choice', 'map-labelling', 'form-completion'];

  it('round-trips through the query string and ignores junk', () => {
    const f = { test: 2, part: 3 as const, type: 'map-labelling' as const, status: 'new' as const };
    const params = new URLSearchParams(filtersToParams(f));
    expect(parseFilters(params, types)).toEqual(f);
    expect(parseFilters(new URLSearchParams('test=abc&part=9&type=nope&status=maybe'), types)).toEqual(NO_FILTERS);
    expect(filtersToParams(NO_FILTERS)).toEqual({});
    expect(activeFilterCount(f)).toBe(4);
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
  });

  it('applies every filter together', () => {
    const done = new Set(['ls-t01-p1']);
    const isDone = (id: string) => done.has(id);
    expect(applyFilters(bank, { ...NO_FILTERS, test: 1 }, isDone)).toHaveLength(4);
    expect(applyFilters(bank, { ...NO_FILTERS, part: 3 }, isDone).map((e) => e.id)).toEqual(['ls-t01-p3', 'ls-t02-p3']);
    expect(applyFilters(bank, { ...NO_FILTERS, type: 'map-labelling' }, isDone).map((e) => e.id)).toEqual(['ls-t01-p2']);
    expect(applyFilters(bank, { ...NO_FILTERS, status: 'done' }, isDone).map((e) => e.id)).toEqual(['ls-t01-p1']);
    expect(applyFilters(bank, { ...NO_FILTERS, status: 'new' }, isDone)).toHaveLength(5);
    expect(applyFilters(bank, { test: 1, part: 1, type: 'map-labelling', status: 'all' }, isDone)).toEqual([]);
  });

  it('counts question types, most common first', () => {
    expect(typeCounts(bank)[0]).toEqual({ type: 'multiple-choice', count: 5 });
  });
});

describe('what next', () => {
  it('resumes the newest half-finished set first', () => {
    const inProgress: Record<string, { answers: Record<number, string>; at: number }> = {
      [listeningKey('ls-t01-p3')]: { answers: { 1: 'A', 2: 'B' }, at: 100 },
      [listeningKey('ls-t02-p1')]: { answers: { 1: 'C' }, at: 200 },
      [listeningKey('ls-t01-p4')]: { answers: { 1: '' }, at: 300 },
    };
    expect(suggestNext(bank, {}, inProgress)).toEqual({ reason: 'resume', id: 'ls-t02-p1', answered: 1 });
  });

  it('then the first set never finished, then the weakest', () => {
    const best = { [listeningKey('ls-t01-p1')]: { pct: 0.9 } };
    expect(suggestNext(bank, best, {})).toEqual({ reason: 'next', id: 'ls-t01-p2' });
    const all = Object.fromEntries(bank.map((e, i) => [listeningKey(e.id), { pct: i === 3 ? 0.2 : 0.8 }]));
    expect(suggestNext(bank, all, {})).toEqual({ reason: 'improve', id: bank[3]?.id, pct: 0.2 });
  });

  it('offers the next unfinished set after the current one, wrapping round', () => {
    const done = new Set(['ls-t01-p2', 'ls-t01-p3']);
    expect(nextSetId(bank, 'ls-t01-p1', (id) => done.has(id))).toBe('ls-t01-p4');
    expect(nextSetId(bank, 'ls-t02-p3', () => false)).toBe('ls-t01-p1');
    expect(nextSetId(bank, 'ls-t01-p1', () => true)).toBe('ls-t01-p2');
    expect(nextSetId([entry(1, 1)], 'ls-t01-p1', () => false)).toBeNull();
  });

  it('counts answered questions, ignoring blanks', () => {
    expect(answeredCount({ 1: 'a', 2: ' ', 3: '', 4: 'B' })).toBe(2);
  });
});

describe('numbers', () => {
  it('summarises listening attempts only', () => {
    const attempts = [
      { kind: 'listening', refId: 'ls-t01-p2', seconds: 400, correct: 9, total: 10 },
      { kind: 'reading', refId: 'ac-t01-p1', seconds: 1200, correct: 5, total: 13 },
      { kind: 'listening', refId: 'ls-t01-p1', seconds: 380, correct: 5, total: 10 },
      { kind: 'listening', refId: 'ls-t01-p1', seconds: 20 },
    ];
    const best = { [listeningKey('ls-t01-p1')]: { pct: 0.5 }, [listeningKey('ls-t01-p2')]: { pct: 0.9 } };
    const n = listeningNumbers(attempts, best, bank);
    expect(n).toEqual({ done: 2, total: 6, attempts: 3, minutes: 13, avgPct: 0.7, recent: [0.5, 0.9] });
    expect(listeningNumbers([], {}, []).avgPct).toBeNull();
  });

  it('formats small bits of copy', () => {
    expect(bestScore(0.8, 10)).toBe('8/10');
    expect(bestScore(2, 10)).toBe('10/10');
    expect(listText(['British'])).toBe('British');
    expect(listText(['British', 'Irish', 'American'])).toBe('British, Irish and American');
  });
});

describe('the real bank', () => {
  it('groups every listening set, and complete tests have four parts in order', () => {
    const groups = groupByTest(manifest.listening);
    expect(groups.reduce((s, g) => s + g.entries.length, 0)).toBe(manifest.listening.length);
    for (const g of groups.filter((x) => x.complete)) {
      expect(g.partIds).toHaveLength(4);
      expect(g.entries.map((e) => e.part)).toEqual([1, 2, 3, 4]);
    }
  });
});
