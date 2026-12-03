import { describe, expect, it } from 'vitest';
import { layoutBars } from './BarChart';
import { toneOf } from './dash';
import { layoutLine } from './LineChart';
import { layoutPie, slicePercents } from './PieChart';
import { layoutRadar } from './RadarChart';
import { markerPath, MARKER_SHAPES, markerShape, seriesColor, seriesDash } from './shared';
import { describeTrend, sparkPoints } from './Sparkline';
import { analyseColumns, formatCell } from './TableChart';
import { textWidth } from './text';
import { trendDomain } from './TrendChart';
import { barGrouped, barHorizontal, barStacked, lineFive, lineSingle, pieOne, pieTwo } from './demo/samples';
import type { BarSpec, LineSpec, PieSpec } from './types';

const asLine = (s: unknown) => s as LineSpec;
const asBar = (s: unknown) => s as BarSpec;
const asPie = (s: unknown) => s as PieSpec;

describe('series encoding', () => {
  it('follows a fixed colour order and wraps safely', () => {
    expect(seriesColor(0)).toBe('var(--c9-s1)');
    expect(seriesColor(5)).toBe('var(--c9-s6)');
    expect(seriesColor(8)).toBe('var(--c9-s1)');
    expect(seriesColor(-1)).toBe('var(--c9-s8)');
  });

  it('gives every series of a line chart its own marker, and dashes from four series up', () => {
    expect(new Set(MARKER_SHAPES.map((_, i) => markerShape(i))).size).toBe(MARKER_SHAPES.length);
    expect(seriesDash(1, 3)).toBeUndefined();
    const dashes = Array.from({ length: 5 }, (_, i) => seriesDash(i, 5));
    expect(dashes[0]).toBeUndefined();
    expect(new Set(dashes.slice(1)).size).toBe(4);
    for (const shape of MARKER_SHAPES) expect(markerPath(shape, 10, 10, 4)).toMatch(/^M[\d.]+ [\d.]+.*Z$/);
  });
});

describe('layoutLine', () => {
  it('fits the axis, the title and a point per category', () => {
    const spec = asLine(lineSingle);
    const L = layoutLine(spec, 640);
    expect(L.points[0]).toHaveLength(spec.categories.length);
    expect(L.domain.min).toBe(0);
    expect(L.domain.max).toBeGreaterThanOrEqual(284);
    expect(L.yTitle).toBe('Visitors (thousands)');
    expect(L.endLabels).toBe(false); // one series: the title names it
    for (const pts of L.points) for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(L.left);
      expect(x).toBeLessThanOrEqual(L.W - L.right);
      expect(y).toBeGreaterThanOrEqual(L.top);
      expect(y).toBeLessThanOrEqual(L.top + L.plotH);
    }
  });

  it('labels line ends directly when there is room, a readable gap apart', () => {
    const spec = asLine(lineFive);
    const wide = layoutLine(spec, 900);
    expect(wide.endLabels).toBe(true);
    const ys = [...wide.labelY].sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i += 1) expect((ys[i] ?? 0) - (ys[i - 1] ?? 0)).toBeGreaterThanOrEqual(14.9);
    expect(layoutLine(spec, 360).endLabels).toBe(false);
  });

  it('percent ticks carry the unit', () => {
    expect(layoutLine(asLine(lineFive), 700).tickLabels).toContain('20%');
  });
});

