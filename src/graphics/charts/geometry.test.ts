import { describe, expect, it } from 'vitest';
import {
  arcPath, areaPath, boxesOverlap, distance, ellipsePoint, linePath, longestSegment, n, pieSlices, pointAlong, pointInBox,
  polar, polygonPath, polylineLength, roundedBarPath, roundedPercents, sampleAlong, sectorPath, smoothPath, spreadLabels,
} from './geometry';

const close = (a: readonly [number, number], b: readonly [number, number]) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

describe('n', () => {
  it('prints at most two decimals and never -0', () => {
    expect(n(1.23456)).toBe('1.23');
    expect(n(10)).toBe('10');
    expect(n(-0.001)).toBe('0');
  });
});

describe('polar', () => {
  it('measures angles clockwise from 12 o’clock', () => {
    close(polar(0, 0, 10, 0), [0, -10]);
    close(polar(0, 0, 10, 90), [10, 0]);
    close(polar(0, 0, 10, 180), [0, 10]);
    close(polar(5, 5, 10, 270), [-5, 5]);
  });

  it('matches ellipsePoint on a circle', () => {
    close(ellipsePoint(0, 0, 10, 10, 45), polar(0, 0, 10, 45));
    close(ellipsePoint(0, 0, 20, 10, 90), [20, 0]);
  });
});

describe('arcs and wedges', () => {
  it('draws a quarter arc with the small-arc flag', () => {
    expect(arcPath(0, 0, 10, 0, 90)).toBe('M0 -10A10 10 0 0 1 10 0');
    expect(arcPath(0, 0, 10, 0, 270)).toContain('A10 10 0 1 1');
    expect(arcPath(0, 0, 10, 90, 0)).toContain('0 0 0');
  });

  it('splits a full circle into two arcs', () => {
    const d = arcPath(0, 0, 10, 0, 360);
    expect(d.match(/A/g)).toHaveLength(2);
  });

  it('closes pie and donut wedges', () => {
    const pie = sectorPath(50, 50, 40, 0, 0, 90);
    expect(pie.startsWith('M50 50')).toBe(true);
    expect(pie.endsWith('Z')).toBe(true);
    const donut = sectorPath(50, 50, 40, 20, 0, 90);
    expect(donut.match(/A/g)).toHaveLength(2);
    expect(donut).not.toContain('NaN');
    expect(sectorPath(50, 50, 40, 20, 0, 360).match(/Z/g)).toHaveLength(2);
  });
});

describe('pieSlices', () => {
  it('turns values into consecutive clockwise slices', () => {
    const s = pieSlices([1, 1, 2]);
    expect(s.map((x) => x.fraction)).toEqual([0.25, 0.25, 0.5]);
    expect(s[0]?.start).toBe(0);
    expect(s[0]?.end).toBe(90);
    expect(s[2]?.end).toBe(360);
    expect(s[1]?.mid).toBe(135);
  });

  it('treats negative and broken values as zero', () => {
    const s = pieSlices([-5, Number.NaN, 4]);
    expect(s.map((x) => x.fraction)).toEqual([0, 0, 1]);
    expect(pieSlices([0, 0]).every((x) => x.fraction === 0)).toBe(true);
  });
});

describe('roundedPercents', () => {
  it('always adds up to exactly 100', () => {
    expect(roundedPercents([1, 1, 1])).toEqual([34, 33, 33]);
    for (const values of [[1, 2, 3, 4, 5, 6, 7], [54, 22, 12, 9, 3], [0.1, 0.1, 99.8], [7, 13, 29, 51]]) {
      const p = roundedPercents(values);
      expect(p.reduce((a, b) => a + b, 0)).toBe(100);
    }
  });

  it('keeps exact percentages as written', () => {
    expect(roundedPercents([31, 18, 14, 11, 9, 5, 12])).toEqual([31, 18, 14, 11, 9, 5, 12]);
  });

  it('returns zeros for an empty whole', () => {
    expect(roundedPercents([0, 0])).toEqual([0, 0]);
  });
});

