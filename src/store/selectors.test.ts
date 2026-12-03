import { describe, expect, it } from 'vitest';
import type { Manifest } from '@/content/manifest';
import manifestJson from '@/content/generated/manifest.json';
import { catalogueItem, itemTitle } from './catalogue';
import {
  attemptKey, attemptPct, badgeBand, bandTrend, continueSuggestions, estimateBands, findAttempt, focusSkill, mistakeSummary, recentAttempts, routeFor,
  skillGaps, skillStats, splitKey, todaysAttempts, writingTask,
  type Attempt, type MistakeEntry, type ProgressData,
} from './progress';

const manifest = manifestJson as unknown as Manifest;

let clock = new Date(2026, 10, 27, 12, 0).getTime();

/** Build an attempt; each one is a minute older than the one before, so a list reads newest first. */
function att(over: Partial<Attempt> & Pick<Attempt, 'kind'>): Attempt {
  clock -= 60_000;
  return { id: `a${clock}`, refId: 'x', title: 'Untitled', at: clock, seconds: 60, xp: 10, ...over };
}

const scored = (kind: Attempt['kind'], correct: number, total: number, over: Partial<Attempt> = {}) => att({ kind, correct, total, ...over });

describe('skillStats', () => {
  it('returns a row for every kind, even with no attempts', () => {
    const stats = skillStats([]);
    expect(Object.keys(stats).sort()).toEqual(['game', 'grammar', 'guide', 'listening', 'mock', 'reading', 'speaking', 'vocabulary', 'writing']);
    expect(stats.reading).toEqual({ attempts: 0, minutes: 0, avgPct: null, lastAt: null });
  });

  it('adds up attempts, minutes, average score and last time', () => {
    const newest = scored('reading', 9, 10, { seconds: 600 });
    const attempts = [newest, scored('reading', 5, 10, { seconds: 330 }), att({ kind: 'writing', seconds: 2400, band: 6 }), scored('listening', 4, 8, { seconds: 45 })];
    const stats = skillStats(attempts);
    expect(stats.reading).toEqual({ attempts: 2, minutes: 16, avgPct: 0.7, lastAt: newest.at });
    expect(stats.writing).toEqual({ attempts: 1, minutes: 40, avgPct: null, lastAt: attempts[2]?.at });
    expect(stats.listening).toMatchObject({ attempts: 1, minutes: 1, avgPct: 0.5 });
    expect(stats.grammar.attempts).toBe(0);
  });
});

