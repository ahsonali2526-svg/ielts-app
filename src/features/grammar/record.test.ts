import { beforeEach, describe, expect, it } from 'vitest';
import type { MistakeItem } from '@/content';
import { createSession, fromMistakes, sessionReducer, sessionResult } from '@/engine/exercises';
import { xpFor } from '@/lib/gamification';
import { resetAll, useProgress } from '@/store';
import { quizLimit } from './logic';
import { recordQuickFire } from './record';

const items: MistakeItem[] = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, category: 'tenses', wrong: `Wrong ${i}.`, right: `Right ${i}.`, why: `Why ${i}.` }));

/** A finished round where the first `wrong` answers were wrong and the rest right, taking `seconds`. */
function round(wrong: number, seconds: number) {
  const exercises = fromMistakes(items, { count: 10, seed: 1 });
  let s = createSession(exercises, { review: false });
  exercises.forEach((_, i) => {
    s = sessionReducer(s, { type: 'check', correct: i >= wrong, given: 'x', expected: 'y' });
    s = sessionReducer(s, { type: 'continue' });
  });
  return sessionResult(s, seconds);
}

describe('recordQuickFire', () => {
  beforeEach(() => resetAll());

  it('adds the speed bonus to the XP of a fast, accurate round', () => {
    const limit = quizLimit(10);
    const out = recordQuickFire(round(1, 40), { limit, category: 'tenses' });
    expect(out.bonus).toBe(30);
    const base = xpFor({ kind: 'grammar', refId: 'mistakes', seconds: 40, correct: 9, total: 10 });
    expect(out.xp).toBe(base + 30);
    const [attempt] = useProgress.getState().attempts;
    expect(attempt).toMatchObject({ kind: 'grammar', refId: 'mistakes', mode: 'quick-fire', correct: 9, total: 10, xp: base + 30 });
    expect(attempt?.detail).toMatchObject({ bonus: 30, category: 'tenses' });
    expect(out.logged).toBe(1);
    expect(useProgress.getState().mistakes.map((m) => m.key)).toEqual([expect.stringMatching(/^grammar\/mistakes#mistake-m\d$/)]);
  });

  it('gives no bonus when slow, and resolves slips put right later', () => {
    const first = recordQuickFire(round(10, 500), { limit: quizLimit(10) });
    expect(first.bonus).toBe(0);
    expect(useProgress.getState().mistakes.filter((m) => !m.resolved)).toHaveLength(10);
    // Past the store's de-duplication window is not needed: a different score is a different attempt.
    recordQuickFire(round(0, 500), { limit: quizLimit(10) });
    expect(useProgress.getState().mistakes.filter((m) => !m.resolved)).toHaveLength(0);
  });
});