describe('paths', () => {
  it('builds polylines, polygons and areas', () => {
    expect(linePath([[0, 0], [10, 5]])).toBe('M0 0L10 5');
    expect(polygonPath([[0, 0], [10, 0], [5, 5]])).toBe('M0 0L10 0L5 5Z');
    expect(polygonPath([])).toBe('');
    expect(areaPath([[0, 10], [10, 5]], 20)).toBe('M0 10L10 5L10 20L0 20Z');
    expect(areaPath([], 20)).toBe('');
  });

  it('smooths through every point with cubic curves', () => {
    const d = smoothPath([[0, 0], [10, 10], [20, 0], [30, 10]]);
    expect(d.startsWith('M0 0')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(3);
    expect(d.endsWith('30 10')).toBe(true);
    expect(smoothPath([[0, 0], [5, 5]])).toBe('M0 0L5 5');
  });
});

describe('measuring along a line', () => {
  const route = [[0, 0], [30, 0], [30, 40]] as const;

  it('measures length', () => {
    expect(distance([0, 0], [3, 4])).toBe(5);
    expect(polylineLength(route)).toBe(70);
  });

  it('walks to a point with its heading', () => {
    expect(pointAlong(route, 15)).toEqual({ x: 15, y: 0, angle: 0 });
    expect(pointAlong(route, 50)).toEqual({ x: 30, y: 20, angle: 90 });
    expect(pointAlong(route, 999)).toMatchObject({ x: 30, y: 40 });
    expect(pointAlong(route, -5)).toMatchObject({ x: 0, y: 0 });
  });

  it('samples at even spacing', () => {
    const ticks = sampleAlong(route, 10, 5);
    expect(ticks).toHaveLength(7);
    expect(ticks[0]).toMatchObject({ x: 5, y: 0 });
    expect(sampleAlong(route, 0)).toEqual([]);
  });

  it('finds the longest run with a readable text angle', () => {
    const seg = longestSegment(route);
    expect(seg?.length).toBe(40);
    expect(seg?.textAngle).toBe(90);
    // A run drawn right to left still gives upright text.
    expect(longestSegment([[30, 0], [0, 0]])?.textAngle).toBe(0);
    expect(longestSegment([[0, 0]])).toBeNull();
  });
});

describe('roundedBarPath', () => {
  it('rounds only the data end', () => {
    const top = roundedBarPath(0, 0, 20, 100, 4, 'top');
    expect(top.startsWith('M0 100V4Q0 0 4 0')).toBe(true);
    expect(roundedBarPath(0, 0, 100, 20, 4, 'right')).toContain('Q100 0 100 4');
  });

  it('never rounds more than the bar allows', () => {
    expect(roundedBarPath(0, 0, 4, 2, 10, 'top')).not.toContain('NaN');
    expect(roundedBarPath(0, 0, 20, 0, 4, 'top')).toBe('M0 0H20V0H0Z');
  });
});

describe('collision helpers', () => {
  it('detects overlapping boxes with optional padding', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    expect(boxesOverlap(a, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap(a, { x: 12, y: 0, w: 5, h: 5 })).toBe(false);
    expect(boxesOverlap(a, { x: 12, y: 0, w: 5, h: 5 }, 3)).toBe(true);
    expect(pointInBox([11, 5], a)).toBe(false);
    expect(pointInBox([11, 5], a, 2)).toBe(true);
  });

  it('spreads crowded labels apart and keeps their order', () => {
    const out = spreadLabels([50, 52, 51, 200], 15, 0, 300);
    const sorted = [...out].sort((x, y) => x - y);
    for (let i = 1; i < sorted.length; i += 1) expect((sorted[i] ?? 0) - (sorted[i - 1] ?? 0)).toBeGreaterThanOrEqual(15 - 1e-9);
    expect(out[3]).toBe(200);
    expect(out[0]).toBeLessThan(out[2] ?? 0);
    expect(out[2]).toBeLessThan(out[1] ?? 0);
  });

  it('pulls labels back inside the range', () => {
    const out = spreadLabels([95, 96, 97], 10, 0, 100);
    expect(Math.max(...out)).toBeLessThanOrEqual(100);
    expect(Math.min(...out)).toBeGreaterThanOrEqual(0);
  });
});