describe('estimateBands', () => {
  it('has nothing to say without data', () => {
    expect(estimateBands([], 'academic')).toEqual({ listening: null, reading: null, writing: null, speaking: null, overall: null });
  });

  it('pools the recent Listening and Reading sets and converts them', () => {
    const attempts = [scored('listening', 9, 10), scored('listening', 6, 10), scored('reading', 10, 13), scored('reading', 9, 13)];
    const bands = estimateBands(attempts, 'academic');
    expect(bands.listening).toBe(7); // 15 of 20 -> 30 of 40
    expect(bands.reading).toBe(6.5); // 19 of 26 -> 29 of 40
    expect(bands.writing).toBeNull();
    expect(bands.overall).toBeNull();
  });

  it('uses the General Training table for General Training learners', () => {
    const attempts = [scored('reading', 30, 40)];
    expect(estimateBands(attempts, 'academic').reading).toBe(7);
    expect(estimateBands(attempts, 'general').reading).toBe(6);
  });

  it('only looks at the last five marked sets', () => {
    const recent = Array.from({ length: 5 }, () => scored('listening', 36, 40));
    const old = Array.from({ length: 6 }, () => scored('listening', 4, 40));
    expect(estimateBands([...recent, ...old], 'academic').listening).toBe(8);
    expect(estimateBands([...recent.slice(0, 4), ...old], 'academic').listening).toBe(7); // 148 of 200 -> 30 of 40: one weak set pulls it down
  });

  it('ignores unmarked attempts and other kinds', () => {
    const attempts = [att({ kind: 'listening' }), scored('grammar', 10, 10), scored('vocabulary', 10, 10), scored('listening', 20, 40)];
    expect(estimateBands(attempts, 'academic').listening).toBe(5.5);
    expect(estimateBands(attempts, 'academic').reading).toBeNull();
  });

  it('averages the latest self-assessed Speaking bands', () => {
    const attempts = [att({ kind: 'speaking', band: 7 }), att({ kind: 'speaking', band: 6.5 }), att({ kind: 'speaking' }), att({ kind: 'speaking', band: 6 }), att({ kind: 'speaking', band: 3 })];
    expect(estimateBands(attempts, 'academic').speaking).toBe(6.5); // mean of 7, 6.5 and 6
  });

  it('gives Task 2 double weight in Writing when both tasks have been assessed', () => {
    const both = [att({ kind: 'writing', refId: 'task2/w1', band: 6 }), att({ kind: 'writing', refId: 'task1/c1', band: 7.5 })];
    expect(estimateBands(both, 'academic').writing).toBe(6.5); // (7.5 + 2 x 6) / 3
    const byMode = [att({ kind: 'writing', mode: 'letter', band: 7.5 }), att({ kind: 'writing', mode: 'essay', band: 6 })];
    expect(estimateBands(byMode, 'general').writing).toBe(6.5);
    const onlyTask1 = [att({ kind: 'writing', refId: 'task1/c1', band: 7 }), att({ kind: 'writing', refId: 'task1/c2', band: 6 })];
    expect(estimateBands(onlyTask1, 'academic').writing).toBe(6.5);
  });

  it('gives an overall band once all four skills are known', () => {
    const attempts = [scored('listening', 30, 40), scored('reading', 30, 40), att({ kind: 'writing', band: 6 }), att({ kind: 'speaking', band: 6.5 })];
    expect(estimateBands(attempts, 'academic')).toEqual({ listening: 7, reading: 7, writing: 6, speaking: 6.5, overall: 6.5 }); // mean 6.625
    expect(estimateBands(attempts.slice(0, 3), 'academic').overall).toBeNull();
  });

  it('reads mock tests: single sections by mode, full tests by detail.bands', () => {
    const section = [scored('mock', 35, 40, { mode: 'listening' })];
    expect(estimateBands(section, 'academic').listening).toBe(8);
    const full = [att({ kind: 'mock', refId: 'academic-1', band: 7, detail: { bands: { listening: 7.5, reading: 7, writing: 6.5, speaking: 7 } } })];
    expect(estimateBands(full, 'academic')).toEqual({ listening: 7.5, reading: 7, writing: 6.5, speaking: 7, overall: 7 });
    expect(estimateBands(full, 'general').reading).toBe(7);
  });

  it('feeds the band badges only with solid evidence', () => {
    expect(badgeBand([scored('listening', 10, 10)], 'academic')).toBeNull(); // one short lucky set
    expect(badgeBand([scored('listening', 31, 40), scored('listening', 31, 40), scored('listening', 31, 40)], 'academic')).toBe(7);
    const all = [scored('listening', 36, 40), scored('reading', 36, 40), att({ kind: 'writing', band: 8 }), att({ kind: 'speaking', band: 8 })];
    expect(badgeBand(all, 'academic')).toBe(8);
  });
});

describe('bandTrend', () => {
  it('lists bands oldest first for charts', () => {
    const attempts = [scored('reading', 35, 40, { title: 'Third' }), scored('listening', 10, 40), scored('reading', 30, 40, { title: 'Second' }), att({ kind: 'reading' }), scored('reading', 23, 40, { title: 'First' })];
    const trend = bandTrend(attempts, 'reading', 'academic');
    expect(trend.map((p) => p.band)).toEqual([6, 7, 8]);
    expect(trend.map((p) => p.title)).toEqual(['First', 'Second', 'Third']);
    expect(trend[0]?.at).toBeLessThan(trend[2]?.at ?? 0);
    expect(bandTrend(attempts, 'reading', 'general').map((p) => p.band)).toEqual([5, 6, 7]);
  });

  it('uses self-assessed bands for Writing and Speaking', () => {
    const attempts = [att({ kind: 'speaking', band: 7 }), att({ kind: 'speaking' }), att({ kind: 'speaking', band: 6 }), att({ kind: 'mock', detail: { bands: { speaking: 5.5 } } })];
    expect(bandTrend(attempts, 'speaking', 'academic').map((p) => p.band)).toEqual([5.5, 6, 7]);
    expect(bandTrend([], 'writing', 'academic')).toEqual([]);
  });
});

