import { describe, expect, it } from 'vitest';
import { BADGES, weekActivity, type BadgeDef } from '@/lib/gamification';
import { dayKey } from '@/lib/dates';
import type { Attempt, BadgeShelfGroup, BadgeShelfItem, BandEstimates, MistakeEntry } from '@/store';
import { badgeProgressText, badgeRoute, filterShelf, latestBadge, levelLadder, tierCounts } from './badges';
import { attemptScore, clockTime, formatCount, formatHours, kindSkill, modeLabel, mockOverall, pctTone, prettify, reopenRoute, tagLabel } from './format';
import { dayLabel, filterAttempts, groupByDay, kindCounts, parseKind, totals } from './history';
import { filterMistakes, groupMistakes, parseView, reopened, trickiestTags, withoutResolved } from './mistakes';
import { firstGoals, headline, heatDays, timeBySkill, weekStudy } from './overview';
import { mistakeTags, skillSummary, strongestWeakest, typeBreakdown, type TypeStat } from './skills';
import { parseTab, tabSearch } from './tabs';

const NOON = new Date(2026, 10, 27, 12, 0).getTime();
const DAY = 86_400_000;
let clock = NOON;

/** Each attempt is ten minutes older than the one before, so a list reads newest first like the store's. */
function att(over: Partial<Attempt> & Pick<Attempt, 'kind'>): Attempt {
  clock -= 10 * 60_000;
  return { id: `a${clock}`, refId: 'x', title: 'Untitled', at: clock, seconds: 600, xp: 20, ...over };
}

function mistake(over: Partial<MistakeEntry> & Pick<MistakeEntry, 'key' | 'kind'>): MistakeEntry {
  return { refId: 'x', title: 'Set', prompt: 'Q', given: 'A', expected: 'B', explanation: 'Because.', at: NOON, resolved: false, ...over };
}

const NO_BANDS: BandEstimates = { listening: null, reading: null, writing: null, speaking: null, overall: null };

describe('format', () => {
  it('maps the game kind to the games skill colour', () => {
    expect(kindSkill('game')).toBe('games');
    expect(kindSkill('reading')).toBe('reading');
  });

  it('names modes and tags in plain words', () => {
    expect(modeLabel('exam')).toBe('Timed');
    expect(modeLabel('task2')).toBe('Task 2');
    expect(modeLabel('some-new_mode')).toBe('Some new mode');
    expect(modeLabel('')).toBeNull();
    expect(modeLabel(undefined)).toBeNull();
    expect(tagLabel('true-false-not-given')).toBe('True / False / Not Given');
    expect(tagLabel('nouns-articles')).toBe('Nouns and articles');
    expect(tagLabel('tenses')).toBe('Tenses');
    expect(tagLabel('spelling')).toBe('Spelling');
    expect(tagLabel(undefined)).toBe('Other');
    expect(tagLabel('constructor')).toBe('Constructor');
    expect(prettify('  ')).toBe('');
  });

  it('reads a score as a band, a percentage, a flashcard run or a plain finish', () => {
    expect(attemptScore(att({ kind: 'writing', band: 6.5 }))).toEqual({ type: 'band', band: 6.5 });
    expect(attemptScore(att({ kind: 'reading', correct: 10, total: 13 }))).toMatchObject({ type: 'pct', correct: 10, total: 13 });
    expect(attemptScore(att({ kind: 'vocabulary', mode: 'review', correct: 8, total: 10 }))).toEqual({ type: 'cards', known: 8, total: 10 });
    expect(attemptScore(att({ kind: 'vocabulary', mode: 'quiz', correct: 8, total: 10 }))).toMatchObject({ type: 'pct', pct: 0.8 });
    expect(attemptScore(att({ kind: 'guide' }))).toEqual({ type: 'done' });
    expect(attemptScore(att({ kind: 'speaking', band: Number.NaN }))).toEqual({ type: 'done' });
  });

  it('works out a full mock test band from its four sections', () => {
    const full = att({ kind: 'mock', detail: { bands: { listening: 7, reading: 6.5, writing: 6, speaking: 6.5 } } });
    expect(mockOverall(full.detail)).toBe(6.5);
    expect(attemptScore(full)).toEqual({ type: 'band', band: 6.5 });
    expect(mockOverall({ bands: { listening: 7 } })).toBeNull();
    expect(mockOverall({ bands: 'nope' })).toBeNull();
    expect(mockOverall(undefined)).toBeNull();
  });

  it('colours percentages in four steps', () => {
    expect([0.95, 0.7, 0.45, 0.1].map(pctTone)).toEqual(['good', 'info', 'warn', 'bad']);
  });

  it('reopens mock tests on their result page and other items on their own screen', () => {
    expect(reopenRoute({ id: 'a1', kind: 'mock', refId: 'academic-1' })).toBe('/mock/result/a1');
    expect(reopenRoute({ id: 'a2', kind: 'reading', refId: 'ac-t01-p1' })).toBe('/reading/ac-t01-p1');
    expect(reopenRoute({ id: 'a3', kind: 'writing', refId: 't2-education-1' })).toBe('/writing/task2/t2-education-1');
    expect(reopenRoute({ id: 'a4', kind: 'game', refId: 'word-rain' })).toBe('/games/word-rain');
  });

  it('formats counts, clock times and hours', () => {
    expect(formatCount(12345.4)).toBe('12,345');
    expect(formatCount(Number.NaN)).toBe('0');
    expect(clockTime(new Date(2026, 0, 2, 9, 5).getTime())).toBe('09:05');
    expect(formatHours(5400)).toBe('1.5 h');
    expect(formatHours(13 * 3600 + 1200)).toBe('13 h');
  });
});

