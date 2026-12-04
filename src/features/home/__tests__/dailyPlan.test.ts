import { describe, expect, it } from 'vitest';
import { addDays, parseDay } from '@/lib/dates';
import type { Attempt } from '@/store';
import { buildDailyPlan, mockCadence, openTypes, type PlanInput, type PlanMistake } from '../logic/dailyPlan';
import { computeNextStep } from '../logic/nextStep';
import { attempt, makeBank, makeCtx } from './fixtures';

const TODAY = '2026-12-04';
const at = (day: string, hour = 10) => (parseDay(day)?.getTime() ?? 0) + hour * 3_600_000;
const ago = (n: number, hour = 10) => at(addDays(TODAY, -n), hour);

/** Bank with question types on the reading and listening sets. */
const bank = makeBank({
  reading: makeBank().reading.map((r) => ({ ...r, types: r.id === 'ac-t01-p1' ? ['matching-headings', 'true-false-not-given'] : ['true-false-not-given'] })) as ReturnType<typeof makeBank>['reading'],
  listening: makeBank().listening.map((l) => ({ ...l, types: ['form-completion'] })) as ReturnType<typeof makeBank>['listening'],
});

/** One recent result in each skill: Listening strong, Reading weak, Writing and Speaking at the target. */
function allTried(daysAgo = 1): Attempt[] {
  return [
    attempt({ kind: 'listening', refId: 'ls-t01-p1', correct: 10, total: 10, at: ago(daysAgo, 9) }),
    attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: ago(daysAgo, 10) }),
    attempt({ kind: 'writing', refId: 't1-bar-1', band: 7, at: ago(daysAgo, 11) }),
    attempt({ kind: 'speaking', refId: 'p1-work', band: 7, at: ago(daysAgo, 12) }),
  ].sort((a, b) => b.at - a.at);
}

function input(over: Partial<PlanInput> = {}): PlanInput {
  const ctx = makeCtx({ bank });
  return { ...ctx, today: TODAY, testDate: null, dailyGoalMin: 30, mistakes: [], ...over };
}

const total = (plan: ReturnType<typeof buildDailyPlan>) => plan.blocks.reduce((s, b) => s + b.minutes, 0);

describe('buildDailyPlan: budget', () => {
  it.each([30, 45, 60, 90, 240])('fits a %i-minute goal with 2 to 5 blocks', (goal) => {
    const plan = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: goal, srs: { total: 20, learned: 5, due: 12, decks: new Set(['deck-a']) } }));
    expect(plan.blocks.length).toBeGreaterThanOrEqual(2);
    expect(plan.blocks.length).toBeLessThanOrEqual(5);
    expect(total(plan)).toBeLessThanOrEqual(goal);
    expect(plan.minutes).toBe(total(plan));
    expect(plan.over).toBe(false);
    expect(plan.budget).toBe(goal);
  });

  it('puts words due first, as a short block', () => {
    const plan = buildDailyPlan(input({ attempts: allTried(), srs: { total: 20, learned: 5, due: 12, decks: new Set() } }));
    expect(plan.blocks[0]?.kind).toBe('words');
    expect(plan.blocks[0]?.route).toBe('/vocabulary/review');
    expect(plan.blocks[0]?.minutes).toBeLessThanOrEqual(5);
    expect(plan.blocks[0]?.why).toMatch(/12 words are due/);
  });

  it('keeps the practice block when the goal is shorter than it, and says it runs over', () => {
    const plan = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 10 }));
    expect(plan.blocks.map((b) => b.kind)).toEqual(['skill', 'learn']);
    expect(plan.blocks[0]?.activity.kind).toBe('reading');
    expect(plan.over).toBe(true);
  });
});