describe('layoutBars', () => {
  it('draws grouped bars from one zero baseline, inside the plot', () => {
    const L = layoutBars(asBar(barGrouped), 700);
    expect(L.horizontal).toBe(false);
    expect(L.bars).toHaveLength(20);
    const zero = L.value(0);
    for (const b of L.bars) {
      expect(b.y + b.h).toBeCloseTo(zero, 5);
      expect(b.x).toBeGreaterThanOrEqual(L.plot.x0);
      expect(b.x + b.w).toBeLessThanOrEqual(L.plot.x1 + 0.01);
    }
  });

  it('stacks segments with a surface gap and rounds only the top one', () => {
    const L = layoutBars(asBar(barStacked), 700);
    expect(L.stacked).toBe(true);
    const ashby = L.bars.filter((b) => b.category === 0).sort((a, b) => b.y - a.y);
    expect(ashby.filter((b) => b.end === 'top')).toHaveLength(1);
    expect(ashby[ashby.length - 1]?.end).toBe('top');
    for (let i = 1; i < ashby.length; i += 1) {
      const lower = ashby[i - 1];
      const upper = ashby[i];
      if (lower && upper) expect(lower.y - (upper.y + upper.h)).toBeCloseTo(2, 5);
    }
    expect(L.domain.max).toBeGreaterThanOrEqual(410);
  });

  it('honours horizontal, and lies dense charts down on narrow screens', () => {
    expect(layoutBars(asBar(barHorizontal), 700).horizontal).toBe(true);
    const dense: BarSpec = {
      kind: 'bar', title: 'Dense', categories: Array.from({ length: 12 }, (_, i) => `C${i}`),
      series: Array.from({ length: 5 }, (_, s) => ({ name: `S${s}`, values: Array.from({ length: 12 }, (_, i) => i + s) })),
    };
    expect(layoutBars(dense, 1100).horizontal).toBe(false);
    expect(layoutBars(dense, 320).horizontal).toBe(true);
  });

  it('handles negative values on both sides of zero', () => {
    const spec: BarSpec = { kind: 'bar', title: 'Change', categories: ['A', 'B', 'C'], series: [{ name: 'Change', values: [12, -8, 3] }] };
    const L = layoutBars(spec, 600);
    expect(L.domain.min).toBeLessThan(0);
    const neg = L.bars.find((b) => b.value < 0);
    expect(neg?.end).toBe('bottom');
    expect(neg?.y).toBeCloseTo(L.value(0), 5);
  });

  it('keeps value labels of negative bars clear of the category names', () => {
    // Regression: the label under the lowest negative bar landed on top of the category labels (vertical), and
    // the label left of a negative bar ran into the category gutter (horizontal).
    const spec: BarSpec = { kind: 'bar', title: 'Change', categories: ['North', 'South', 'East'], series: [{ name: 'Change', values: [12, -10, 3] }] };
    const up = layoutBars(spec, 600);
    const low = up.bars.find((b) => b.value < 0);
    if (!low?.label) throw new Error('label missing');
    // The label's baseline sits above the category band.
    expect(low.label.y).toBeLessThan((up.labelTop ?? 0) + 1);

    const side = layoutBars({ ...spec, horizontal: true }, 600);
    const left = side.bars.find((b) => b.value < 0);
    if (!left?.label) throw new Error('label missing');
    const labelLeftEdge = left.label.x - textWidth(left.label.text, { size: 12, weight: 600, tabular: true });
    expect(labelLeftEdge).toBeGreaterThan((side.catX ?? 0) + 4);
    // Without negatives the gutter is as tight as before.
    const plain = layoutBars({ ...spec, horizontal: true, series: [{ name: 'Change', values: [12, 10, 3] }] }, 600);
    expect(plain.plot.x0).toBe((plain.catX ?? 0) + 10);
  });
});

describe('pies', () => {
  it('prints percentages as written when they already add up to 100', () => {
    expect(slicePercents([31, 18, 14, 11, 9, 5, 12], '%')).toEqual(['31%', '18%', '14%', '11%', '9%', '5%', '12%']);
    expect(slicePercents([33.3, 33.3, 33.4], undefined)).toEqual(['33.3%', '33.3%', '33.4%']);
  });

  it('converts raw amounts into whole percentages that sum to 100', () => {
    const p = slicePercents([1, 1, 1], 'tonnes');
    expect(p).toEqual(['34%', '33%', '33%']);
  });

  it('puts big slices inside and gives small ones a leader line', () => {
    const pie = asPie(pieTwo).pies[1];
    if (!pie) throw new Error('sample missing');
    const L = layoutPie(pie, '%', () => 0, 300, true);
    const coal = L.slices.find((s) => s.label === 'Coal');
    const gas = L.slices.find((s) => s.label === 'Natural gas');
    expect(gas?.inside).toBeDefined();
    expect(coal?.outside).toBeDefined();
    expect(coal?.outside?.elbow).toMatch(/^M.*L.*L/);
    for (const s of L.slices) if (s.outside) {
      expect(s.outside.y).toBeGreaterThanOrEqual(0);
      expect(s.outside.y).toBeLessThanOrEqual(L.height);
    }
  });

  it('keeps a label in the same colour slot in every pie', () => {
    const spec = asPie(pieOne);
    const pie = spec.pies[0];
    if (!pie) throw new Error('sample missing');
    const slot = (label: string) => ['Other', 'Housing'].indexOf(label);
    const L = layoutPie(pie, spec.unit, slot, 300, false);
    expect(L.slices.find((s) => s.label === 'Housing')?.slot).toBe(1);
  });
});