describe('history', () => {
  it('parses the skill filter safely', () => {
    expect(parseKind('reading')).toBe('reading');
    expect(parseKind('nonsense')).toBe('all');
    expect(parseKind(null)).toBe('all');
  });

  it('filters, counts and totals attempts', () => {
    clock = NOON;
    const list = [att({ kind: 'reading', xp: 30 }), att({ kind: 'listening' }), att({ kind: 'reading', seconds: 60 })];
    expect(filterAttempts(list, 'reading')).toHaveLength(2);
    expect(filterAttempts(list, 'all')).toHaveLength(3);
    expect(kindCounts(list)).toEqual([{ kind: 'listening', count: 1 }, { kind: 'reading', count: 2 }]);
    expect(totals(list)).toEqual({ count: 3, seconds: 1260, xp: 70 });
  });

  it('labels days as today, yesterday, a weekday or a date in another year', () => {
    expect(dayLabel('2026-11-27', '2026-11-27')).toBe('Today');
    expect(dayLabel('2026-11-26', '2026-11-27')).toBe('Yesterday');
    expect(dayLabel('2026-11-23', '2026-11-27')).toBe('Mon 23 Nov');
    expect(dayLabel('2025-03-14', '2026-11-27')).toBe('14 Mar 2025');
  });

  it('groups attempts by local day, keeping newest first', () => {
    const a = { ...att({ kind: 'reading' }), at: NOON };
    const b = { ...att({ kind: 'reading' }), at: NOON - 3_600_000 };
    const c = { ...att({ kind: 'grammar' }), at: NOON - DAY };
    const groups = groupByDay([a, b, c], dayKey(NOON));
    expect(groups.map((g) => [g.label, g.count])).toEqual([['Today', 2], ['Yesterday', 1]]);
    expect(groups[0]?.attempts.map((x) => x.id)).toEqual([a.id, b.id]);
    expect(groups[0]?.seconds).toBe(1200);
    expect(groupByDay([])).toEqual([]);
  });
});

