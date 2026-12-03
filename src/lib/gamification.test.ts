import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  ACTIVITY_KINDS, BADGE_GROUPS, BADGES, QUEST_POOL_SIZE, STREAK_RULES, XP_RULES, activityHeatmap, addCounters, badgeById, badgePct, countersFor, dailyQuests, goalToday, isFlashcardSession,
  isPerfect, levelFor, LEVELS, lifetimeTotals, metricValue, newBadges, nextStreak, questProgress, rollStreak, streakStatus, tallyAttempts, weekActivity, xpFor,
  type BadgeContext, type BadgeGlyph, type Streak,
} from './gamification';

const GLYPHS: BadgeGlyph[] = [
  'flame', 'star', 'book', 'headphones', 'pen', 'mic', 'cards', 'puzzle', 'trophy', 'rocket', 'sun', 'moon', 'target', 'crown', 'bolt', 'medal', 'compass',
  'mountain', 'heart', 'clock', 'gamepad', 'shield', 'sparkles', 'calendar', 'graduation',
];

const ctx = (over: Partial<BadgeContext> = {}): BadgeContext => ({ xp: 0, level: 1, streak: 0, counters: {}, today: {}, hour: null, band: null, totals: { grammarLessons: 0 }, ...over });

describe('xpFor', () => {
  it('gives 10 base plus 2 per correct answer', () => {
    expect(xpFor({ kind: 'reading', correct: 8, total: 13 })).toBe(10 + 16);
    expect(xpFor({ kind: 'grammar', correct: 0, total: 10 })).toBe(10);
    expect(xpFor({ kind: 'listening' })).toBe(10);
  });

  it('adds a 20 XP bonus from 90% on 5 or more questions', () => {
    expect(xpFor({ kind: 'reading', correct: 9, total: 10 })).toBe(10 + 18 + 20);
    expect(xpFor({ kind: 'reading', correct: 10, total: 10 })).toBe(10 + 20 + 20);
    expect(xpFor({ kind: 'reading', correct: 89, total: 100 })).toBe(10 + 160); // under 90%, and only 80 answers count
    expect(xpFor({ kind: 'grammar', correct: 4, total: 4 })).toBe(10 + 8); // too short for the bonus
  });

  it('pays more for long, effortful work', () => {
    expect(xpFor({ kind: 'writing' })).toBe(XP_RULES.writingBase);
    expect(xpFor({ kind: 'speaking' })).toBe(XP_RULES.speakingBase);
    expect(xpFor({ kind: 'mock', correct: 30, total: 40 })).toBe(40 + 60);
    expect(xpFor({ kind: 'mock', correct: 30, total: 40 })).toBeGreaterThan(xpFor({ kind: 'reading', correct: 30, total: 40 }));
  });

  it('keeps games, articles and flashcards modest', () => {
    expect(xpFor({ kind: 'game', correct: 50, total: 50 })).toBe(10 + 20 + 20);
    expect(xpFor({ kind: 'guide' })).toBe(5);
    expect(xpFor({ kind: 'vocabulary', mode: 'review', total: 12 })).toBe(12);
    expect(xpFor({ kind: 'vocabulary', mode: 'review', total: 80 })).toBe(30);
    expect(xpFor({ kind: 'vocabulary', mode: 'learn', total: 0 })).toBe(1);
    expect(xpFor({ kind: 'vocabulary', mode: 'quiz', correct: 9, total: 10 })).toBe(48);
  });

  it('ignores nonsense numbers', () => {
    expect(xpFor({ kind: 'reading', correct: -4, total: 10 })).toBe(10);
    expect(xpFor({ kind: 'reading', correct: Number.NaN, total: Number.NaN })).toBe(10);
  });

  it('recognises flashcard sessions and perfect scores', () => {
    expect(isFlashcardSession({ kind: 'vocabulary', mode: 'flashcards' })).toBe(true);
    expect(isFlashcardSession({ kind: 'vocabulary', refId: 'review' })).toBe(true);
    expect(isFlashcardSession({ kind: 'vocabulary', mode: 'quiz', refId: 'review' })).toBe(false);
    expect(isFlashcardSession({ kind: 'reading', mode: 'review' })).toBe(false);
    expect(isPerfect({ kind: 'reading', correct: 13, total: 13 })).toBe(true);
    expect(isPerfect({ kind: 'reading', correct: 4, total: 4 })).toBe(false);
    expect(isPerfect({ kind: 'reading', correct: 12, total: 13 })).toBe(false);
    expect(isPerfect({ kind: 'vocabulary', mode: 'review', correct: 20, total: 20 })).toBe(false);
  });
});