describe('recent and today', () => {
  const attempts = [scored('reading', 1, 2, { id: 'r2' }), scored('grammar', 1, 2, { id: 'g1' }), scored('reading', 1, 2, { id: 'r1' }), scored('listening', 1, 2, { id: 'l1' })];

  it('takes the newest attempts, optionally for one kind', () => {
    expect(recentAttempts(attempts, 2).map((a) => a.id)).toEqual(['r2', 'g1']);
    expect(recentAttempts(attempts).map((a) => a.id)).toEqual(['r2', 'g1', 'r1', 'l1']);
    expect(recentAttempts(attempts, 5, 'reading').map((a) => a.id)).toEqual(['r2', 'r1']);
    expect(recentAttempts(attempts, 0)).toEqual([]);
    expect(recentAttempts([], 3)).toEqual([]);
  });

  it('filters by local day', () => {
    const today = new Date(2026, 5, 10, 8, 0).getTime();
    const lateYesterday = new Date(2026, 5, 9, 23, 59).getTime();
    const list = [att({ kind: 'reading', at: today, id: 'today' }), att({ kind: 'reading', at: lateYesterday, id: 'yesterday' })];
    expect(todaysAttempts(list, '2026-06-10').map((a) => a.id)).toEqual(['today']);
    expect(todaysAttempts(list, '2026-06-09').map((a) => a.id)).toEqual(['yesterday']);
    expect(todaysAttempts(list, '2026-06-11')).toEqual([]);
  });
});

describe('keys and routes', () => {
  it('builds and splits keys', () => {
    expect(attemptKey({ kind: 'reading', refId: 'ac-t01-p1' })).toBe('reading/ac-t01-p1');
    expect(splitKey('reading/ac-t01-p1')).toEqual({ kind: 'reading', refId: 'ac-t01-p1' });
    expect(splitKey('writing/task2/w1')).toEqual({ kind: 'writing', refId: 'task2/w1' });
    expect(splitKey('path/step-3')).toEqual({ kind: null, refId: 'path/step-3' });
    expect(splitKey('grammar')).toEqual({ kind: 'grammar', refId: '' });
  });

  it('scores attempts as fractions', () => {
    expect(attemptPct({ correct: 3, total: 4 })).toBe(0.75);
    expect(attemptPct({ correct: 9, total: 4 })).toBe(1);
    expect(attemptPct({ correct: 3 })).toBeNull();
    expect(attemptPct({ correct: 0, total: 0 })).toBeNull();
    expect(attemptPct({})).toBeNull();
  });

  it('maps items to routes from the route table', () => {
    expect(routeFor('reading', 'ac-t01-p1')).toBe('/reading/ac-t01-p1');
    expect(routeFor('listening', 't01-p2')).toBe('/listening/t01-p2');
    expect(routeFor('grammar', 'present-perfect')).toBe('/grammar/present-perfect');
    expect(routeFor('mock', 'academic-1')).toBe('/mock/academic-1');
    expect(routeFor('writing', 'task2/w1')).toBe('/writing/task2/w1');
    expect(routeFor('writing', 'w1')).toBe('/writing');
    expect(routeFor('speaking', 'cue/c1')).toBe('/speaking/cue/c1');
    expect(routeFor('speaking', 'simulator')).toBe('/speaking/simulator');
    expect(routeFor('speaking', 'free-talk')).toBe('/speaking');
    expect(routeFor('vocabulary', 'deck/core')).toBe('/vocabulary/deck/core');
    expect(routeFor('vocabulary', 'core')).toBe('/vocabulary');
    expect(routeFor('vocabulary', 'review')).toBe('/vocabulary/review');
    expect(routeFor('grammar', 'mistakes')).toBe('/grammar/mistakes');
    expect(routeFor('game', 'word-match')).toBe('/games/word-match');
    expect(routeFor('guide', 'overview-format')).toBe('/guide/article/overview-format');
    expect(routeFor('guide', 'faq')).toBe('/guide/faq');
    expect(routeFor('guide', '')).toBe('/guide');
    expect(routeFor('reading', '')).toBe('/reading');
    expect(routeFor(null, 'anything')).toBe('/');
  });

  it('routes plain content ids through the content bank, then by the shape of the id', () => {
    const [task2] = manifest.task2;
    const [letter] = manifest.letters;
    const [cue] = manifest.cueCards;
    const [part1] = manifest.part1;
    const [deck] = manifest.vocabDecks;
    if (task2) expect(routeFor('writing', task2.id)).toBe(`/writing/task2/${task2.id}`);
    if (letter) expect(routeFor('writing', letter.id)).toBe(`/writing/letter/${letter.id}`);
    if (cue) expect(routeFor('speaking', cue.id)).toBe(`/speaking/cue/${cue.id}`);
    if (part1) expect(routeFor('speaking', part1.id)).toBe(`/speaking/part1/${part1.id}`);
    if (deck) expect(routeFor('vocabulary', deck.id)).toBe(`/vocabulary/deck/${deck.id}`);
    // Not in the bank (yet), but shaped like the bank's ids.
    expect(routeFor('writing', 't2-future-99')).toBe('/writing/task2/t2-future-99');
    expect(routeFor('writing', 't1-map-99')).toBe('/writing/task1/t1-map-99');
    expect(routeFor('writing', 'lt-informal-9-9')).toBe('/writing/letter/lt-informal-9-9');
    expect(routeFor('speaking', 'cc-place-9-9')).toBe('/speaking/cue/cc-place-9-9');
    expect(routeFor('speaking', 'p1-hobbies-9')).toBe('/speaking/part1/p1-hobbies-9');
  });

  it('knows titles and sections from the content bank', () => {
    const [reading] = manifest.reading;
    const [mock] = manifest.mockTests;
    if (reading) {
      expect(itemTitle('reading', reading.id)).toBe(reading.title);
      expect(catalogueItem('reading', `practice/${reading.id}`)?.id).toBe(reading.id);
      expect(itemTitle('listening', reading.id)).toBe(''); // the kind has to match
    }
    if (mock) expect(itemTitle('mock', mock.id)).toMatch(/^(Academic|General Training) mock test \d+$/);
    expect(catalogueItem('game', 'anything')).toBeUndefined();
    expect(catalogueItem(null, 'x')).toBeUndefined();
    expect(itemTitle('reading', 'no-such-set')).toBe('');
  });

  it('tells Writing tasks apart by mode, content bank or id', () => {
    expect(writingTask({ refId: 'w1', mode: 'task2' })).toBe(2);
    expect(writingTask({ refId: 't2-x', mode: 'letter' })).toBe(1); // mode wins
    expect(writingTask({ refId: 't2-education-1' })).toBe(2);
    expect(writingTask({ refId: 'lt-formal-1-1' })).toBe(1);
    expect(writingTask({ refId: 't1-bar-1' })).toBe(1);
    expect(writingTask({ refId: 'task2/w1' })).toBe(2);
    expect(writingTask({ refId: 'free-writing' })).toBeNull();
  });
});