describe('skills', () => {
  it('adds up question types from attempt detail and ignores junk', () => {
    clock = NOON;
    const list = [
      att({ kind: 'reading', detail: { byType: { 'true-false-not-given': { correct: 2, total: 5 }, 'matching-headings': { correct: 4, total: 4 } } } }),
      att({ kind: 'reading', detail: { byType: { 'true-false-not-given': { correct: 3, total: 5 }, broken: 'x', empty: { correct: 1, total: 0 } } } }),
      att({ kind: 'listening', detail: { byType: { 'form-completion': { correct: 9, total: 10 } } } }),
      att({ kind: 'mock', mode: 'reading', detail: { byType: { 'matching-headings': { correct: 1, total: 2 } } } }),
      att({ kind: 'reading', detail: { byType: [1, 2] } }),
    ];
    const stats = typeBreakdown(list, 'reading');
    expect(stats.map((s) => [s.type, s.correct, s.total])).toEqual([['matching-headings', 5, 6], ['true-false-not-given', 5, 10]]);
    expect(stats[1]?.label).toBe('True / False / Not Given');
  });

  it('never names the same type as both strongest and weakest', () => {
    const s = (type: string, pct: number, total = 5): TypeStat => ({ type, label: type, correct: Math.round(pct * total), total, pct });
    expect(strongestWeakest([s('a', 0.9), s('b', 0.4), s('c', 0.7)])).toMatchObject({ strongest: { type: 'a' }, weakest: { type: 'b' } });
    expect(strongestWeakest([s('a', 0.8)])).toEqual({ strongest: s('a', 0.8), weakest: null });
    expect(strongestWeakest([s('a', 0.3)])).toEqual({ strongest: null, weakest: s('a', 0.3) });
    expect(strongestWeakest([s('a', 0.6), s('b', 0.6)]).weakest).toBeNull();
    expect(strongestWeakest([s('a', 1, 2)])).toEqual({ strongest: null, weakest: null });
  });

  it('ranks the mistakes log tags for one skill', () => {
    const tags = mistakeTags([
      mistake({ key: '1', kind: 'reading', tag: 'true-false-not-given' }),
      mistake({ key: '2', kind: 'reading', tag: 'true-false-not-given', resolved: true }),
      mistake({ key: '3', kind: 'reading', tag: 'matching-headings' }),
      mistake({ key: '4', kind: 'reading', tag: 'matching-headings' }),
      mistake({ key: '5', kind: 'listening', tag: 'map-labelling' }),
      mistake({ key: '6', kind: 'reading' }),
    ], 'reading');
    expect(tags.map((t) => [t.tag, t.open, t.total])).toEqual([['matching-headings', 2, 2], ['true-false-not-given', 1, 2]]);
  });

  it('summarises a band skill with an oldest-first trend', () => {
    clock = NOON;
    const list = [att({ kind: 'writing', band: 7, refId: 't2-education-1' }), att({ kind: 'writing', band: 6, refId: 't1-bar-1' }), att({ kind: 'reading', correct: 9, total: 13 })];
    const sum = skillSummary(list, 'writing', 'academic', { ...NO_BANDS, writing: 6.5 });
    expect(sum).toMatchObject({ attempts: 2, seconds: 1200, avgBand: 6.5, band: 6.5, trendKind: 'band', avgPct: null });
    expect(sum.trend.map((p) => p.value)).toEqual([6, 7]);
    expect(sum.lastAt).toBe(list[0]?.at);
  });

  it('summarises a percentage skill and leaves flashcard runs out of the score', () => {
    clock = NOON;
    const list = [att({ kind: 'vocabulary', mode: 'quiz', correct: 9, total: 10 }), att({ kind: 'vocabulary', mode: 'review', correct: 2, total: 20 }), att({ kind: 'vocabulary', mode: 'quiz', correct: 5, total: 10 })];
    const sum = skillSummary(list, 'vocabulary', 'academic', NO_BANDS);
    expect(sum.attempts).toBe(3);
    expect(sum.avgPct).toBeCloseTo(0.7);
    expect(sum.bestPct).toBeCloseTo(0.9);
    expect(sum.trend.map((p) => p.value)).toEqual([50, 90]);
    expect(sum.band).toBeNull();
  });

  it('draws mock trends from full-test bands', () => {
    clock = NOON;
    const list = [att({ kind: 'mock', detail: { bands: { listening: 7, reading: 7, writing: 6, speaking: 6 } } }), att({ kind: 'mock', band: 6 }), att({ kind: 'mock' })];
    const sum = skillSummary(list, 'mock', 'academic', NO_BANDS);
    expect(sum.trend.map((p) => p.value)).toEqual([6, 6.5]);
    expect(sum.attempts).toBe(3);
  });

  it('copes with an empty history', () => {
    const sum = skillSummary([], 'listening', 'general', NO_BANDS);
    expect(sum).toMatchObject({ attempts: 0, seconds: 0, lastAt: null, avgPct: null, bestPct: null, avgBand: null, trend: [] });
  });
});