describe('levels', () => {
  it('has 20 levels from the ground to Cloud Nine', () => {
    expect(LEVELS).toHaveLength(20);
    expect(LEVELS[0]).toMatchObject({ level: 1, xp: 0, title: 'Ground Crew' });
    expect(LEVELS[19]).toMatchObject({ level: 20, title: 'Cloud Nine', altitude: 9000 });
    expect(new Set(LEVELS.map((l) => l.title)).size).toBe(20);
  });

  it('grows smoothly: every level costs more than the one before', () => {
    let previousGap = 0;
    for (let i = 1; i < LEVELS.length; i += 1) {
      const gap = (LEVELS[i]?.xp ?? 0) - (LEVELS[i - 1]?.xp ?? 0);
      expect(gap).toBeGreaterThan(previousGap);
      expect((LEVELS[i]?.altitude ?? 0) > (LEVELS[i - 1]?.altitude ?? 0)).toBe(true);
      previousGap = gap;
    }
    expect(LEVELS[1]?.xp).toBe(100);
    expect(LEVELS[19]?.xp).toBe(10450);
  });

  it('finds the level for any XP', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, floor: 0, next: 100, progress: 0 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toMatchObject({ level: 2, floor: 100, next: 250, progress: 0 });
    expect(levelFor(175).progress).toBeCloseTo(0.5, 10);
    expect(levelFor(1234)).toMatchObject({ level: 6, title: 'Hilltop', floor: 1000, next: 1350 });
    expect(levelFor(10450)).toMatchObject({ level: 20, title: 'Cloud Nine', next: null, progress: 1 });
    expect(levelFor(999_999).level).toBe(20);
    expect(levelFor(-50).level).toBe(1);
    expect(levelFor(Number.NaN).level).toBe(1);
  });

  it('is monotonic in XP', () => {
    let previous = 1;
    for (let xp = 0; xp <= 11_000; xp += 37) {
      const { level, progress } = levelFor(xp);
      expect(level).toBeGreaterThanOrEqual(previous);
      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(1);
      previous = level;
    }
  });
});

