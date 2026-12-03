import { describe, expect, it } from 'vitest';
import type { Attempt } from '@/store';
import {
  attemptInput, clampSeconds, lastAnswer, makeSubmission, MAX_SECONDS, needsNewSubmission, newClock, readActive, readClock,
  startClock, stopClock, TEXT_CAP, touchClock,
} from '../session';
import { hintProgress, initialStep, isTaskStep, revealOne } from '../steps';

describe('submissions', () => {
  it('needs text, and a change from the last submission', () => {
    expect(needsNewSubmission(null, '   ')).toBe(false);
    expect(needsNewSubmission(null, 'Hello')).toBe(true);
    const first = makeSubmission(null, 'Hello  world', 2, 30, 100);
    expect(needsNewSubmission(first, 'Hello world')).toBe(false);
    expect(needsNewSubmission(first, 'Hello world again')).toBe(true);
  });

  it('numbers submissions and clamps time', () => {
    const a = makeSubmission(null, 'x', 1, 12.4, 1);
    const b = makeSubmission(a, 'y', 1, 1e9, 2);
    expect(a).toMatchObject({ n: 1, seconds: 12, recorded: false });
    expect(b).toMatchObject({ n: 2, seconds: MAX_SECONDS });
    expect(clampSeconds(Number.NaN)).toBe(0);
    expect(clampSeconds(-5)).toBe(0);
  });

  it('builds the recordAttempt payload with the band, word count and capped text', () => {
    const sub = makeSubmission(null, 'w '.repeat(5000), 5000, 600, 1);
    const input = attemptInput({ kind: 'task2', id: 't2-x', title: 'X' }, sub, 6.5, { task: 6, coherence: 7 });
    expect(input).toMatchObject({ kind: 'writing', refId: 't2-x', title: 'X', seconds: 600, band: 6.5, mode: 'task2' });
    expect(input.detail).toMatchObject({ words: 5000, task: 'task2', criteria: { task: 6, coherence: 7 } });
    expect(String(input.detail?.text).length).toBe(TEXT_CAP);
  });

  it('leaves the band out when there is none', () => {
    const input = attemptInput({ kind: 'letter', id: 'l', title: 'L' }, makeSubmission(null, 'Dear Sam', 2, 10, 1));
    expect('band' in input).toBe(false);
    expect(input.detail && 'criteria' in input.detail).toBe(false);
  });

  it('finds the last finished answer for an item', () => {
    const attempts: Attempt[] = [
      { id: '1', kind: 'writing', refId: 'other', title: '', at: 9, seconds: 1, xp: 1, detail: { text: 'no' } },
      { id: '2', kind: 'writing', refId: 'me', title: '', at: 8, seconds: 1, xp: 1 },
      { id: '3', kind: 'writing', refId: 'me', title: '', at: 7, seconds: 1, xp: 1, band: 6, detail: { text: 'one two three' } },
    ];
    expect(lastAnswer(attempts, 'me')).toEqual({ text: 'one two three', words: 3, at: 7, band: 6 });
    expect(lastAnswer(attempts, 'none')).toBeNull();
  });
});

describe('active clock', () => {
  it('banks runs and pauses', () => {
    let c = startClock(newClock(), 0);
    c = stopClock(c, 5000);
    expect(readClock(c, 99_000)).toBe(5);
    c = startClock(c, 10_000);
    expect(readClock(c, 12_000)).toBe(7);
  });

  it('leaves out idle gaps longer than the limit', () => {
    const idle = 90_000;
    let c = touchClock(newClock(), null, 0, idle);
    c = touchClock(c, 0, 30_000, idle);
    // Away for ten minutes, then typing again.
    c = touchClock(c, 30_000, 630_000, idle);
    expect(readActive(c, 630_000, 640_000, idle)).toBe(40);
    // An idle tail is not counted either.
    expect(readActive(c, 630_000, 2_000_000, idle)).toBe(30);
  });
});

describe('steps', () => {
  it('starts from the link, else from the draft state', () => {
    expect(initialStep('model', false)).toBe('model');
    expect(initialStep('bogus', true)).toBe('write');
    expect(initialStep(null, false)).toBe('plan');
    expect(isTaskStep('review')).toBe(true);
  });

  it('reveals hints one at a time without passing the end', () => {
    expect(revealOne(0, 3)).toBe(1);
    expect(revealOne(3, 3)).toBe(3);
    expect(hintProgress(2, 4)).toEqual({ shown: 2, total: 4, done: false, pct: 50 });
    expect(hintProgress(9, 4).done).toBe(true);
    expect(hintProgress(0, 0)).toEqual({ shown: 0, total: 0, done: false, pct: 0 });
  });
});
