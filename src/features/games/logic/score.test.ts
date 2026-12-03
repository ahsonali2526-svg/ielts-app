import { describe, expect, it } from 'vitest';
import { accuracy, comboMultiplier, EMPTY_SCORE, scoreHit, scoreMiss, scorePenalty, speedBonus, starsFor, verdict } from './score';

describe('combo multiplier', () => {
  it('steps up at 3, 6 and 10 in a row', () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 25].map(comboMultiplier)).toEqual([1, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('scoreHit / scoreMiss / scorePenalty', () => {
  it('multiplies base plus bonus by the new combo', () => {
    let s = EMPTY_SCORE;
    s = scoreHit(s); // 1 in a row: x1
    s = scoreHit(s); // x1
    s = scoreHit(s, 100, 50); // 3 in a row: x2 -> 300
    expect(s.score).toBe(500);
    expect(s.lastGain).toBe(300);
    expect(s.combo).toBe(3);
    expect(s.bestCombo).toBe(3);
    expect(s.correct).toBe(3);
  });

  it('a miss resets the combo but keeps the best combo and the score', () => {
    const s = scoreMiss(scoreHit(scoreHit(EMPTY_SCORE)));
    expect(s.combo).toBe(0);
    expect(s.bestCombo).toBe(2);
    expect(s.score).toBe(200);
    expect(s.wrong).toBe(1);
    expect(s.tick).toBe(3);
  });

  it('a penalty never takes the score below zero and keeps the combo', () => {
    const s = scorePenalty(scoreHit(EMPTY_SCORE), 250);
    expect(s.score).toBe(0);
    expect(s.lastGain).toBe(-100);
    expect(s.combo).toBe(1);
  });

  it('ignores negative bases and bonuses', () => {
    expect(scoreHit(EMPTY_SCORE, -50, -10).score).toBe(0);
  });
});

describe('speedBonus', () => {
  it('is full when fast, zero when slow, linear between', () => {
    expect(speedBonus(1000)).toBe(50);
    expect(speedBonus(4000)).toBe(25);
    expect(speedBonus(9000)).toBe(0);
    expect(speedBonus(Number.NaN)).toBe(0);
    expect(speedBonus(-5)).toBe(0);
    expect(speedBonus(3000, { fast: 1000, slow: 5000, max: 100 })).toBe(50);
  });
});

describe('stars and accuracy', () => {
  it('gives stars by accuracy', () => {
    expect([0, 0.39, 0.4, 0.69, 0.7, 0.89, 0.9, 1].map(starsFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
    expect(starsFor(Number.NaN)).toBe(0);
  });
  it('accuracy is safe with zero totals and clamps', () => {
    expect(accuracy(3, 0)).toBe(0);
    expect(accuracy(3, 4)).toBe(0.75);
    expect(accuracy(5, 4)).toBe(1);
  });
  it('has a headline for every star count', () => {
    expect(new Set([0, 1, 2, 3].map((n) => verdict(n as 0 | 1 | 2 | 3))).size).toBe(4);
  });
});
