import { describe, expect, it } from 'vitest';
import { computeNextStep, firstSteps, pathSteps, questActivity, questToChase, showFirstSteps } from '../logic/nextStep';
import { EMPTY_BANDS, attempt, makeCtx, quest } from './fixtures';

describe('first steps', () => {
  it('offers the format guide, a first passage and 10 words', () => {
    const steps = firstSteps(makeCtx());
    expect(steps.map((s) => s.id)).toEqual(['format', 'reading', 'words']);
    expect(steps[0]?.label).toBe('Read “The test format at a glance”');
    expect(steps[1]?.activity.route).toBe('/reading/ac-t01-p1');
    expect(steps.every((s) => !s.done)).toBe(true);
  });

  it('ticks steps as they are done and hides once settled', () => {
    const ctx = makeCtx({ done: { 'guide/overview-format': 1 }, srs: { total: 10, learned: 0, due: 0, decks: new Set(['deck-a']) } });
    const steps = firstSteps(ctx);
    expect(steps.map((s) => s.done)).toEqual([true, false, true]);
    expect(showFirstSteps(ctx)).toBe(true);
    const all = makeCtx({ ...ctx, attempts: [attempt({ kind: 'reading', refId: 'ac-t01-p1' })] });
    expect(showFirstSteps(all)).toBe(false);
  });

  it('pathSteps continues beyond the first three', () => {
    const ids = pathSteps(makeCtx()).map((s) => s.id);
    expect(ids.slice(3)).toEqual(['listening', 'grammar', 'speaking', 'task1', 'task2', 'mock']);
  });
});

describe('quests', () => {
  it('chases the unfinished quest closest to done', () => {
    const qs = [quest({ id: 'a', kind: 'reading', target: 2 }, { value: 0 }), quest({ id: 'b', kind: 'listening', target: 2 }, { value: 1 }), quest({ id: 'c', kind: 'any' }, { value: 1 })];
    expect(questToChase(qs)?.quest.id).toBe('b');
    expect(questToChase([qs[2]].filter((q) => q !== undefined))).toBeUndefined();
  });
  it('maps "any" quests to the focus skill', () => {
    const ctx = makeCtx();
    expect(questActivity(ctx, quest({ id: 'x', kind: 'any' })).kind).toBe('listening');
    expect(questActivity(ctx, quest({ id: 'y', kind: 'grammar' })).route).toBe('/grammar/present-perfect');
  });
});

describe('computeNextStep', () => {
  it('starts a new learner on the first step', () => {
    const step = computeNextStep(makeCtx());
    expect(step.reason).toBe('start');
    expect(step.cta).toBe('Start here');
    expect(step.route).toBe('/guide/article/overview-format');
  });

  it('resumes an unfinished set before anything else', () => {
    const ctx = makeCtx({
      inProgress: { 'reading/ac-t01-p2': { answers: { 1: 'A', 2: '' }, elapsed: 120, at: 5 } },
      quests: [quest({ id: 'q', kind: 'grammar' })],
    });
    const step = computeNextStep(ctx);
    expect(step.reason).toBe('resume');
    expect(step.route).toBe('/reading/ac-t01-p2');
    expect(step.cta).toBe('Continue');
  });

  it('then today\'s unfinished quest', () => {
    const ctx = makeCtx({ attempts: [attempt({ kind: 'reading', refId: 'ac-t01-p1' })], quests: [quest({ id: 'q', kind: 'grammar', title: 'Do a grammar lesson' })] });
    const step = computeNextStep(ctx);
    expect(step.reason).toBe('quest');
    expect(step.lead).toBe("Today's quest: Do a grammar lesson");
    expect(step.kind).toBe('grammar');
  });

  it('then the learning path, then the focus skill', () => {
    const ctx = makeCtx({ attempts: [attempt({ kind: 'reading', refId: 'ac-t01-p1' })], quests: [quest({ id: 'q', kind: 'grammar' }, { done: true, value: 1 })] });
    expect(computeNextStep(ctx).reason).toBe('path');

    const kinds = ['reading', 'listening', 'grammar', 'speaking', 'mock'] as const;
    const finished = makeCtx({
      attempts: kinds.map((kind) => attempt({ kind, refId: 'x' })),
      done: { 'guide/overview-format': 1, 'grammar/present-perfect': 1, 'writing/t1-bar-1': 1, 'writing/t2-education-1': 1 },
      srs: { total: 12, learned: 5, due: 0, decks: new Set(['deck-a']) },
      bands: { listening: 7, reading: 7, writing: 5.5, speaking: 6.5, overall: 6.5 },
    });
    const step = computeNextStep(finished);
    expect(step.reason).toBe('focus');
    expect(step.kind).toBe('writing');
    expect(step.lead).toBe('Your focus skill: Writing');
  });

  it('suggests an untried skill when its band is unknown', () => {
    const finished = makeCtx({
      attempts: (['reading', 'listening', 'grammar', 'speaking', 'mock'] as const).map((kind) => attempt({ kind, refId: 'x' })),
      done: { 'guide/overview-format': 1, 'grammar/present-perfect': 1, 'writing/t1-bar-1': 1, 'writing/t2-education-1': 1 },
      srs: { total: 12, learned: 5, due: 0, decks: new Set() },
      bands: { ...EMPTY_BANDS, listening: 6, reading: 6 },
    });
    expect(computeNextStep(finished).lead).toBe('Time to try Writing');
  });
});
