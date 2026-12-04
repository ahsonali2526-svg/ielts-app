/** The placement test's footprint in the stores: the profile record, the estimate fallback and the old record's removal. */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearMemoryStorage } from '@/lib/storage';
import { exportAll, importAll, resetAll } from './backup';
import { useBands } from './hooks';
import { cleanPlacement, emptyPlacement, takenPlacement, useProfile } from './profile';
import { cleanProgress, estimateBands, initialProgress, useProgress, type Attempt } from './progress';

let clock = new Date(2026, 10, 27, 12, 0).getTime();
function att(over: Partial<Attempt> & Pick<Attempt, 'kind'>): Attempt {
  clock -= 60_000;
  return { id: `a${clock}`, refId: 'x', title: 'Untitled', at: clock, seconds: 60, xp: 10, ...over };
}

const placement = { listening: 6, reading: 6.5, writing: 5.5, speaking: null };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 27, 10, 0));
  resetAll();
});

afterEach(() => {
  vi.useRealTimers();
  clearMemoryStorage();
});

describe('estimateBands with a placement test', () => {
  it('fills unpractised skills from the placement and says which ones', () => {
    const bands = estimateBands([], 'academic', placement);
    expect(bands).toEqual({ listening: 6, reading: 6.5, writing: 5.5, speaking: null, overall: null, fromPlacement: ['listening', 'reading', 'writing'] });
  });

  it('lets real practice replace the placement band, skill by skill', () => {
    const attempts = [att({ kind: 'listening', correct: 31, total: 40 }), att({ kind: 'speaking', band: 7 })];
    const bands = estimateBands(attempts, 'academic', placement);
    expect(bands.listening).toBe(7);
    expect(bands.speaking).toBe(7);
    expect(bands.reading).toBe(6.5);
    expect(bands.fromPlacement).toEqual(['reading', 'writing']);
    // All four known now (two practised, two placed): an overall appears.
    expect(bands.overall).toBe(6.5); // (7 + 6.5 + 5.5 + 7) / 4 = 6.5
  });

  it('keeps the exact old shape without a placement, or when practice covers everything', () => {
    expect(estimateBands([], 'academic', null)).toEqual({ listening: null, reading: null, writing: null, speaking: null, overall: null });
    expect('fromPlacement' in estimateBands([], 'academic')).toBe(false);
    const all = [att({ kind: 'listening', correct: 30, total: 40 }), att({ kind: 'reading', correct: 30, total: 40 }), att({ kind: 'writing', band: 6 }), att({ kind: 'speaking', band: 6 })];
    expect('fromPlacement' in estimateBands(all, 'academic', placement)).toBe(false);
  });

  it('ignores odd placement values', () => {
    expect(estimateBands([], 'academic', { listening: Number.NaN, reading: 0, writing: 6.3 })).toMatchObject({ listening: null, reading: null, writing: 6.5, fromPlacement: ['writing'] });
  });

  it('feeds useBands from the profile', () => {
    useProfile.getState().updateProfile({ placement: { date: '2026-11-27', bands: placement, languageBand: 6 } });
    const { result } = renderHook(() => useBands());
    expect(result.current).toMatchObject({ listening: 6, reading: 6.5, writing: 5.5, speaking: null, fromPlacement: ['listening', 'reading', 'writing'] });
  });
});

describe('profile.placement', () => {
  const none = { date: null, bands: { listening: null, reading: null, writing: null, speaking: null }, languageBand: null };

  it('is empty until a test is taken, then cleaned and kept', () => {
    expect(useProfile.getState().profile.placement).toEqual(none);
    expect(takenPlacement(useProfile.getState().profile.placement)).toBeNull();
    useProfile.getState().updateProfile({ placement: { date: '2026-11-27', bands: { listening: 6.2, reading: 12, writing: null, speaking: -1 }, languageBand: 5.5 } });
    const saved = { date: '2026-11-27', bands: { listening: 6, reading: 9, writing: null, speaking: null }, languageBand: 5.5 };
    expect(useProfile.getState().profile.placement).toEqual(saved);
    expect(takenPlacement(useProfile.getState().profile.placement)).toEqual(saved);
    useProfile.getState().updateProfile({ placement: emptyPlacement() });
    expect(takenPlacement(useProfile.getState().profile.placement)).toBeNull();
  });

  it('empties a placement that is malformed, undated or measured nothing', () => {
    expect(cleanPlacement('x')).toEqual(none);
    expect(cleanPlacement({ date: 'someday', bands: { listening: 6 } })).toEqual(none);
    expect(cleanPlacement({ date: '2026-11-27', bands: {}, languageBand: null })).toEqual(none);
    expect(cleanPlacement({ date: '2026-11-27T08:00:00', languageBand: 6 })).toEqual({ date: '2026-11-27', bands: { listening: null, reading: null, writing: null, speaking: null }, languageBand: 6 });
  });

  it('survives a reload, a backup and older saves without one', async () => {
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { name: 'Sam', placement: { date: '2026-11-20', bands: { reading: 7 }, languageBand: 6.5 } } }, version: 1 }));
    await useProfile.persist.rehydrate();
    const saved = { date: '2026-11-20', bands: { listening: null, reading: 7, writing: null, speaking: null }, languageBand: 6.5 };
    expect(useProfile.getState().profile.placement).toEqual(saved);
    const backup = exportAll();
    resetAll();
    expect(importAll(backup).ok).toBe(true);
    expect(useProfile.getState().profile.placement).toEqual(saved);
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { name: 'Lee' } }, version: 1 }));
    await useProfile.persist.rehydrate();
    expect(useProfile.getState().profile.placement).toEqual(none);
  });
});

describe('the old level check record', () => {
  const old = { id: 'lc', kind: 'grammar', refId: 'level-check', title: 'Level check', at: 5, seconds: 120, xp: 15, correct: 6, total: 10, band: 6, mode: 'placement' };
  const lesson = { id: 'gp', kind: 'grammar', refId: 'present-perfect', title: 'Present perfect', at: 4, seconds: 200, xp: 15, correct: 4, total: 10 };

  it('is removed from attempts, best scores, done, mistakes and saved sets', () => {
    const state = {
      ...initialProgress(),
      attempts: [old, lesson] as Attempt[],
      best: { 'grammar/level-check': { pct: 0.5, at: 5, count: 1 }, 'grammar/present-perfect': { pct: 0.4, at: 4, count: 1 } },
      done: { 'grammar/level-check': 5, 'grammar/present-perfect': 4 },
      mistakes: [{ key: 'm', kind: 'grammar' as const, refId: 'level-check', title: '', prompt: '', given: '', expected: '', explanation: '', at: 5, resolved: false }],
      inProgress: { 'grammar/level-check': { answers: {}, elapsed: 3, at: 5 } },
    };
    const clean = cleanProgress(state);
    expect(clean.attempts.map((a) => a.id)).toEqual(['gp']);
    expect(Object.keys(clean.best)).toEqual(['grammar/present-perfect']);
    expect(Object.keys(clean.done)).toEqual(['grammar/present-perfect']);
    expect(clean.mistakes).toEqual([]);
    expect(clean.inProgress).toEqual({});
  });

  it('is removed when progress loads', async () => {
    window.localStorage.setItem('c9.progress', JSON.stringify({ state: { attempts: [old], best: { 'grammar/level-check': { pct: 0.6, at: 5, count: 1 } }, done: { 'grammar/level-check': 5 } }, version: 1 }));
    await useProgress.persist.rehydrate();
    const p = useProgress.getState();
    expect(p.attempts).toEqual([]);
    expect(p.best).toEqual({});
    expect(p.done).toEqual({});
  });
});