describe('findAttempt, mistakeSummary and focus', () => {
  it('finds an attempt by id', () => {
    const list = [scored('mock', 30, 40, { id: 'm1' }), scored('reading', 3, 4, { id: 'r1' })];
    expect(findAttempt(list, 'r1')?.kind).toBe('reading');
    expect(findAttempt(list, 'nope')).toBeUndefined();
  });

  it('summarises the mistakes log by skill and by tag', () => {
    const m = (kind: MistakeEntry['kind'], tag: string | undefined, resolved: boolean, key: string): MistakeEntry => ({
      key, kind, refId: 'x', title: 'T', prompt: 'p', given: 'g', expected: 'e', explanation: '', at: 1, resolved, ...(tag ? { tag } : {}),
    });
    const summary = mistakeSummary([
      m('reading', 'tfng', false, 'a'), m('reading', 'tfng', false, 'b'), m('reading', 'matching-headings', true, 'c'),
      m('grammar', 'articles', false, 'd'), m('listening', undefined, true, 'e'),
    ]);
    expect(summary).toMatchObject({ total: 5, open: 3, resolved: 2 });
    expect(summary.byKind).toEqual([{ kind: 'reading', open: 2, total: 3 }, { kind: 'grammar', open: 1, total: 1 }, { kind: 'listening', open: 0, total: 1 }]);
    expect(summary.byTag.map((t) => t.tag)).toEqual(['tfng', 'articles', 'matching-headings']);
    expect(mistakeSummary([])).toEqual({ total: 0, open: 0, resolved: 0, byKind: [], byTag: [] });
  });

  it('ranks skills by distance from the target and picks one to focus on', () => {
    const bands = { listening: 7, reading: 6, writing: 5.5, speaking: null, overall: null };
    expect(skillGaps(bands, 7).map((g) => `${g.skill}:${g.gap}`)).toEqual(['writing:1.5', 'reading:1', 'listening:0', 'speaking:null']);
    expect(focusSkill(bands, 7)).toBe('speaking'); // measure every skill first
    expect(focusSkill({ ...bands, speaking: 6.5 }, 7)).toBe('writing');
    expect(focusSkill({ listening: 8, reading: 7.5, writing: 8, speaking: 8, overall: 8 }, 7)).toBe('reading'); // all above target: lowest band
    expect(focusSkill({ listening: null, reading: null, writing: null, speaking: null, overall: null }, 7)).toBe('listening');
  });
});