describe('streaks', () => {
  const fresh: Streak = { current: 0, best: 0, lastDay: null, freezes: 0 };
  const days = (start: string, count: number, from: Streak = fresh) => {
    let streak = from;
    for (let i = 0; i < count; i += 1) streak = nextStreak(streak, addDays(start, i));
    return streak;
  };

  it('starts at 1 and counts consecutive days', () => {
    expect(nextStreak(fresh, '2026-11-27')).toEqual({ current: 1, best: 1, lastDay: '2026-11-27', freezes: 0 });
    expect(days('2026-11-27', 3)).toMatchObject({ current: 3, best: 3, lastDay: '2026-11-29' });
  });

  it('does not count the same day twice', () => {
    const once = nextStreak(fresh, '2026-11-27');
    expect(nextStreak(once, '2026-11-27')).toBe(once);
    expect(rollStreak(once, '2026-11-27').change).toBe('same');
  });

  it('keeps counting across month and year boundaries', () => {
    expect(days('2026-01-30', 4)).toMatchObject({ current: 4, lastDay: '2026-02-02' });
    expect(days('2026-12-30', 4)).toMatchObject({ current: 4, lastDay: '2027-01-02' });
    expect(days('2028-02-27', 4)).toMatchObject({ current: 4, lastDay: '2028-03-01' }); // leap day
  });

  it('resets after a missed day when there is no freeze', () => {
    const three = days('2026-11-01', 3);
    const roll = rollStreak(three, '2026-11-05');
    expect(roll.streak).toMatchObject({ current: 1, best: 3, lastDay: '2026-11-05', freezes: 0 });
    expect(roll.change).toBe('started');
    expect(roll.broken).toBe(true);
    expect(roll.gap).toBe(2);
  });

  it('uses a freeze to cover one missed day', () => {
    const three: Streak = { current: 3, best: 3, lastDay: '2026-11-03', freezes: 1 };
    const roll = rollStreak(three, '2026-11-05');
    expect(roll.streak).toEqual({ current: 4, best: 4, lastDay: '2026-11-05', freezes: 0 });
    expect(roll.change).toBe('saved');
    expect(roll.usedFreezes).toBe(1);
    expect(roll.broken).toBe(false);
  });

  it('uses two freezes for two missed days, but one is not enough', () => {
    expect(nextStreak({ current: 9, best: 9, lastDay: '2026-11-03', freezes: 2 }, '2026-11-06')).toMatchObject({ current: 10, freezes: 0 });
    expect(nextStreak({ current: 9, best: 9, lastDay: '2026-11-03', freezes: 1 }, '2026-11-06')).toMatchObject({ current: 1, best: 9, freezes: 1 });
    expect(nextStreak({ current: 9, best: 9, lastDay: '2026-11-03', freezes: 2 }, '2026-11-07')).toMatchObject({ current: 1, freezes: 2 });
  });

  it('earns a freeze for each 7-day run and holds at most two', () => {
    const week = days('2026-11-01', 7);
    expect(week).toMatchObject({ current: 7, freezes: 1 });
    expect(rollStreak(days('2026-11-01', 6), '2026-11-07').earnedFreeze).toBe(true);
    expect(days('2026-11-01', 14)).toMatchObject({ current: 14, freezes: 2 });
    expect(days('2026-11-01', 21)).toMatchObject({ current: 21, freezes: STREAK_RULES.maxFreezes });
    expect(days('2026-11-01', 13).freezes).toBe(1);
  });

  it('flags milestones', () => {
    expect(rollStreak({ current: 2, best: 2, lastDay: '2026-11-02', freezes: 0 }, '2026-11-03').milestone).toBe(true);
    expect(rollStreak({ current: 3, best: 3, lastDay: '2026-11-03', freezes: 0 }, '2026-11-04').milestone).toBe(false);
    expect(rollStreak({ current: 29, best: 29, lastDay: '2026-11-03', freezes: 0 }, '2026-11-04').milestone).toBe(true);
  });

  it('never punishes a clock that went backwards', () => {
    const streak: Streak = { current: 5, best: 5, lastDay: '2026-11-10', freezes: 0 };
    expect(nextStreak(streak, '2026-11-08')).toBe(streak);
  });

  it('keeps the best streak after a reset', () => {
    const long = days('2026-10-01', 12);
    const back = nextStreak(long, '2026-11-20');
    expect(back.current).toBe(1);
    expect(back.best).toBe(12);
    expect(rollStreak(long, '2026-11-20').gap).toBeGreaterThanOrEqual(7);
  });

  it('reports what to display', () => {
    const streak: Streak = { current: 5, best: 8, lastDay: '2026-11-10', freezes: 1 };
    expect(streakStatus(streak, '2026-11-10')).toEqual({ count: 5, doneToday: true, atRisk: false, freezes: 1 });
    expect(streakStatus(streak, '2026-11-11')).toEqual({ count: 5, doneToday: false, atRisk: true, freezes: 1 });
    expect(streakStatus(streak, '2026-11-12')).toEqual({ count: 5, doneToday: false, atRisk: true, freezes: 1 }); // the freeze can still save it
    expect(streakStatus(streak, '2026-11-13')).toEqual({ count: 0, doneToday: false, atRisk: false, freezes: 1 });
    expect(streakStatus({ current: 0, best: 0, lastDay: null, freezes: 1 }, '2026-11-13').count).toBe(0);
  });
});

