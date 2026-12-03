import { describe, expect, it } from 'vitest';
import type { GrammarEntry, MistakeItem } from '@/content';
import {
  categoryLabel, categoryOptions, filterMistakes, fixedKeys, flattenMistakes, groupByLevel, hubStats, lessonOrder,
  isNewBest, lessonStatus, levelLabel, nextLessonAfter, openGrammarMistakes, openMistakeIds, pickRound, practiseMinutes,
  quizLimit, readingMinutes, recommendCopy, recommendNext, sortTips, speedBonus, type BestMap, type LogEntry,
} from './logic';

const entry = (id: string, level: GrammarEntry['level'], category = 'tenses', exercises = 12): GrammarEntry => ({
  id, file: `grammar/${id}.json`, title: id, category, level, summary: `${id} summary`, exercises,
});

const lessons = [entry('b-inter', 'intermediate'), entry('a-found', 'foundation'), entry('c-adv', 'advanced', 'clauses'), entry('d-found', 'foundation', 'punctuation')];
const best = (pairs: Record<string, number>, at = 1): BestMap =>
  Object.fromEntries(Object.entries(pairs).map(([id, pct], i) => [`grammar/${id}`, { pct, at: at + i, count: 1 }]));

const item = (id: string, category = 'tenses'): MistakeItem => ({ id, category: category as MistakeItem['category'], wrong: `wrong ${id}`, right: `right ${id}`, why: `why ${id}` });

describe('labels', () => {
  it('names levels and categories, with readable fallbacks', () => {
    expect(levelLabel('advanced')).toBe('Advanced');
    expect(categoryLabel('nouns-articles')).toBe('Nouns and articles');
    expect(categoryLabel('new-thing')).toBe('New thing');
    expect(categoryLabel('')).toBe('');
  });

  it('orders tips for the learner’s paper', () => {
    const tips = [{ where: 'speaking' as const }, { where: 'letter' as const }, { where: 'writing-task-1' as const }, { where: 'writing-task-2' as const }];
    expect(sortTips(tips, 'academic').map((t) => t.where)).toEqual(['writing-task-1', 'writing-task-2', 'speaking', 'letter']);
    expect(sortTips(tips, 'general').map((t) => t.where)).toEqual(['letter', 'writing-task-2', 'speaking', 'writing-task-1']);
  });
});

describe('lesson path', () => {
  it('orders by level, keeping manifest order within a level', () => {
    expect(lessonOrder(lessons).map((l) => l.id)).toEqual(['a-found', 'd-found', 'b-inter', 'c-adv']);
  });

  it('works out each lesson’s state', () => {
    expect(lessonStatus('x', {}, {})).toEqual({ state: 'new', pct: null, attempts: 0 });
    expect(lessonStatus('x', {}, { 'grammar/x': 5 }).state).toBe('read');
    expect(lessonStatus('x', best({ x: 1.4 }), {})).toEqual({ state: 'practised', pct: 1, attempts: 1 });
  });

  it('counts completed lessons, the average best and exercises', () => {
    const s = hubStats(lessons, best({ 'a-found': 0.5, 'c-adv': 1 }));
    expect(s).toMatchObject({ total: 4, completed: 2, exercises: 48 });
    expect(s.avgPct).toBeCloseTo(0.75);
    expect(s.byLevel.foundation).toEqual({ total: 2, completed: 1 });
    expect(hubStats([], {}).avgPct).toBeNull();
  });

  it('recommends read-but-unpractised, then new, then weak, then oldest', () => {
    expect(recommendNext([], {}, {})).toBeNull();
    expect(recommendNext(lessons, {}, {})).toMatchObject({ entry: { id: 'a-found' }, reason: 'start' });
    expect(recommendNext(lessons, {}, { 'grammar/c-adv': 1 })).toMatchObject({ entry: { id: 'c-adv' }, reason: 'practise' });
    expect(recommendNext(lessons, best({ 'a-found': 0.9 }), {})).toMatchObject({ entry: { id: 'd-found' }, reason: 'continue' });
    const all = best({ 'a-found': 0.9, 'd-found': 0.6, 'b-inter': 0.95, 'c-adv': 0.85 });
    expect(recommendNext(lessons, all, {})).toMatchObject({ entry: { id: 'd-found' }, reason: 'improve' });
    const strong = best({ 'a-found': 0.9, 'd-found': 0.9, 'b-inter': 0.95, 'c-adv': 0.85 }, 10);
    expect(recommendNext(lessons, strong, {})).toMatchObject({ entry: { id: 'a-found' }, reason: 'refresh' });
  });

  it('writes friendly copy for every reason', () => {
    expect(recommendCopy('improve', 0.6)).toContain('60%');
    for (const r of ['start', 'practise', 'continue', 'refresh'] as const) expect(recommendCopy(r, null).length).toBeGreaterThan(5);
  });

  it('finds the next lesson not yet practised, wrapping round', () => {
    expect(nextLessonAfter(lessons, 'a-found', {})?.id).toBe('d-found');
    expect(nextLessonAfter(lessons, 'c-adv', best({ 'a-found': 1 }))?.id).toBe('d-found');
    expect(nextLessonAfter(lessons, 'a-found', best({ 'a-found': 1, 'd-found': 1, 'b-inter': 1, 'c-adv': 1 }))?.id).toBe('d-found');
    expect(nextLessonAfter([lessons[0] as GrammarEntry], 'b-inter', {})).toBeNull();
    expect(nextLessonAfter(lessons, 'missing', {})?.id).toBe('a-found');
  });

  it('groups by level and lists categories that have items', () => {
    expect(groupByLevel(lessons).map((g) => [g.level, g.entries.length])).toEqual([['foundation', 2], ['intermediate', 1], ['advanced', 1]]);
    expect(groupByLevel([lessons[2] as GrammarEntry]).map((g) => g.level)).toEqual(['advanced']);
    expect(categoryOptions(lessons)).toEqual([
      { value: 'tenses', label: 'Tenses', count: 2 },
      { value: 'clauses', label: 'Clauses', count: 1 },
      { value: 'punctuation', label: 'Punctuation', count: 1 },
    ]);
  });

  it('estimates minutes', () => {
    expect(practiseMinutes(0)).toBe(1);
    expect(practiseMinutes(14)).toBe(7);
    const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');
    expect(readingMinutes({ whyItMatters: words(360), sections: [], mistakes: [], ieltsUse: [] })).toBe(2);
    expect(readingMinutes({ whyItMatters: 'short', sections: [{ heading: 'h', body: '| a | b |' }], mistakes: [], ieltsUse: [] })).toBe(1);
  });
});

