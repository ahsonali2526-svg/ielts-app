import { describe, expect, it } from 'vitest';
import {
  axisTitle, bandScale, clamp, decimalsForStep, formatNumber, formatTick, linearScale, niceDomain, niceStep, niceTicks,
  pointScale, tidy, unitParts,
} from './scale';

describe('niceStep', () => {
  it('picks 1, 2, 2.5 or 5 times a power of ten', () => {
    expect(niceStep(100, 5)).toBe(20);
    expect(niceStep(10, 4)).toBe(2.5);
    expect(niceStep(1, 5)).toBe(0.2);
    expect(niceStep(7, 7)).toBe(1);
    expect(niceStep(3200, 6)).toBe(1000);
  });

  it('falls back to 1 for empty or broken spans', () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(-5)).toBe(1);
    expect(niceStep(Number.NaN)).toBe(1);
    expect(niceStep(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

describe('niceTicks', () => {
  it('covers the data with round values', () => {
    expect(niceTicks(0, 284, 6)).toEqual([0, 50, 100, 150, 200, 250, 300]);
    expect(niceTicks(3, 97, 5)).toEqual([0, 20, 40, 60, 80, 100]);
  });

  it('never uses more intervals than asked for', () => {
    for (const [lo, hi] of [[0, 1], [0, 7], [13, 1987], [-42, 17], [0.001, 0.009], [1e6, 3.4e6]] as const) {
      for (const max of [3, 4, 5, 6, 8]) {
        const ticks = niceTicks(lo, hi, max);
        expect(ticks.length - 1).toBeLessThanOrEqual(max);
        expect(ticks[0]).toBeLessThanOrEqual(lo);
        expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(hi);
      }
    }
  });

  it('is free of floating point noise', () => {
    const ticks = niceTicks(0, 0.7, 7);
    expect(ticks).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
  });

  it('opens a flat series into a real axis', () => {
    const ticks = niceTicks(5, 5);
    expect(ticks[0]).toBeLessThan(5);
    expect(ticks[ticks.length - 1]).toBeGreaterThan(5);
    expect(niceTicks(0, 0).length).toBeGreaterThan(1);
  });

  it('accepts reversed and negative ranges', () => {
    expect(niceTicks(100, 0, 5)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(-30, 30, 6)).toEqual([-30, -20, -10, 0, 10, 20, 30]);
  });
});

describe('niceDomain', () => {
  it('keeps a zero baseline by default', () => {
    const d = niceDomain(182, 284);
    expect(d.min).toBe(0);
    expect(d.max).toBeGreaterThanOrEqual(284);
  });

  it('fits a tight band far from zero in auto mode', () => {
    const d = niceDomain(96, 98);
    expect(d.min).toBeGreaterThan(0);
    expect(d.min).toBeLessThanOrEqual(96);
  });

  it('always includes zero when asked (bars)', () => {
    expect(niceDomain(96, 98, { includeZero: true }).min).toBe(0);
    expect(niceDomain(-12, -3, { includeZero: true }).max).toBe(0);
  });

  it('reports the step and the decimals the labels need', () => {
    const d = niceDomain(0, 0.7, { maxTicks: 7 });
    expect(d.step).toBe(0.1);
    expect(d.decimals).toBe(1);
    expect(niceDomain(0, 300).decimals).toBe(0);
  });
});

describe('decimalsForStep', () => {
  it('counts the decimals of a step', () => {
    expect(decimalsForStep(1)).toBe(0);
    expect(decimalsForStep(0.5)).toBe(1);
    expect(decimalsForStep(2.5)).toBe(1);
    expect(decimalsForStep(0.25)).toBe(2);
    expect(decimalsForStep(0)).toBe(0);
  });
});

describe('linearScale', () => {
  it('maps and inverts, including a flipped range', () => {
    const y = linearScale([0, 100], [300, 0]);
    expect(y(0)).toBe(300);
    expect(y(100)).toBe(0);
    expect(y(25)).toBe(225);
    expect(y.invert(225)).toBe(25);
    expect(y.domain).toEqual([0, 100]);
    expect(y.range).toEqual([300, 0]);
  });

  it('clamps when asked', () => {
    const x = linearScale([0, 10], [0, 100], { clamp: true });
    expect(x(20)).toBe(100);
    expect(x(-5)).toBe(0);
  });

  it('centres everything for an empty domain', () => {
    const x = linearScale([5, 5], [0, 100]);
    expect(x(5)).toBe(50);
    expect(x(99)).toBe(50);
  });
});

describe('bandScale', () => {
  it('divides the range into equal bands with padding', () => {
    const b = bandScale(4, [0, 400], { paddingInner: 0.2, paddingOuter: 0.1 });
    expect(b.bandwidth).toBeCloseTo(b.step * 0.8);
    expect(b.start(0)).toBeCloseTo(b.step * 0.1);
    expect(b.start(3) + b.bandwidth + b.step * 0.1).toBeCloseTo(400);
    expect(b.centre(1)).toBeCloseTo(b.start(1) + b.bandwidth / 2);
  });

  it('finds the band under a position', () => {
    const b = bandScale(4, [0, 400]);
    expect(b.indexAt(b.centre(2))).toBe(2);
    expect(b.indexAt(-50)).toBe(0);
    expect(b.indexAt(9999)).toBe(3);
  });
});

describe('pointScale', () => {
  it('spreads points with an inset and finds the nearest', () => {
    const p = pointScale(5, [0, 100], 10);
    expect(p.at(0)).toBe(10);
    expect(p.at(4)).toBe(90);
    expect(p.step).toBe(20);
    expect(p.nearest(52)).toBe(2);
    expect(p.nearest(-100)).toBe(0);
    expect(p.nearest(1000)).toBe(4);
  });

  it('centres a single point', () => {
    expect(pointScale(1, [0, 100]).at(0)).toBe(50);
  });
});

describe('formatNumber', () => {
  it('adds thousands separators', () => {
    expect(formatNumber(1215)).toBe('1,215');
    expect(formatNumber(3400000)).toBe('3,400,000');
    expect(formatNumber(999)).toBe('999');
  });

  it('uses a real minus sign and never prints minus zero', () => {
    expect(formatNumber(-2.5)).toBe('−2.5');
    expect(formatNumber(-0.0001)).toBe('0');
  });

  it('trims trailing zeros unless decimals are fixed', () => {
    expect(formatNumber(2.5)).toBe('2.5');
    expect(formatNumber(2.0)).toBe('2');
    expect(formatNumber(6.5, { decimals: 1 })).toBe('6.5');
    expect(formatNumber(7, { decimals: 1 })).toBe('7.0');
    expect(formatNumber(1234.5, { decimals: 2 })).toBe('1,234.50');
  });

  it('puts each unit in its natural place', () => {
    expect(formatNumber(45, { unit: '%' })).toBe('45%');
    expect(formatNumber(1200, { unit: '£' })).toBe('£1,200');
    expect(formatNumber(-30, { unit: '$' })).toBe('−$30');
    expect(formatNumber(12, { unit: '°C' })).toBe('12°C');
    expect(formatNumber(2500, { unit: 'tonnes' })).toBe('2,500 tonnes');
    expect(formatNumber(4, { unit: 'million people' })).toBe('4 million people');
    expect(formatNumber(4, { unit: '%', withUnit: false })).toBe('4');
  });

  it('shortens large values in compact mode', () => {
    expect(formatNumber(12500, { compact: true })).toBe('12.5K');
    expect(formatNumber(3400000, { compact: true })).toBe('3.4M');
    expect(formatNumber(2100000000, { compact: true })).toBe('2.1B');
    expect(formatNumber(9999, { compact: true })).toBe('9,999');
  });

  it('returns an empty string for values that are not numbers', () => {
    expect(formatNumber(Number.NaN)).toBe('');
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('');
  });
});

describe('units on axes', () => {
  it('knows which units are compact enough for every tick', () => {
    expect(unitParts('%').compact).toBe(true);
    expect(unitParts('£').compact).toBe(true);
    expect(unitParts('km').compact).toBe(false);
    expect(unitParts(undefined)).toEqual({ prefix: '', suffix: '', compact: true });
  });

  it('formats ticks with the shared decimals', () => {
    expect(formatTick(20, '%', 0)).toBe('20%');
    expect(formatTick(1500, 'thousands', 0)).toBe('1,500');
    expect(formatTick(2, undefined, 1)).toBe('2.0');
  });

  it('builds axis titles that carry long units', () => {
    expect(axisTitle('Visitors', 'thousands')).toBe('Visitors (thousands)');
    expect(axisTitle('Share of workers', '%')).toBe('Share of workers');
    expect(axisTitle(undefined, 'tonnes')).toBe('Tonnes');
    expect(axisTitle('Distance in km', 'km')).toBe('Distance in km');
    expect(axisTitle(undefined, undefined)).toBe('');
  });
});

describe('small helpers', () => {
  it('clamps and tidies', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(tidy(0.1 + 0.2)).toBe(0.3);
  });
});