describe('mistakes', () => {
  const log = [
    mistake({ key: 'r1', kind: 'reading', tag: 'true-false-not-given' }),
    mistake({ key: 'r2', kind: 'reading', tag: 'true-false-not-given' }),
    mistake({ key: 'r3', kind: 'reading', tag: 'matching-headings', resolved: true }),
    mistake({ key: 'r4', kind: 'reading' }),
    mistake({ key: 'g1', kind: 'grammar', tag: 'tenses' }),
    mistake({ key: 'l1', kind: 'listening', tag: 'map-labelling' }),
  ];

  it('parses the view and filters by state and skill', () => {
    expect(parseView('resolved')).toBe('resolved');
    expect(parseView('junk')).toBe('open');
    expect(filterMistakes(log, 'open', 'all')).toHaveLength(5);
    expect(filterMistakes(log, 'resolved', 'all').map((m) => m.key)).toEqual(['r3']);
    expect(filterMistakes(log, 'all', 'reading')).toHaveLength(4);
    expect(filterMistakes(log, 'open', 'grammar').map((m) => m.key)).toEqual(['g1']);
  });

  it('groups by skill then tag, with untagged entries last', () => {
    const groups = groupMistakes(log);
    expect(groups.map((g) => [g.kind, g.count])).toEqual([['reading', 4], ['listening', 1], ['grammar', 1]]);
    expect(groups[0]?.tags.map((t) => [t.label, t.items.length])).toEqual([['True / False / Not Given', 2], ['Matching headings', 1], ['Other', 1]]);
    expect(groupMistakes([])).toEqual([]);
  });

  it('ranks the trickiest tags by open mistakes', () => {
    expect(trickiestTags(log, 2).map((t) => [t.label, t.open])).toEqual([['True / False / Not Given', 2], ['Tenses', 1]]);
    expect(trickiestTags([mistake({ key: 'x', kind: 'reading', tag: 'a', resolved: true })])).toEqual([]);
  });

  it('clears resolved entries and reopens one', () => {
    expect(withoutResolved(log).map((m) => m.key)).not.toContain('r3');
    const again = reopened(log, 'r3');
    expect(again.find((m) => m.key === 'r3')?.resolved).toBe(false);
    expect(reopened(log, 'r1')).toEqual(log);
  });
});

describe('overview', () => {
  const today = '2026-11-25'; // a Wednesday

  it('turns the week into bars against the daily goal', () => {
    const week = weekActivity({ '2026-11-23': { xp: 30, seconds: 1200, activities: 2 }, '2026-11-24': { xp: 5, seconds: 300, activities: 1 }, '2026-11-25': { xp: 1, seconds: 5000, activities: 4 } }, today);
    const w = weekStudy(week, 20);
    expect(w.bars.map((b) => b.minutes)).toEqual([20, 5, 83, 0, 0, 0, 0]);
    expect(w.bars.map((b) => b.height)).toEqual([0.5, 0.125, 1, 0, 0, 0, 0]);
    expect(w.bars.map((b) => b.met)).toEqual([true, false, true, false, false, false, false]);
    expect(w).toMatchObject({ minutes: 108, goal: 140, activeDays: 3, goalDays: 2 });
    expect(w.pct).toBeCloseTo(108 / 140);
    expect(w.bars[2]?.isToday).toBe(true);
    expect(w.bars[3]?.isFuture).toBe(true);
    expect(weekStudy(week, Number.NaN).goal).toBe(70);
  });

  it('builds the headline counters from counters and the day log', () => {
    const h = headline({ answers: 120, correct: 90, 'vocab.learned': 34, 'writing.sets': 3, 'writing.words': 800, seconds: 600 }, { a: { xp: 1, seconds: 1800, activities: 1 }, b: { xp: 1, seconds: 1200, activities: 1 } });
    expect(h).toEqual({ answers: 120, correct: 90, accuracy: 0.75, wordsLearned: 34, essays: 3, wordsWritten: 800, minutes: 50, activeDays: 2 });
    expect(headline({}, {}).accuracy).toBeNull();
    expect(headline({ answers: 2, correct: 5 }, {}).correct).toBe(2);
  });

  it('gives the calendar minutes, with at least one for a short active day', () => {
    expect(heatDays({ a: { xp: 0, seconds: 1500, activities: 1 }, b: { xp: 3, seconds: 10, activities: 0 }, c: { xp: 0, seconds: 0, activities: 0 } })).toEqual({ a: 25, b: 1 });
  });

  it('ranks time per skill', () => {
    const stat = (minutes: number) => ({ attempts: 1, minutes, avgPct: null, lastAt: null });
    const rows = timeBySkill({ listening: stat(10), reading: stat(40), writing: stat(0), speaking: stat(5), vocabulary: stat(0), grammar: stat(0), mock: stat(0), game: stat(2), guide: stat(0) });
    expect(rows).toEqual([{ kind: 'reading', minutes: 40 }, { kind: 'listening', minutes: 10 }, { kind: 'speaking', minutes: 5 }, { kind: 'game', minutes: 2 }]);
  });

  it('sets four first goals and ticks them off', () => {
    const fresh = firstGoals({ activities: 0, todayMinutes: 0, dailyGoalMin: 10, bands: NO_BANDS, tried: [], bestStreak: 0, nextSkillRoute: '/listening' });
    expect(fresh.map((g) => g.id)).toEqual(['first', 'goal', 'skills', 'streak']);
    expect(fresh.every((g) => !g.done)).toBe(true);
    expect(fresh[1]?.title).toBe('Practise for 10 minutes in one day');
    expect(fresh[2]?.to).toBe('/listening');
    const busy = firstGoals({ activities: 5, todayMinutes: 25, dailyGoalMin: 10, bands: { ...NO_BANDS, writing: 6 }, tried: ['listening', 'reading', 'speaking'], bestStreak: 4, nextSkillRoute: '/writing' });
    expect(busy.every((g) => g.done)).toBe(true);
    expect(busy[1]?.value).toBe(10);
  });
});