describe('continueSuggestions', () => {
  const empty: Pick<ProgressData, 'attempts' | 'best' | 'drafts' | 'inProgress'> = { attempts: [], best: {}, drafts: {}, inProgress: {} };

  it('offers nothing to a new learner', () => {
    expect(continueSuggestions(empty)).toEqual([]);
  });

  it('puts half-finished sets first, then drafts, then weak scores', () => {
    const data = {
      attempts: [scored('reading', 5, 13, { refId: 'ac-t01-p1', title: 'The history of tea' }), scored('grammar', 9, 10, { refId: 'articles', title: 'Articles' })],
      best: { 'reading/ac-t01-p1': { pct: 5 / 13, at: 300, count: 1 }, 'grammar/articles': { pct: 0.9, at: 400, count: 1 }, 'writing/task2/w9': { pct: 0.3, at: 500, count: 1 } },
      drafts: { 'writing/task2/w1': { text: 'Some people think that cities', at: 200 }, 'writing/task1/c1': { text: '   ', at: 900 } },
      inProgress: { 'listening/t01-p1': { answers: { 1: 'A', 2: '', 3: 'C' }, elapsed: 120, at: 100 }, 'reading/ac-t02-p1': { answers: {}, elapsed: 5, at: 150 } },
    };
    const list = continueSuggestions(data);
    expect(list.map((s) => `${s.reason}:${s.key}`)).toEqual(['resume:reading/ac-t02-p1', 'resume:listening/t01-p1', 'draft:writing/task2/w1', 'retry:reading/ac-t01-p1']);
    expect(list[1]).toMatchObject({ kind: 'listening', refId: 't01-p1', route: '/listening/t01-p1', note: '2 answered', title: '', at: 100 });
    expect(list[2]).toMatchObject({ kind: 'writing', route: '/writing/task2/w1', note: '5 words so far' });
    expect(list[3]).toMatchObject({ title: 'The history of tea', note: 'Best 38%', route: '/reading/ac-t01-p1' });
  });

  it('names items never finished from the content bank', () => {
    const set = manifest.listening[0];
    if (!set) return;
    const list = continueSuggestions({ ...empty, inProgress: { [`listening/${set.id}`]: { answers: { 1: 'A' }, elapsed: 30, at: 5 } } });
    expect(list[0]).toMatchObject({ title: set.title, route: `/listening/${set.id}`, note: '1 answered' });
  });

  it('does not offer a self-rated flashcard run as a score to retry', () => {
    const flashcards = att({ kind: 'vocabulary', refId: 'topic-education', mode: 'review', correct: 3, total: 10 });
    const data = { ...empty, attempts: [flashcards], best: { 'vocabulary/topic-education': { pct: 0.3, at: flashcards.at, count: 1 } } };
    expect(continueSuggestions(data)).toEqual([]);
    // A marked quiz on the same deck is a real score, so a weak one is still worth another go.
    const quiz = att({ kind: 'vocabulary', refId: 'topic-education', mode: 'quiz', correct: 4, total: 10 });
    const both = { ...data, attempts: [flashcards, quiz], best: { 'vocabulary/topic-education': { pct: 0.4, at: flashcards.at, count: 2 } } };
    expect(continueSuggestions(both)).toEqual([expect.objectContaining({ reason: 'retry', note: 'Best 40%', route: '/vocabulary/deck/topic-education' })]);
  });

  it('respects the limit and never repeats an item', () => {
    const data = {
      ...empty,
      best: { 'reading/a': { pct: 0.2, at: 10, count: 2 }, 'reading/b': { pct: 0.1, at: 20, count: 1 }, 'reading/c': { pct: 0.59, at: 30, count: 1 }, 'reading/d': { pct: 0.6, at: 40, count: 1 } },
      inProgress: { 'reading/a': { answers: { 1: 'x' }, elapsed: 1, at: 5 } },
    };
    expect(continueSuggestions(data).map((s) => s.key)).toEqual(['reading/a', 'reading/c', 'reading/b']);
    expect(continueSuggestions(data, 2).map((s) => s.key)).toEqual(['reading/a', 'reading/c']);
    expect(continueSuggestions(data, 1)[0]?.reason).toBe('resume');
  });
});