describe('goal and week', () => {
  const days = { '2026-11-23': { xp: 40, seconds: 300, activities: 2 }, '2026-11-27': { xp: 90, seconds: 660, activities: 3 } };

  it('measures today against the daily goal', () => {
    expect(goalToday(days, 20, '2026-11-27')).toEqual({ seconds: 660, target: 1200, pct: 0.55, done: false });
    expect(goalToday(days, 10, '2026-11-27')).toEqual({ seconds: 660, target: 600, pct: 1, done: true });
    expect(goalToday(days, 10, '2026-11-26')).toEqual({ seconds: 0, target: 600, pct: 0, done: false });
    expect(goalToday({}, 0, '2026-11-27').target).toBe(60);
  });

  it('lays out the week from Monday to Sunday', () => {
    const week = weekActivity(days, '2026-11-27');
    expect(week.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(week.map((d) => d.day)).toEqual(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
    expect(week.map((d) => d.active)).toEqual([true, false, false, false, true, false, false]);
    expect(week.filter((d) => d.isToday).map((d) => d.label)).toEqual(['Fri']);
    expect(week.filter((d) => d.isFuture).map((d) => d.label)).toEqual(['Sat', 'Sun']);
    expect(week[4]).toMatchObject({ xp: 90, seconds: 660, activities: 3 });
  });

  it('adds up lifetime totals', () => {
    expect(lifetimeTotals(days)).toEqual({ activeDays: 2, seconds: 960, xp: 130, activities: 5 });
    expect(lifetimeTotals({})).toEqual({ activeDays: 0, seconds: 0, xp: 0, activities: 0 });
  });

  it('builds a practice calendar of whole weeks, shaded against the daily goal', () => {
    const log = {
      '2026-11-02': { xp: 5, seconds: 0, activities: 0 }, // flashcards only: still a practice day
      '2026-11-10': { xp: 20, seconds: 300, activities: 1 }, // half of a 10 minute goal
      '2026-11-23': { xp: 40, seconds: 600, activities: 2 }, // goal met
      '2026-11-27': { xp: 90, seconds: 1500, activities: 3 }, // more than twice the goal
      '2026-11-26': { xp: 1, seconds: 100, activities: 1 },
    };
    const grid = activityHeatmap(log, 4, '2026-11-27', 10);
    expect(grid).toHaveLength(4);
    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(grid[0]?.[0]?.day).toBe('2026-11-02'); // a Monday, three weeks before this one
    expect(grid[3]?.[6]?.day).toBe('2026-11-29'); // ends on this week's Sunday
    const cell = (day: string) => grid.flat().find((c) => c.day === day);
    expect(cell('2026-11-02')?.level).toBe(1);
    expect(cell('2026-11-10')?.level).toBe(2);
    expect(cell('2026-11-23')?.level).toBe(3);
    expect(cell('2026-11-27')).toMatchObject({ level: 4, isToday: true, isFuture: false, xp: 90 });
    expect(cell('2026-11-26')?.level).toBe(1);
    expect(cell('2026-11-24')?.level).toBe(0);
    expect(cell('2026-11-28')).toMatchObject({ level: 0, isFuture: true });
    expect(activityHeatmap(log, 4, '2026-11-27', 30).flat().find((c) => c.day === '2026-11-27')?.level).toBe(2); // a bigger goal shades lighter
    expect(activityHeatmap({}, 0, '2026-01-01')).toHaveLength(1);
    // Across a year boundary the columns stay whole Monday-to-Sunday weeks.
    const newYear = activityHeatmap({}, 2, '2027-01-01');
    expect(newYear.flat().map((c) => c.day).slice(0, 3)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23']);
  });
});

describe('counters', () => {
  it('lists what one attempt adds', () => {
    expect(countersFor({ kind: 'reading', correct: 13, total: 13, seconds: 600 })).toEqual({ activities: 1, 'reading.sets': 1, seconds: 600, correct: 13, answers: 13, 'reading.pass80': 1, perfect: 1 });
    expect(countersFor({ kind: 'grammar', correct: 5, total: 10, first: true })).toEqual({ activities: 1, 'grammar.sets': 1, 'grammar.unique': 1, correct: 5, answers: 10 });
    expect(countersFor({ kind: 'writing', seconds: 2400, detail: { words: 268 } })).toEqual({ activities: 1, 'writing.sets': 1, seconds: 2400, 'writing.words': 268 });
    expect(countersFor({ kind: 'guide' })).toEqual({ activities: 1, 'guide.sets': 1, 'guide.read': 1 });
  });

  it('does not score self-rated flashcard sessions', () => {
    expect(countersFor({ kind: 'vocabulary', mode: 'review', correct: 20, total: 20, seconds: 120 })).toEqual({ activities: 1, 'vocabulary.sets': 1, seconds: 120 });
  });

  it('caps the time one activity can add', () => {
    expect(countersFor({ kind: 'reading', seconds: 99_999 }).seconds).toBe(3 * 3600);
  });

  it('tells a full mock test from a single timed section', () => {
    expect(countersFor({ kind: 'mock', detail: { bands: { listening: 7 } } })).toMatchObject({ 'mock.sets': 1, 'mock.full': 1 });
    expect(countersFor({ kind: 'mock', mode: 'full' })['mock.full']).toBe(1);
    for (const mode of ['listening', 'reading', 'writing', 'speaking']) expect(countersFor({ kind: 'mock', mode, correct: 30, total: 40 })['mock.full']).toBeUndefined();
    expect(countersFor({ kind: 'reading' })['mock.full']).toBeUndefined();
  });

  it('adds and tallies', () => {
    expect(addCounters({ a: 1 }, { a: 2, b: 3, c: 0 })).toEqual({ a: 3, b: 3 });
    const tally = tallyAttempts([{ kind: 'reading', correct: 8, total: 10 }, { kind: 'listening', correct: 3, total: 10 }, { kind: 'reading', correct: 2, total: 10 }]);
    expect(tally).toMatchObject({ activities: 3, 'reading.sets': 2, 'listening.sets': 1, correct: 13, answers: 30, 'reading.pass80': 1 });
    expect(metricValue('skills', tally)).toBe(2);
    expect(metricValue('minutes', { seconds: 959 })).toBe(15);
    expect(metricValue('unknown', tally)).toBe(0);
  });
});

describe('daily quests', () => {
  it('gives three quests, the same all day', () => {
    const quests = dailyQuests('2026-11-27', 'academic');
    expect(quests).toHaveLength(3);
    expect(dailyQuests('2026-11-27', 'academic')).toEqual(quests);
    expect(new Set(quests.map((q) => q.id)).size).toBe(3);
    for (const quest of quests) {
      expect(quest.title.length).toBeGreaterThan(5);
      expect(quest.target).toBeGreaterThan(0);
      expect(quest.xp).toBeGreaterThanOrEqual(10);
      expect(quest.to.startsWith('/')).toBe(true);
      expect(quest.kind === 'any' || ACTIVITY_KINDS.includes(quest.kind)).toBe(true);
    }
  });

  it('varies from day to day and draws on the whole pool', () => {
    expect(QUEST_POOL_SIZE).toBeGreaterThanOrEqual(14);
    const seen = new Set<string>();
    const signatures = new Set<string>();
    for (let i = 0; i < 120; i += 1) {
      const quests = dailyQuests(addDays('2026-01-01', i), 'academic');
      quests.forEach((q) => seen.add(q.id));
      signatures.add(quests.map((q) => q.id).join('|'));
    }
    expect(seen.size).toBe(QUEST_POOL_SIZE);
    expect(signatures.size).toBeGreaterThan(20);
  });

  it('never repeats a metric or a skill within a day', () => {
    for (let i = 0; i < 200; i += 1) {
      const quests = dailyQuests(addDays('2026-01-01', i), 'general');
      expect(new Set(quests.map((q) => q.metric)).size).toBe(3);
      const skills = quests.map((q) => q.kind).filter((k) => k !== 'any');
      expect(new Set(skills).size).toBe(skills.length);
    }
  });

  it('keeps the same quests for both modules, with wording to match', () => {
    for (let i = 0; i < 60; i += 1) {
      const day = addDays('2026-03-01', i);
      const academic = dailyQuests(day, 'academic');
      const general = dailyQuests(day, 'general');
      expect(general.map((q) => q.id)).toEqual(academic.map((q) => q.id));
      const letter = general.find((q) => q.id === 'write-150');
      if (letter) expect(letter.title).toContain('letter');
      // the whole profile may be passed instead of the module
      expect(dailyQuests(day, { module: 'general' })).toEqual(general);
    }
    expect(dailyQuests('2026-03-01')).toEqual(dailyQuests('2026-03-01', 'academic'));
  });

  it('tracks progress from attempts, counters, or both without double counting', () => {
    const reading = { id: 'reading-set', title: 'Finish a reading passage', kind: 'reading' as const, target: 1, xp: 25, metric: 'reading.sets', to: '/reading' };
    const cards = { id: 'flashcards-20', title: 'Review 20 flashcards', kind: 'vocabulary' as const, target: 20, xp: 20, metric: 'vocab.reviews', to: '/vocabulary/review' };
    const correct = { id: 'correct-20', title: 'Answer 20 questions correctly', kind: 'any' as const, target: 20, xp: 20, metric: 'correct', to: '/path' };
    expect(questProgress(reading)).toEqual({ value: 0, target: 1, pct: 0, done: false });
    expect(questProgress(reading, [{ kind: 'reading', correct: 3, total: 13 }])).toEqual({ value: 1, target: 1, pct: 1, done: true });
    expect(questProgress(cards, [], { 'vocab.reviews': 12 })).toEqual({ value: 12, target: 20, pct: 0.6, done: false });
    expect(questProgress(cards, [], { 'vocab.reviews': 35 })).toEqual({ value: 20, target: 20, pct: 1, done: true });
    const attempts = [{ kind: 'grammar' as const, correct: 8, total: 10 }, { kind: 'reading' as const, correct: 7, total: 13 }];
    expect(questProgress(correct, attempts).value).toBe(15);
    expect(questProgress(correct, attempts, { correct: 15 }).value).toBe(15);
    expect(questProgress(correct, attempts, { correct: 18 }).value).toBe(18);
  });
});

describe('badges', () => {
  it('defines at least 32 badges with unique ids and complete copy', () => {
    expect(BADGES.length).toBeGreaterThanOrEqual(32);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(new Set(BADGES.map((b) => b.title)).size).toBe(BADGES.length);
    for (const badge of BADGES) {
      expect(GLYPHS).toContain(badge.glyph);
      expect(['bronze', 'silver', 'gold', 'diamond']).toContain(badge.tier);
      expect(Object.keys(BADGE_GROUPS)).toContain(badge.group);
      expect(badge.description.endsWith('.')).toBe(true);
      expect(badge.description).not.toMatch(/—|\bjust\b|\bsimply\b/i);
      expect(badgeById(badge.id)).toBe(badge);
    }
  });

  it('uses every glyph the artwork module draws', () => {
    expect(new Set(BADGES.map((b) => b.glyph)).size).toBe(GLYPHS.length);
  });

  it('gives a brand-new learner nothing', () => {
    expect(newBadges(ctx(), {})).toEqual([]);
    for (const badge of BADGES) {
      const progress = badge.progress(ctx());
      // Everyone starts on level 1, so level badges begin one step in, but their bars start empty.
      expect(progress.value).toBe(badge.group === 'level' ? 1 : 0);
      expect(progress.target).toBeGreaterThan(progress.value);
      expect(badgePct(progress)).toBe(0);
    }
  });

  it('measures progress from where a badge scale starts', () => {
    expect(badgePct({ value: 8, target: 10 })).toBe(0.8);
    expect(badgePct({ value: 3, target: 5, from: 1 })).toBe(0.5);
    expect(badgePct({ value: 6, target: 7, from: 5 })).toBe(0.5);
    expect(badgePct({ value: 4, target: 7, from: 5 })).toBe(0); // below the start: empty, never negative
    expect(badgePct({ value: 12, target: 10 })).toBe(1);
    expect(badgePct({ value: 0, target: 0 })).toBe(1); // nothing to climb: already there
    expect(badgePct({ value: 1, target: 1, from: 1 })).toBe(1);
    expect(badgeById('band-7')?.progress(ctx({ band: 6.5 }))).toEqual({ value: 6.5, target: 7, from: 5 });
    expect(badgeById('level-10')?.progress(ctx({ level: 4 }))).toEqual({ value: 4, target: 10, from: 1 });
    expect(badgeById('reading-10')?.progress(ctx({ counters: { 'reading.sets': 4 } }))).toEqual({ value: 4, target: 10 });
  });

  it('covers the required milestones', () => {
    const ids = BADGES.map((b) => b.id);
    for (const id of [
      'first-flight', 'streak-3', 'streak-7', 'streak-14', 'streak-30', 'streak-60', 'streak-100', 'words-25', 'words-100', 'words-300', 'words-750', 'words-1500',
      'reading-1', 'reading-10', 'reading-30', 'listening-1', 'listening-10', 'listening-30', 'writing-1', 'writing-10', 'writing-25', 'speaking-1', 'speaking-10',
      'speaking-25', 'grammar-5', 'grammar-20', 'grammar-all', 'perfect-1', 'perfect-10', 'mock-1', 'mock-5', 'early-bird', 'night-owl', 'four-winds', 'goal-7',
      'goal-30', 'band-7', 'band-8', 'comeback', 'games-1', 'guide-5', 'level-20', 'xp-500',
    ]) {
      expect(ids).toContain(id);
    }
  });

  it('awards threshold badges exactly at the threshold', () => {
    const streak7 = badgeById('streak-7');
    expect(streak7?.earned(ctx({ streak: 6 }))).toBe(false);
    expect(streak7?.earned(ctx({ streak: 7 }))).toBe(true);
    expect(streak7?.progress(ctx({ streak: 4 }))).toEqual({ value: 4, target: 7 });
    expect(streak7?.progress(ctx({ streak: 40 }))).toEqual({ value: 7, target: 7 });
    expect(badgeById('words-100')?.earned(ctx({ counters: { 'vocab.learned': 99 } }))).toBe(false);
    expect(badgeById('words-100')?.earned(ctx({ counters: { 'vocab.learned': 100 } }))).toBe(true);
    expect(badgeById('xp-2000')?.earned(ctx({ xp: 2000 }))).toBe(true);
    expect(badgeById('level-10')?.earned(ctx({ level: 9 }))).toBe(false);
    expect(badgeById('band-7')?.earned(ctx({ band: 6.5 }))).toBe(false);
    expect(badgeById('band-7')?.earned(ctx({ band: 7 }))).toBe(true);
    expect(badgeById('band-8')?.earned(ctx({ band: null }))).toBe(false);
  });

  it('counts any mock attempt for the first mock badge but only full tests for five', () => {
    const sections = ctx({ counters: { 'mock.sets': 12, 'mock.full': 1 } });
    expect(badgeById('mock-1')?.earned(ctx({ counters: { 'mock.sets': 1 } }))).toBe(true);
    expect(badgeById('mock-5')?.earned(sections)).toBe(false);
    expect(badgeById('mock-5')?.progress(sections)).toEqual({ value: 1, target: 5 });
    expect(badgeById('mock-5')?.earned(ctx({ counters: { 'mock.full': 5 } }))).toBe(true);
  });

  it('awards time-of-day and same-day badges', () => {
    expect(badgeById('early-bird')?.earned(ctx({ hour: 6 }))).toBe(true);
    expect(badgeById('early-bird')?.earned(ctx({ hour: 9 }))).toBe(false);
    expect(badgeById('early-bird')?.earned(ctx({ hour: null }))).toBe(false);
    expect(badgeById('night-owl')?.earned(ctx({ hour: 23 }))).toBe(true);
    expect(badgeById('night-owl')?.earned(ctx({ hour: 1 }))).toBe(true);
    expect(badgeById('night-owl')?.earned(ctx({ hour: 20 }))).toBe(false);
    const three = { 'listening.sets': 1, 'reading.sets': 2, 'writing.sets': 1 };
    expect(badgeById('four-winds')?.earned(ctx({ today: three }))).toBe(false);
    expect(badgeById('four-winds')?.earned(ctx({ today: { ...three, 'speaking.sets': 1 } }))).toBe(true);
  });

  it('only gives "every grammar lesson" when there are lessons and all are done', () => {
    const all = badgeById('grammar-all');
    expect(all?.earned(ctx({ counters: { 'grammar.unique': 5 }, totals: { grammarLessons: 0 } }))).toBe(false);
    expect(all?.earned(ctx({ counters: { 'grammar.unique': 29 }, totals: { grammarLessons: 30 } }))).toBe(false);
    expect(all?.earned(ctx({ counters: { 'grammar.unique': 30 }, totals: { grammarLessons: 30 } }))).toBe(true);
    expect(all?.progress(ctx({ counters: { 'grammar.unique': 12 }, totals: { grammarLessons: 30 } }))).toEqual({ value: 12, target: 30 });
  });

  it('skips badges already owned', () => {
    const context = ctx({ counters: { activities: 1, 'reading.sets': 1 } });
    expect(newBadges(context, {}).map((b) => b.id)).toEqual(['first-flight', 'reading-1']);
    expect(newBadges(context, { 'first-flight': 123 }).map((b) => b.id)).toEqual(['reading-1']);
  });
});