describe('mistake bank', () => {
  const items = [item('a'), item('b', 'clauses'), item('c'), item('d', 'punctuation'), item('e')];

  it('flattens packs without duplicates', () => {
    expect(flattenMistakes([{ items: [item('a'), item('b')] }, { items: [item('a'), item('c')] }]).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('filters by category and text, ignoring case and curly quotes', () => {
    expect(filterMistakes(items, 'tenses').map((i) => i.id)).toEqual(['a', 'c', 'e']);
    expect(filterMistakes(items, null, 'WHY D').map((i) => i.id)).toEqual(['d']);
    const quoted = { ...item('q'), why: 'It’s wrong' };
    expect(filterMistakes([quoted], null, "it's").length).toBe(1);
  });

  it('picks a seeded round, bringing back at most three earlier slips', () => {
    const many = Array.from({ length: 30 }, (_, i) => item(`m${i}`, i % 2 ? 'clauses' : 'tenses'));
    const r1 = pickRound(many, { seed: 7 });
    expect(r1).toHaveLength(10);
    expect(pickRound(many, { seed: 7 }).map((i) => i.id)).toEqual(r1.map((i) => i.id));
    expect(new Set(r1.map((i) => i.id)).size).toBe(10);
    const retry = new Set(['m1', 'm2', 'm3', 'm4', 'm5']);
    expect(pickRound(many, { seed: 3, retry }).filter((i) => retry.has(i.id))).toHaveLength(3);
    expect(pickRound(many, { seed: 1, category: 'clauses', count: 20 }).every((i) => i.category === 'clauses')).toBe(true);
    expect(pickRound(many, { seed: 1, category: 'clauses', count: 20 })).toHaveLength(15);
    expect(pickRound([], { seed: 1 })).toEqual([]);
  });

  it('pays a speed bonus only for fast, accurate rounds', () => {
    const limit = quizLimit(10);
    expect(limit).toBe(120);
    expect(speedBonus({ seconds: 60, correct: 9, total: 10 }, limit)).toBe(25);
    expect(speedBonus({ seconds: 0, correct: 10, total: 10 }, limit)).toBe(30);
    expect(speedBonus({ seconds: 119, correct: 7, total: 10 }, limit)).toBe(10);
    expect(speedBonus({ seconds: 60, correct: 6, total: 10 }, limit)).toBe(0);
    expect(speedBonus({ seconds: 121, correct: 10, total: 10 }, limit)).toBe(0);
    expect(speedBonus({ seconds: Number.NaN, correct: 10, total: 10 }, limit)).toBe(0);
    expect(speedBonus({ seconds: 10, correct: 0, total: 0 }, limit)).toBe(0);
  });
});

describe('mistakes log', () => {
  const log: LogEntry[] = [
    { key: 'grammar/mistakes#mistake-a', kind: 'grammar', refId: 'mistakes', resolved: false },
    { key: 'grammar/mistakes#mistake-b', kind: 'grammar', refId: 'mistakes', resolved: true },
    { key: 'grammar/articles#ex-1', kind: 'grammar', refId: 'articles', resolved: false },
    { key: 'reading/x#3', kind: 'reading', refId: 'x', resolved: false },
  ];

  it('finds open quick-fire slips and counts open grammar entries', () => {
    expect([...openMistakeIds(log)]).toEqual(['a']);
    expect(openGrammarMistakes(log)).toBe(2);
  });

  it('lists the open entries fixed in the main round', () => {
    const answers = [
      { exercise: { id: 'ex-1' }, round: 'main', correct: true },
      { exercise: { id: 'ex-2' }, round: 'main', correct: true },
      { exercise: { id: 'ex-1' }, round: 'review', correct: true },
    ];
    expect(fixedKeys(answers, { kind: 'grammar', refId: 'articles' }, log)).toEqual(['grammar/articles#ex-1']);
    expect(fixedKeys([{ exercise: { id: 'ex-1' }, round: 'main', correct: false }], { kind: 'grammar', refId: 'articles' }, log)).toEqual([]);
  });
});

describe('isNewBest', () => {
  it('celebrates beating the earlier best, not tying it', () => {
    expect(isNewBest(0.8, null)).toBe(true);
    expect(isNewBest(0.8, 0.7)).toBe(true);
    expect(isNewBest(0.8, 0.8)).toBe(false);
    expect(isNewBest(0.6, 0.9)).toBe(false);
    expect(isNewBest(0, null)).toBe(false);
  });
});
