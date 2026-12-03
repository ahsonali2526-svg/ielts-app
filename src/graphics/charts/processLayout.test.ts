import { describe, expect, it } from 'vitest';
import { boxesOverlap } from './geometry';
import { columnsFor, layoutLoop, layoutProcess, layoutRing, layoutSnake, type ProcessStep } from './processLayout';

const steps = (count: number): ProcessStep[] =>
  Array.from({ length: count }, (_, i) => ({ label: `Step number ${i + 1}`, detail: 'A short sentence that explains what happens here.', icon: 'gear' }));

function expectNoOverlaps(cards: { x: number; y: number; w: number; h: number }[]) {
  for (let i = 0; i < cards.length; i += 1) {
    for (let j = i + 1; j < cards.length; j += 1) {
      const a = cards[i];
      const b = cards[j];
      if (a && b) expect(boxesOverlap(a, b)).toBe(false);
    }
  }
}

describe('columnsFor', () => {
  it('uses one column on phones and up to four on desktop', () => {
    expect(columnsFor(360, 7)).toBe(1);
    expect(columnsFor(600, 7)).toBe(2);
    expect(columnsFor(800, 7)).toBe(3);
    expect(columnsFor(1100, 7)).toBe(4);
    expect(columnsFor(1100, 3)).toBe(3);
  });
});

describe('layoutSnake', () => {
  it('snakes rows: every second row runs right to left', () => {
    const L = layoutSnake(steps(7), 1000);
    expect(L.columns).toBe(4);
    expect(L.cards).toHaveLength(7);
    const [c0, c1, , c3, c4] = L.cards;
    expect(c1 && c0 && c1.x > c0.x).toBe(true);
    expect(c4 && c3 && c4.y > c3.y).toBe(true);
    expect(c4?.x).toBe(c3?.x); // the turn goes straight down
    expect(L.cards[5] && c4 && L.cards[5].x < c4.x).toBe(true);
    expectNoOverlaps(L.cards);
  });

  it('joins every step to the next with one arrow, and stays inside its width', () => {
    for (const width of [300, 520, 760, 1100]) {
      const L = layoutSnake(steps(9), width);
      expect(L.arrows).toHaveLength(8);
      for (const c of L.cards) expect(c.x + c.w).toBeLessThanOrEqual(L.width + 0.5);
      expect(L.height).toBeGreaterThan(0);
      expectNoOverlaps(L.cards);
    }
  });

  it('wraps labels to the card width', () => {
    const L = layoutSnake([{ label: 'Molten glass is blown into moulds and cooled slowly' }, { label: 'b' }, { label: 'c' }, { label: 'd' }], 320);
    expect(L.cards[0]?.labelLines.length).toBeGreaterThan(1);
  });
});

describe('cycles', () => {
  it('sets a cycle round a ring on wide screens', () => {
    const L = layoutProcess(steps(6), 'cycle', 1000);
    expect(L.mode).toBe('ring');
    expect(L.arrows).toHaveLength(6);
    expect(L.ring).toBeDefined();
    expect(L.centre).toBeDefined();
    expectNoOverlaps(L.cards);
    for (const c of L.cards) {
      expect(c.x).toBeGreaterThanOrEqual(-0.5);
      expect(c.x + c.w).toBeLessThanOrEqual(L.width + 0.5);
      expect(c.y).toBeGreaterThanOrEqual(-0.5);
      expect(c.y + c.h).toBeLessThanOrEqual(L.height + 0.5);
    }
  });

  it('falls back to a column with a return arrow on phones', () => {
    expect(layoutRing(steps(6), 360)).toBeNull();
    const L = layoutProcess(steps(6), 'cycle', 360);
    expect(L.mode).toBe('loop');
    expect(L.arrows).toHaveLength(6); // five steps down plus the way back
    const back = L.arrows[L.arrows.length - 1];
    expect(back?.tip.angle).toBe(180);
    expect(layoutLoop(steps(4), 360).cards.every((c) => c.x + c.w <= 360 - 20)).toBe(true);
  });

  it('keeps linear processes linear', () => {
    expect(layoutProcess(steps(5), 'linear', 1000).mode).toBe('snake');
  });
});