describe('buildDailyPlan: priorities', () => {
  it('gives the weakest skill against the target the biggest block, with an unseen item', () => {
    const plan = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60 }));
    const main = plan.blocks.find((b) => b.id === 'main');
    expect(main?.activity.kind).toBe('reading');
    expect(main?.route).toBe('/reading/ac-t01-p1');
    expect(main?.why).toMatch(/^Reading is furthest below your target/);
    expect(Math.max(...plan.blocks.map((b) => b.minutes))).toBe(main?.minutes);
  });

  it('puts an untried skill first while the learner is starting out', () => {
    const attempts = [attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: ago(1) })];
    const plan = buildDailyPlan(input({ attempts }));
    const main = plan.blocks.find((b) => b.id === 'main');
    expect(main?.activity.kind).toBe('listening');
    expect(main?.why).toBe('You have not tried Listening yet');
    // The next untried skill rotates in where it fits.
    expect(plan.blocks.find((b) => b.id === 'rotation')?.why).toMatch(/^Time to try/);
  });

  it('uses the placement band to order untried skills', () => {
    const plan = buildDailyPlan(input({ placement: { listening: 7, reading: 5, writing: 6, speaking: 6.5 } }));
    expect(plan.blocks.find((b) => b.id === 'main')?.activity.kind).toBe('reading');
  });

  it('adds a drill for a question type with repeated open mistakes', () => {
    const mistakes: PlanMistake[] = [1, 2, 3].map((i) => ({ kind: 'reading', tag: 'matching-headings', at: ago(2) + i, resolved: false }));
    const plan = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60, mistakes }));
    const drill = plan.blocks.find((b) => b.kind === 'weak-type');
    expect(drill?.route).toBe('/reading?type=matching-headings');
    expect(drill?.why).toBe('3 open mistakes on Matching headings');
    expect(drill?.title).toBe('Drill Matching headings');
  });

  it('skips the drill for a single mistake, a resolved one, or one made today', () => {
    const one: PlanMistake[] = [{ kind: 'reading', tag: 'matching-headings', at: ago(2), resolved: false }];
    expect(buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60, mistakes: one })).blocks.some((b) => b.kind === 'weak-type')).toBe(false);
    const fixed: PlanMistake[] = [1, 2].map((i) => ({ kind: 'reading', tag: 'matching-headings', at: ago(2) + i, resolved: true }));
    expect(buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60, mistakes: fixed })).blocks.some((b) => b.kind === 'weak-type')).toBe(false);
    const today: PlanMistake[] = [1, 2].map((i) => ({ kind: 'reading', tag: 'matching-headings', at: at(TODAY, 8) + i, resolved: false }));
    expect(buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60, mistakes: today })).blocks.some((b) => b.kind === 'weak-type')).toBe(false);
  });

  it('groups open mistakes by skill and tag', () => {
    const rows = openTypes([
      { kind: 'listening', tag: 'form-completion', at: 1, resolved: false },
      { kind: 'reading', tag: 'matching-headings', at: 1, resolved: false },
      { kind: 'reading', tag: 'matching-headings', at: 2, resolved: false },
      { kind: 'grammar', tag: 'tenses', at: 1, resolved: false },
    ]);
    expect(rows).toEqual([
      { skill: 'reading', tag: 'matching-headings', open: 2 },
      { skill: 'listening', tag: 'form-completion', open: 1 },
    ]);
  });

  it('rotates in the skill practised least recently', () => {
    const attempts = [
      attempt({ kind: 'listening', refId: 'ls-t01-p1', correct: 10, total: 10, at: ago(1) }),
      attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: ago(1) }),
      attempt({ kind: 'writing', refId: 't1-bar-1', band: 7, at: ago(1) }),
      attempt({ kind: 'speaking', refId: 'p1-work', band: 7, at: ago(4) }),
    ].sort((a, b) => b.at - a.at);
    const plan = buildDailyPlan(input({ attempts, dailyGoalMin: 30 }));
    const rotation = plan.blocks.find((b) => b.id === 'rotation');
    expect(rotation?.activity.kind).toBe('speaking');
    expect(rotation?.why).toBe('Speaking has had no practice for 4 days');
  });

  it('lets a skill left alone for a week take the main slot when the goal is too short for both', () => {
    const attempts = [
      attempt({ kind: 'listening', refId: 'ls-t01-p1', correct: 10, total: 10, at: ago(1) }),
      attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: ago(1) }),
      attempt({ kind: 'writing', refId: 't1-bar-1', band: 7, at: ago(2) }),
      attempt({ kind: 'speaking', refId: 'p1-work', band: 7, at: ago(8) }),
    ].sort((a, b) => b.at - a.at);
    const plan = buildDailyPlan(input({ attempts, dailyGoalMin: 10 }));
    const main = plan.blocks.find((b) => b.id === 'main');
    expect(main?.activity.kind).toBe('speaking');
    expect(main?.why).toBe('Speaking has had no practice for a week');
    expect(plan.minutes).toBeLessThanOrEqual(10);
  });

  it('adapts: a better result yesterday moves the focus to another skill', () => {
    const before = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 60 }));
    const better = [
      attempt({ kind: 'reading', refId: 'ac-t01-p1', correct: 40, total: 40, at: ago(1, 20) }),
      attempt({ kind: 'reading', refId: 'gt-t01-s1', correct: 40, total: 40, at: ago(1, 21) }),
      ...allTried(),
    ];
    const after = buildDailyPlan(input({ attempts: better, dailyGoalMin: 60 }));
    expect(before.blocks.find((b) => b.id === 'main')?.activity.kind).toBe('reading');
    expect(after.blocks.find((b) => b.id === 'main')?.activity.kind).not.toBe('reading');
  });
});