describe('table columns', () => {
  const rows = [
    ['Aldport', 1904, 402, '+4%'],
    ['Castel', 1968, 126.5, '-2%'],
  ] as const;

  it('detects numeric, year and text columns', () => {
    const info = analyseColumns(rows.map((r) => [...r]), 4);
    expect(info[0]?.numeric).toBe(false);
    expect(info[1]?.years).toBe(true);
    expect(info[2]?.numeric).toBe(true);
    expect(info[2]?.decimals).toBe(1);
    expect(info[3]?.numeric).toBe(true);
  });

  it('formats cells so decimal points line up', () => {
    const info = analyseColumns(rows.map((r) => [...r]), 4);
    expect(formatCell(402, info[2])).toBe('402.0');
    expect(formatCell(1904, info[1])).toBe('1904');
    expect(formatCell(12000, { numeric: true, years: false, decimals: 0 })).toBe('12,000');
    expect(formatCell('+4%', info[3])).toBe('+4%');
    // Typed hyphens become real minus signs in number columns, never in text columns.
    expect(formatCell('-2%', info[3])).toBe('−2%');
    expect(formatCell('-2%', info[0])).toBe('-2%');
    expect(formatCell(undefined, info[0])).toBe('');
  });
});

describe('dashboard maths', () => {
  it('fits a band domain in half bands, at least two bands tall, within 0 to 9', () => {
    expect(trendDomain([5, 6, 7], 7.5)).toEqual([4.5, 8]);
    const [lo, hi] = trendDomain([6, 6, 6]);
    expect(hi - lo).toBeGreaterThanOrEqual(2);
    expect(trendDomain([8.5, 9])[1]).toBeLessThanOrEqual(9);
    expect(trendDomain([])).toEqual([4, 9]);
  });

  it('scales sparkline points into the box', () => {
    const pts = sparkPoints([5, 6, 7], 100, 40, 5);
    expect(pts[0]).toEqual([5, 35]);
    expect(pts[2]).toEqual([95, 5]);
    expect(sparkPoints([3, 3], 100, 40)[0]?.[1]).toBe(20);
    expect(sparkPoints([], 100, 40)).toEqual([]);
  });

  it('describes a trend in words', () => {
    expect(describeTrend([5, 6.5])).toBe('Trend: rising from 5 to 6.5');
    expect(describeTrend([7, 6])).toBe('Trend: falling from 7 to 6');
    expect(describeTrend([])).toBe('No data yet');
  });

  it('sizes a radar to its labels and stacks side labels in narrow cards', () => {
    const axes = ['Listening', 'Reading', 'Writing', 'Speaking'].map((label) => ({ label, value: 6 }));
    const fmt = (v: number) => String(v);
    const wide = layoutRadar(axes, 440, fmt);
    const narrow = layoutRadar(axes, 280, fmt);
    expect(wide.compact).toBe(false);
    expect(narrow.compact).toBe(true);
    expect(narrow.R).toBeGreaterThan(narrow.W * 0.3);
    expect(narrow.cx - narrow.R).toBeGreaterThan(0);
  });

  it('maps tones to colours and skill scopes', () => {
    expect(toneOf('good')).toMatchObject({ color: 'var(--good)', to: 'var(--good)' });
    expect(toneOf('reading')).toEqual({ color: 'var(--skill)', from: 'var(--skill-from)', to: 'var(--skill-to)', className: 'skill-reading' });
    expect(toneOf(undefined, 2)).toMatchObject({ color: 'var(--c9-s3)' });
  });

  it('gives fixed tones a gradient of their own colour, not the surrounding skill gradient', () => {
    // Regression: the gauge arc and trend line were always painted with --skill-from/--skill-to, so a 'good'
    // gauge had a green knob on a violet arc.
    for (const tone of ['good', 'bad', 'warn', 'info', 'gold', 'flame', 'brand', 'muted'] as const) {
      const t = toneOf(tone);
      expect(t.from).not.toContain('--skill');
      expect(t.to).toBe(t.color);
      expect(t.from).toContain(t.color);
    }
    expect(toneOf('skill')).toEqual({ color: 'var(--skill)', from: 'var(--skill-from)', to: 'var(--skill-to)' });
  });
});
