import { describe, expect, it } from 'vitest';
import { initialProfile } from '@/store/profile';
import {
  GOAL_OPTIONS,
  STEP_COUNT,
  bandMeaning,
  canContinue,
  clampStep,
  clampTarget,
  draftFromProfile,
  emptyDraft,
  headlineNumbers,
  planSummary,
  profilePatch,
  requirementExamples,
  requirementRange,
  snapGoal,
  type Draft,
} from '../logic';

const TODAY = '2026-11-28';
const d = (patch: Partial<Draft> = {}): Draft => ({ ...emptyDraft(), ...patch });

describe('steps', () => {
  it('has eight steps and clamps indices', () => {
    expect(STEP_COUNT).toBe(8);
    expect(clampStep(-3)).toBe(0);
    expect(clampStep(99)).toBe(7);
    expect(clampStep(Number.NaN)).toBe(0);
    expect(clampStep(2.7)).toBe(2);
  });

  it('blocks only the steps that need an answer', () => {
    expect(canContinue('welcome', d(), TODAY)).toBe(true);
    expect(canContinue('name', d(), TODAY)).toBe(true);
    expect(canContinue('module', d(), TODAY)).toBe(false);
    expect(canContinue('module', d({ module: 'general' }), TODAY)).toBe(true);
    expect(canContinue('level', d(), TODAY)).toBe(false);
    expect(canContinue('level', d({ currentBand: 'unknown' }), TODAY)).toBe(true);
    expect(canContinue('goal', d(), TODAY)).toBe(false);
    expect(canContinue('goal', d({ dailyGoalMin: 30 }), TODAY)).toBe(true);
  });

  it('accepts a missing or future test date but not a past one', () => {
    expect(canContinue('date', d(), TODAY)).toBe(true);
    expect(canContinue('date', d({ testDate: '2027-01-10' }), TODAY)).toBe(true);
    expect(canContinue('date', d({ testDate: TODAY }), TODAY)).toBe(true);
    expect(canContinue('date', d({ testDate: '2026-11-01' }), TODAY)).toBe(false);
    expect(canContinue('date', d({ testDate: '2026-11-01', notBooked: true }), TODAY)).toBe(true);
  });
});

describe('draft and profile', () => {
  it('clamps the target to 5.0 to 9.0 in halves', () => {
    expect(clampTarget(4)).toBe(5);
    expect(clampTarget(9.5)).toBe(9);
    expect(clampTarget(6.7)).toBe(6.5);
    expect(clampTarget(Number.NaN)).toBe(7);
  });

  it('pre-fills from a saved profile for "Edit your goals"', () => {
    const p = { ...initialProfile().profile, name: 'Sam ', module: 'general' as const, targetBand: 7.5, currentBand: 6, testDate: '2027-02-01', dailyGoalMin: 45, onboarded: true };
    expect(draftFromProfile(p)).toEqual({ name: 'Sam', module: 'general', targetBand: 7.5, currentBand: 6, testDate: '2027-02-01', notBooked: false, dailyGoalMin: 45 });
    expect(draftFromProfile({ ...p, currentBand: null, testDate: null })).toMatchObject({ currentBand: 'unknown', notBooked: true });
    // Values from Settings that the cards do not offer are snapped, so a card is always selected.
    expect(draftFromProfile({ ...p, currentBand: 9, dailyGoalMin: 5 })).toMatchObject({ currentBand: 8.5, dailyGoalMin: 10 });
    expect(draftFromProfile({ ...p, currentBand: 3.2, dailyGoalMin: 90 })).toMatchObject({ currentBand: 4, dailyGoalMin: 60 });
  });

  it('builds the profile patch: onboarded, createdAt kept for returning learners', () => {
    const fresh = profilePatch(d({ name: ' Ana ', module: 'general', targetBand: 6.5, currentBand: 5, testDate: '2027-01-01', dailyGoalMin: 20 }), { onboarded: false, createdAt: '2020-01-01' }, TODAY);
    expect(fresh).toEqual({ name: 'Ana', module: 'general', targetBand: 6.5, currentBand: 5, testDate: '2027-01-01', dailyGoalMin: 20, onboarded: true, createdAt: TODAY });
    const back = profilePatch(d({ currentBand: 'unknown', notBooked: true, testDate: '2027-01-01' }), { onboarded: true, createdAt: '2026-01-05' }, TODAY);
    expect(back).toMatchObject({ module: 'academic', currentBand: null, testDate: null, dailyGoalMin: 20, createdAt: '2026-01-05' });
    expect(profilePatch(d({ testDate: '2025-01-01' }), { onboarded: false, createdAt: TODAY }, TODAY).testDate).toBeNull();
  });
});