describe('buildDailyPlan: test date', () => {
  const withMockAgo = (n: number | null) => (n === null ? allTried(5) : [attempt({ kind: 'mock', refId: 'academic-1', band: 6, at: ago(n, 8) }), ...allTried(1)].sort((a, b) => b.at - a.at));

  it('schedules a full mock every few days within three weeks of the test', () => {
    const testDate = addDays(TODAY, 12);
    const first = buildDailyPlan(input({ attempts: allTried(), testDate }));
    expect(first.phase).toBe('mock');
    const mock = first.blocks.find((b) => b.kind === 'mock');
    expect(mock?.route).toBe('/mock/academic-1');
    expect(mock?.why).toMatch(/^Your test is in 12 days/);

    expect(buildDailyPlan(input({ attempts: withMockAgo(2), testDate })).phase).toBe('normal');
    expect(buildDailyPlan(input({ attempts: withMockAgo(4), testDate })).phase).toBe('mock');
    expect(mockCadence(12)).toBe(4);
    expect(mockCadence(8)).toBe(3);
    expect(buildDailyPlan(input({ attempts: withMockAgo(3), testDate: addDays(TODAY, 8) })).phase).toBe('mock');
  });

  it('turns to light review in the last two days', () => {
    for (const days of [1, 2]) {
      const plan = buildDailyPlan(input({ attempts: allTried(), testDate: addDays(TODAY, days), srs: { total: 20, learned: 5, due: 6, decks: new Set() } }));
      expect(plan.phase).toBe('final');
      expect(plan.blocks.every((b) => b.kind === 'words' || b.kind === 'review')).toBe(true);
      expect(plan.blocks.some((b) => b.kind === 'mock')).toBe(false);
      expect(plan.blocks.length).toBeGreaterThanOrEqual(2);
      expect(plan.note).toMatch(/Light review only/);
    }
    const testDay = buildDailyPlan(input({ attempts: allTried(), testDate: TODAY }));
    expect(testDay.phase).toBe('test-day');
    expect(testDay.blocks.some((b) => b.kind === 'skill' || b.kind === 'mock')).toBe(false);
  });

  it('without a test date, a mock comes round gently: after two weeks of practice, then every two weeks', () => {
    expect(buildDailyPlan(input({ attempts: allTried(3) })).phase).toBe('normal');
    expect(buildDailyPlan(input({ attempts: allTried(20) })).phase).toBe('mock');
    expect(buildDailyPlan(input({ attempts: withMockAgo(5) })).phase).toBe('normal');
    expect(buildDailyPlan(input({ attempts: withMockAgo(14) })).phase).toBe('mock');
    // Not before every skill has been tried.
    const someTried = [attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: ago(30) })];
    expect(buildDailyPlan(input({ attempts: someTried })).phase).toBe('normal');
    expect(buildDailyPlan(input({ attempts: allTried(3) })).note).toBe('Built for your 30-minute goal');
  });

  it('treats a test date that has passed as no date', () => {
    const plan = buildDailyPlan(input({ attempts: allTried(), testDate: addDays(TODAY, -3) }));
    expect(plan.daysLeft).toBeNull();
    expect(plan.phase).toBe('normal');
  });
});

