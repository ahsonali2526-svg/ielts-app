import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/content';
import { columnOrder, tileOrder } from './shuffle';
import { createSession, fixedInReview, reviewCount, sessionProgress, sessionReducer, sessionResult, type SessionAction, type SessionState } from './session';

const ex = (id: string): Exercise => ({ kind: 'mcq', id, prompt: id, options: ['a', 'b'], answer: 0, explanation: 'x' });
const three = [ex('one'), ex('two'), ex('three')];

function run(state: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce(sessionReducer, state);
}
const right: SessionAction = { type: 'check', correct: true, given: 'a', expected: 'a' };
const wrong: SessionAction = { type: 'check', correct: false, given: 'b', expected: 'a' };
const next: SessionAction = { type: 'continue' };

describe('session reducer', () => {
  it('walks through every exercise and ends', () => {
    const s = run(createSession(three), right, next, right, next, right, next);
    expect(s.phase).toBe('done');
    const r = sessionResult(s, 42.4);
    expect(r).toMatchObject({ correct: 3, total: 3, seconds: 42, wrong: [], bestStreak: 3, endedEarly: false });
  });

  it('brings a wrong answer back once in a review round, without changing the score', () => {
    let s = run(createSession(three), wrong);
    expect(s.items).toHaveLength(4);
    expect(reviewCount(s)).toBe(1);
    s = run(s, next, right, next, right, next);
    expect(s.phase).toBe('review-intro');
    s = run(s, { type: 'start-review' });
    expect(s.phase).toBe('answering');
    expect(s.items[s.index]?.round).toBe('review');
    // Wrong again in the review round: it does not come back a second time.
    s = run(s, wrong, next);
    expect(s.phase).toBe('done');
    expect(s.items).toHaveLength(4);
    const r = sessionResult(s, 10);
    expect(r.correct).toBe(2);
    expect(r.total).toBe(3);
    expect(r.wrong.map((e) => e.id)).toEqual(['one']);
    expect(r.answers).toHaveLength(4);
  });

  it('remembers fixes made in the review round', () => {
    const s = run(createSession(three), wrong, next, right, next, right, next, { type: 'start-review' }, right, next);
    const r = sessionResult(s, 5);
    expect(fixedInReview(r.answers, three[0] as Exercise)).toBe(true);
    expect(fixedInReview(r.answers, three[1] as Exercise)).toBe(false);
  });

  it('can turn the review round off', () => {
    const s = run(createSession(three, { review: false }), wrong, next, right, next, right, next);
    expect(s.phase).toBe('done');
    expect(s.items).toHaveLength(3);
  });

  it('counts streaks of correct answers', () => {
    const s = run(createSession([...three, ex('four')]), right, next, right, next, wrong, next, right, next);
    expect(s.bestStreak).toBe(2);
    expect(s.streak).toBe(1);
  });

  it('reports progress that grows with the review round', () => {
    let s = createSession(three);
    expect(sessionProgress(s)).toEqual({ done: 0, total: 3 });
    s = run(s, wrong);
    expect(sessionProgress(s)).toEqual({ done: 1, total: 4 });
    s = run(s, next);
    expect(sessionProgress(s)).toEqual({ done: 1, total: 4 });
  });

  it('hearts run out without blocking practice', () => {
    let s = run(createSession(three, { lives: 1 }), wrong);
    expect(s.lives).toBe(0);
    s = run(s, next);
    expect(s.phase).toBe('out-of-lives');
    s = run(s, { type: 'refill' });
    expect(s.lives).toBe(1);
    expect(s.phase).toBe('answering');
    expect(s.index).toBe(1);
  });

  it('finishing early marks the result', () => {
    const s = run(createSession(three, { lives: 1 }), wrong, next, { type: 'finish' });
    expect(s.phase).toBe('done');
    expect(sessionResult(s, 3).endedEarly).toBe(true);
  });

  it('ignores actions in the wrong phase', () => {
    const s = createSession(three);
    expect(run(s, next)).toBe(s);
    const checked = run(s, right);
    expect(run(checked, right)).toBe(checked);
    expect(createSession([]).phase).toBe('done');
  });
});

describe('tile and column shuffles', () => {
  const tokens = ['How often', 'do', 'you', 'use', 'public transport?'];

  it('is deterministic for a seed and never shows the correct order', () => {
    expect(tileOrder(tokens, 'a')).toEqual(tileOrder(tokens, 'a'));
    for (let seed = 0; seed < 200; seed += 1) {
      const order = tileOrder(tokens, seed);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(order.map((i) => tokens[i]).join(' ')).not.toBe(tokens.join(' '));
    }
  });

  it('treats repeated words as the same tile reading', () => {
    const repeated = ['the', 'the', 'cat'];
    for (let seed = 0; seed < 50; seed += 1) {
      expect(tileOrder(repeated, seed).map((i) => repeated[i]).join(' ')).not.toBe('the the cat');
    }
    expect(tileOrder(['so', 'so'], 1)).toEqual([0, 1]);
  });

  it('never leaves every match partner lined up', () => {
    const rights = ['fact', 'habit', 'now', 'temporary'];
    for (let seed = 0; seed < 100; seed += 1) {
      const order = columnOrder(rights, seed);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(order.every((r, i) => r === i)).toBe(false);
    }
    expect(columnOrder(['x'], 1)).toEqual([0]);
  });
});