describe('bands and requirements', () => {
  it('explains whole and half bands in plain words', () => {
    expect(bandMeaning(7).title).toBe('Good');
    expect(bandMeaning(7).description).toMatch(/Effective command/);
    expect(bandMeaning(6.5).title).toBe('Between Competent and Good');
    expect(bandMeaning(9).title).toBe('Expert');
  });

  it('reads the first band figure or range from a requirement', () => {
    expect(requirementRange('6.0-6.5 overall, 5.5-6.0 per skill')).toEqual([6, 6.5]);
    expect(requirementRange('CLB 7 in all four = 6.0 in each skill')).toEqual([6, 6]);
    expect(requirementRange('7.5 overall, 7.0 per skill')).toEqual([7.5, 7.5]);
    expect(requirementRange('A1 / A2 / B1 pass')).toBeNull();
  });

  const list = [
    { purpose: 'Uni A', country: 'United Kingdom', testType: 'Academic', typical: '7.0 overall', confidence: 'low' },
    { purpose: 'Uni B', country: 'United Kingdom', testType: 'Academic', typical: '7.0 overall', confidence: 'high' },
    { purpose: 'Uni C', country: 'Canada', testType: 'Academic', typical: '6.5-7.5 overall', confidence: 'low' },
    { purpose: 'Visa', country: 'Canada', testType: 'General Training', typical: '7.0 each', confidence: 'high' },
    { purpose: 'Far', country: 'Australia', testType: 'Academic', typical: '5.0 overall', confidence: 'high' },
  ];

  it('picks requirements that fit the band and the test type, one per country first', () => {
    const academic = requirementExamples(7, 'academic', 3, list).map((r) => r.purpose);
    expect(academic).toEqual(['Uni B', 'Uni C', 'Uni A']);
    expect(requirementExamples(7, 'general', 3, list).map((r) => r.purpose)).toEqual(['Visa']);
    expect(requirementExamples(9, 'academic', 3, list)).toEqual([]);
  });

  it('finds real examples in facts.json for common targets', () => {
    expect(requirementExamples(6.5, 'academic').length).toBeGreaterThan(0);
    expect(requirementExamples(6, 'general').length).toBeGreaterThan(0);
  });
});

describe('plan', () => {
  it('snaps minutes to a goal option', () => {
    expect(GOAL_OPTIONS.map((g) => g.minutes)).toEqual([10, 20, 30, 45, 60]);
    expect(snapGoal(5)).toBe(10);
    expect(snapGoal(21)).toBe(30);
    expect(snapGoal(500)).toBe(60);
  });

  it('works out the gap, days left and a suggested daily time', () => {
    const p = planSummary(d({ currentBand: 5.5, targetBand: 7, testDate: '2027-02-26', dailyGoalMin: 20 }), TODAY);
    expect(p.gap).toBe(1.5);
    expect(p.daysLeft).toBe(90);
    expect(p.suggestedMin).toBe(60);
    expect(p.goalBelowSuggestion).toBe(true);
  });

  it('keeps a light habit when the target is reached and plans one band when the level is unknown', () => {
    expect(planSummary(d({ currentBand: 7.5, targetBand: 7 }), TODAY)).toMatchObject({ gap: 0, suggestedMin: 10, weeksAtGoal: null });
    const unknown = planSummary(d({ currentBand: 'unknown', notBooked: true, dailyGoalMin: 30 }), TODAY);
    expect(unknown).toMatchObject({ gap: null, daysLeft: null, suggestedMin: 20, goalBelowSuggestion: false });
    expect(unknown.weeksAtGoal).toBeGreaterThan(0);
  });

  it('ignores a past test date', () => {
    expect(planSummary(d({ testDate: '2026-01-01' }), TODAY).daysLeft).toBeNull();
  });
});

describe('welcome numbers', () => {
  it('shows live counts and drops empty ones', () => {
    expect(headlineNumbers({ vocabItems: 3030, questions: 1610, modelAnswers: 0 }).map((n) => n.key)).toEqual(['words', 'questions']);
    expect(headlineNumbers(undefined)).toEqual([]);
  });
});