describe('buildDailyPlan: determinism and done-marking', () => {
  it('gives the same plan for the same input', () => {
    const a = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 45, srs: { total: 9, learned: 2, due: 3, decks: new Set() } }));
    const b = buildDailyPlan(input({ attempts: allTried(), dailyGoalMin: 45, srs: { total: 9, learned: 2, due: 3, decks: new Set() } }));
    expect(b).toEqual(a);
  });

  it('ticks blocks done today and keeps the rest of the plan in place', () => {
    const base = input({ attempts: allTried(), dailyGoalMin: 60, srs: { total: 9, learned: 2, due: 3, decks: new Set() } });
    const fresh = buildDailyPlan(base);
    expect(fresh.doneCount).toBe(0);

    const todays = [
      attempt({ kind: 'reading', refId: 'ac-t01-p1', correct: 9, total: 13, at: at(TODAY, 9) }),
      attempt({ kind: 'vocabulary', refId: 'all', mode: 'review', at: at(TODAY, 8) }),
    ];
    // The review cleared the due words; the passage now has a best score. The plan should only tick, not move.
    const later = buildDailyPlan({
      ...base,
      attempts: [...todays, ...allTried()],
      best: { 'reading/ac-t01-p1': { pct: 9 / 13, at: at(TODAY, 9), count: 1 } },
      srs: { total: 9, learned: 2, due: 0, decks: new Set() },
    });
    expect(later.blocks.map((b) => b.id)).toEqual(fresh.blocks.map((b) => b.id));
    expect(later.blocks.find((b) => b.id === 'main')?.route).toBe('/reading/ac-t01-p1');
    expect(later.blocks.filter((b) => b.done).map((b) => b.id)).toEqual(['words', 'main']);
    expect(later.doneCount).toBe(2);
    expect(later.complete).toBe(false);
  });

  it('counts a set of the same skill picked from the hub', () => {
    const attempts = [attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 9, total: 13, at: at(TODAY, 9) }), ...allTried()];
    const plan = buildDailyPlan(input({ attempts, dailyGoalMin: 60 }));
    expect(plan.blocks.find((b) => b.id === 'main')?.done).toBe(true);
  });

  it('does not count yesterday', () => {
    const attempts = [attempt({ kind: 'reading', refId: 'ac-t01-p1', correct: 9, total: 13, at: ago(1, 23) }), ...allTried()];
    const plan = buildDailyPlan(input({ attempts, dailyGoalMin: 60 }));
    expect(plan.doneCount).toBe(0);
  });

  it('the next step opens the first unfinished block', () => {
    const base = input({ attempts: allTried(), dailyGoalMin: 60, srs: { total: 9, learned: 2, due: 3, decks: new Set() } });
    const ctx = makeCtx({ bank, attempts: base.attempts, srs: base.srs });
    const plan = buildDailyPlan(base);
    const step = computeNextStep(ctx, plan);
    expect(step.reason).toBe('plan');
    expect(step.route).toBe('/vocabulary/review');
    expect(step.cta).toBe('Start');
    expect(step.blockId).toBe('words');

    const attempts = [attempt({ kind: 'vocabulary', refId: 'all', mode: 'review', at: at(TODAY, 8) }), ...allTried()];
    const after = buildDailyPlan({ ...base, attempts });
    const next = computeNextStep(makeCtx({ bank, attempts, srs: base.srs }), after);
    expect(next.blockId).toBe('main');
    expect(next.cta).toBe('Continue');
  });
});

describe('buildDailyPlan: placement bands', () => {
  it('labels a band from the placement test, and practice replaces it', () => {
    // Writing practised but never self-rated, so its band comes from the placement test.
    const attempts = [
      attempt({ kind: 'listening', refId: 'ls-t01-p1', correct: 10, total: 10, at: ago(1, 9) }),
      attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 13, total: 13, at: ago(1, 10) }),
      attempt({ kind: 'writing', refId: 't1-bar-1', at: ago(1, 11) }),
      attempt({ kind: 'speaking', refId: 'p1-work', band: 7, at: ago(1, 12) }),
    ].sort((a, b) => b.at - a.at);
    const placed = buildDailyPlan(input({ attempts, dailyGoalMin: 60, placement: { writing: 5 } }));
    expect(placed.blocks.find((b) => b.id === 'main')?.why).toBe('Writing is furthest below your target: about 5.0 (from your placement test) against 7.0');

    const rated = [attempt({ kind: 'writing', refId: 't1-bar-1', band: 6, at: ago(2) }), ...attempts];
    const practised = buildDailyPlan(input({ attempts: rated, dailyGoalMin: 60, placement: { writing: 5 } }));
    expect(practised.blocks.find((b) => b.id === 'main')?.why).toBe('Writing is furthest below your target: about 6.0 against 7.0');
  });
});
