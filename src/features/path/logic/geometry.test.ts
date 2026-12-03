import { describe, expect, it } from 'vitest';
import { DESKTOP_METRICS, litPoints, MOBILE_METRICS, stageGeometry, trailPath } from './geometry';

describe('stageGeometry', () => {
  it('stacks the banner at the bottom and the steps above it, climbing upwards', () => {
    const g = stageGeometry(6, 0, MOBILE_METRICS);
    const m = MOBILE_METRICS;
    expect(g.height).toBe(m.banner + 6 * m.row + m.top);
    expect(g.banner.y).toBe(g.height - m.banner / 2);
    expect(g.nodes).toHaveLength(6);
    for (let i = 1; i < g.nodes.length; i += 1) expect(g.nodes[i]?.y ?? 0).toBeLessThan(g.nodes[i - 1]?.y ?? 0);
    expect(g.nodes[0]?.y).toBeLessThan(g.banner.y);
    expect(g.points[0]).toEqual({ x: 50, y: g.height });
    expect(g.points[g.points.length - 1]).toEqual({ x: 50, y: 0 });
  });

  it('keeps every step inside the width and off the centre line', () => {
    for (const metrics of [MOBILE_METRICS, DESKTOP_METRICS]) {
      for (const p of stageGeometry(8, 3, metrics).nodes) {
        expect(p.x).toBeGreaterThanOrEqual(50 - metrics.amp);
        expect(p.x).toBeLessThanOrEqual(50 + metrics.amp);
        expect(p.x).not.toBe(50);
      }
    }
  });

  it('continues the zig-zag from the previous stage', () => {
    const a = stageGeometry(3, 0, MOBILE_METRICS);
    const b = stageGeometry(3, 3, MOBILE_METRICS);
    expect(b.nodes[0]?.x).not.toBe(a.nodes[0]?.x);
  });

  it('handles an empty or odd count', () => {
    expect(stageGeometry(0, 0, MOBILE_METRICS).nodes).toEqual([]);
    expect(stageGeometry(-2, 0, MOBILE_METRICS).nodes).toEqual([]);
    expect(stageGeometry(2.7, 0, MOBILE_METRICS).nodes).toHaveLength(2);
  });
});

describe('trailPath', () => {
  it('draws one curve per segment', () => {
    const d = trailPath([{ x: 50, y: 100 }, { x: 30, y: 50 }, { x: 70, y: 0 }]);
    expect(d.startsWith('M50 100')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
    expect(d.endsWith('70 0')).toBe(true);
  });

  it('is empty for fewer than two points', () => {
    expect(trailPath([])).toBe('');
    expect(trailPath([{ x: 1, y: 1 }])).toBe('');
  });
});

describe('litPoints', () => {
  const g = stageGeometry(5, 0, MOBILE_METRICS);
  it('lights stages below, not above, and the current stage up to the next step', () => {
    expect(litPoints(g, 'below', 0)).toBe(g.points.length);
    expect(litPoints(g, 'above', 0)).toBe(0);
    expect(litPoints(g, 'current', 0)).toBe(3);
    expect(litPoints(g, 'current', 2)).toBe(5);
    expect(litPoints(g, 'current', 99)).toBe(g.points.length);
  });
});