describe('badges', () => {
  const def = (id: string): BadgeDef => {
    const badge = BADGES.find((b) => b.id === id);
    if (!badge) throw new Error(`missing badge ${id}`);
    return badge;
  };
  const item = (id: string, value: number, target: number, earnedAt: number | null = null): BadgeShelfItem => ({ badge: def(id), earnedAt, value, target, pct: target > 0 ? value / target : 0 });

  it('words progress for each kind of badge', () => {
    expect(badgeProgressText(item('time-5h', 3 * 3600 + 1800, 5 * 3600))).toBe('3.5 of 5 hours');
    expect(badgeProgressText(item('band-7', 6.5, 7))).toBe('Band 6.5 of 7.0');
    expect(badgeProgressText(item('band-7', 0, 7))).toBe('No band estimate yet');
    expect(badgeProgressText(item('level-5', 3, 5))).toBe('Level 3 of 5');
    expect(badgeProgressText(item('streak-7', 2, 7))).toBe('2 of 7 days');
    expect(badgeProgressText(item('xp-2000', 1240, 2000))).toBe('1,240 of 2,000 XP');
    expect(badgeProgressText(item('reading-10', 4, 10))).toBe('4 of 10');
    expect(badgeProgressText(item('early-bird', 0, 1))).toBe('Not yet');
    expect(badgeProgressText(item('reading-10', 10, 10, NOON))).toBe('Earned');
  });

  it('sends every group to a real route', () => {
    for (const badge of BADGES) expect(badgeRoute(badge.group)).toMatch(/^\//);
    expect(badgeRoute('reading')).toBe('/reading');
  });

  it('tallies tiers, filters the shelf and finds the latest badge', () => {
    const groups: BadgeShelfGroup[] = [
      { group: 'reading', title: 'Reading', earned: 1, items: [item('reading-1', 1, 1, NOON - DAY), item('reading-10', 3, 10)] },
      { group: 'streak', title: 'Streaks', earned: 1, items: [item('streak-3', 1, 1, NOON)] },
    ];
    const tiers = tierCounts(groups);
    expect(tiers.bronze).toEqual({ earned: 2, total: 2 });
    expect(tiers.silver).toEqual({ earned: 0, total: 1 });
    expect(tiers.diamond).toEqual({ earned: 0, total: 0 });
    expect(filterShelf(groups, 'locked').map((g) => g.items.length)).toEqual([1]);
    expect(filterShelf(groups, 'earned').map((g) => g.group)).toEqual(['reading', 'streak']);
    expect(filterShelf(groups, 'all')).toHaveLength(2);
    expect(latestBadge(groups)?.badge.id).toBe('streak-3');
    expect(latestBadge([])).toBeNull();
  });

  it('places the learner on the level ladder', () => {
    const ladder = levelLadder(300); // level 3 starts at 250, level 4 at 450
    expect(ladder).toHaveLength(20);
    expect(ladder.slice(0, 4).map((r) => r.state)).toEqual(['reached', 'reached', 'current', 'ahead']);
    expect(ladder[2]?.progress).toBeCloseTo(0.25);
    expect(ladder[19]).toMatchObject({ title: 'Cloud Nine', state: 'ahead', progress: 0 });
    expect(levelLadder(0)[0]?.state).toBe('current');
  });
});

describe('tabs', () => {
  it('parses tabs and builds search strings', () => {
    expect(parseTab('mistakes')).toBe('mistakes');
    expect(parseTab('BADGES')).toBe('achievements');
    expect(parseTab('toString')).toBe('overview');
    expect(parseTab(null)).toBe('overview');
    expect(tabSearch('overview')).toBe('');
    expect(tabSearch('history', { skill: 'reading', empty: '' })).toBe('?tab=history&skill=reading');
  });
});
