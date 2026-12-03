import { describe, expect, it } from 'vitest';
import { manifest } from '@/content';
import { activePlan, planHours, planPosition, planProgress, planUnit, recommendPlan, sortPlans, startKey, taskKey, tasksBehind, weekGroups } from './plans';

const task = (title: string, minutes = 20) => ({ skill: 'reading' as const, title, minutes });
const dayPlan = {
  id: 'p-day',
  days: 10,
  schedule: Array.from({ length: 10 }, (_, i) => ({ label: `Day ${i + 1}`, focus: 'f', tasks: [task('a'), task('b', 30)] })),
};
const weekPlan = {
  id: 'p-week',
  days: 21,
  schedule: Array.from({ length: 3 }, (_, i) => ({ label: `Week ${i + 1}`, focus: 'f', tasks: [task('a'), task('b'), task('c')] })),
};

const entries = [
  { id: 'seven', days: 7, minutesPerDay: 120 },
  { id: 'fourteen', days: 14, minutesPerDay: 90 },
  { id: 'busy', days: 28, minutesPerDay: 20 },
  { id: 'thirty', days: 30, minutesPerDay: 60 },
  { id: 'eight-weeks', days: 56, minutesPerDay: 60 },
];

describe('planUnit', () => {
  it('reads the labels', () => {
    expect(planUnit(dayPlan)).toBe('day');
    expect(planUnit(weekPlan)).toBe('week');
  });
  it('falls back to the schedule length', () => {
    expect(planUnit({ days: 14, schedule: [{ label: 'Phase 1', focus: '', tasks: [] }] })).toBe('week');
  });
});

describe('recommendPlan', () => {
  it('picks the longest plan that ends before the test', () => {
    expect(recommendPlan(entries, 31).recommendedId).toBe('thirty');
    expect(recommendPlan(entries, 29).recommendedId).toBe('busy');
    expect(recommendPlan(entries, 20).recommendedId).toBe('fourteen');
    expect(recommendPlan(entries, 400).recommendedId).toBe('eight-weeks');
  });
  it('marks plans that fit and plans that are too long', () => {
    const { fit } = recommendPlan(entries, 20);
    expect(fit).toEqual({ seven: 'fits', fourteen: 'recommended', busy: 'too-long', thirty: 'too-long', 'eight-weeks': 'too-long' });
  });
  it('still suggests the shortest plan when the test is very close', () => {
    expect(recommendPlan(entries, 3).recommendedId).toBe('seven');
  });
  it('suggests nothing without a date or without plans', () => {
    expect(recommendPlan(entries, null)).toMatchObject({ recommendedId: null });
    expect(recommendPlan(entries, null).fit.seven).toBe('unknown');
    expect(recommendPlan([], 30).recommendedId).toBeNull();
  });
  it('works on the real content bank', () => {
    const plans = manifest.studyPlans;
    if (plans.length === 0) return;
    const advice = recommendPlan(plans, 60);
    expect(plans.some((p) => p.id === advice.recommendedId)).toBe(true);
  });
});

describe('sortPlans and planHours', () => {
  it('sorts shortest first', () => {
    expect(sortPlans([...entries].reverse()).map((e) => e.id)).toEqual(['seven', 'fourteen', 'busy', 'thirty', 'eight-weeks']);
  });
  it('rounds total hours', () => {
    expect(planHours({ days: 7, minutesPerDay: 120 })).toBe(14);
    expect(planHours({ days: 3, minutesPerDay: 15 })).toBe(1);
  });
});

describe('activePlan', () => {
  it('takes the most recent start of a plan that still exists', () => {
    const done = { [startKey('a')]: 1000, [startKey('b')]: 5000, [startKey('gone')]: 9000, 'plan/a/Day 1/0': 7000 };
    expect(activePlan(done, ['a', 'b'])?.id).toBe('b');
    expect(activePlan({}, ['a'])).toBeNull();
  });
});

describe('planPosition', () => {
  it('counts days from the start', () => {
    expect(planPosition(dayPlan, '2026-11-20', '2026-11-20')).toMatchObject({ dayIndex: 0, unitIndex: 0, dayNumber: 1, finished: false, endDay: '2026-11-29' });
    expect(planPosition(dayPlan, '2026-11-20', '2026-11-23')).toMatchObject({ dayIndex: 3, unitIndex: 3, dayNumber: 4 });
  });
  it('maps days onto weeks for week plans', () => {
    expect(planPosition(weekPlan, '2026-11-01', '2026-11-09')).toMatchObject({ unitIndex: 1, dayNumber: 9 });
  });
  it('clamps after the end and before the start', () => {
    expect(planPosition(dayPlan, '2026-11-01', '2026-12-01')).toMatchObject({ unitIndex: 9, dayNumber: 10, finished: true });
    expect(planPosition(dayPlan, '2026-12-01', '2026-11-01')).toMatchObject({ dayIndex: 0, unitIndex: 0 });
  });
});

describe('planProgress', () => {
  it('counts ticked tasks per unit and overall', () => {
    const done = { [taskKey('p-day', 'Day 1', 0)]: 1, [taskKey('p-day', 'Day 1', 1)]: 1, [taskKey('p-day', 'Day 3', 0)]: 1, [taskKey('other', 'Day 2', 0)]: 1 };
    const progress = planProgress(dayPlan, done);
    expect(progress).toMatchObject({ done: 3, total: 20 });
    expect(progress.pct).toBeCloseTo(0.15);
    expect(progress.units[0]).toMatchObject({ done: 2, total: 2, minutes: 50 });
    expect(progress.units[1]).toMatchObject({ done: 0 });
    expect(tasksBehind(progress, 3)).toBe(3); // day 2 (2) + day 3 (1)
  });
});

describe('weekGroups', () => {
  it('groups day plans into weeks of seven', () => {
    const groups = weekGroups(dayPlan);
    expect(groups.map((g) => g.label)).toEqual(['Week 1', 'Week 2']);
    expect(groups[1]?.units).toEqual([7, 8, 9]);
  });
  it('keeps week plans as they are', () => {
    expect(weekGroups(weekPlan).map((g) => g.units)).toEqual([[0], [1], [2]]);
  });
});
