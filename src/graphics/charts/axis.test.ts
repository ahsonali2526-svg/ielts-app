import { describe, expect, it } from 'vitest';
import { isSequence, layoutXLabels } from './axis';
import { maxLineWidth, textWidth } from './text';

const STYLE = { size: 12 };

describe('isSequence', () => {
  it('recognises years, months and other short running labels', () => {
    expect(isSequence(['2014', '2015', '2016', '2017'])).toBe(true);
    expect(isSequence(['Jan', 'Feb', 'Mar', 'Apr'])).toBe(true);
    expect(isSequence(['1990s', '2000s', '2010s', '2020s'])).toBe(true);
  });

  it('treats named categories, and very short lists, as things that must all be shown', () => {
    expect(isSequence(['Watching TV', 'Reading', 'Socialising', 'Video games'])).toBe(false);
    expect(isSequence(['2014', '2015', '2016'])).toBe(false);
  });
});

describe('layoutXLabels', () => {
  it('sets labels flat on one line when they fit their slot', () => {
    const L = layoutXLabels(['A', 'B', 'C'], 60, STYLE);
    expect(L.kind).toBe('flat');
    expect(L.show).toEqual([true, true, true]);
    expect(L.lines).toEqual([['A'], ['B'], ['C']]);
    expect(L.height).toBe(L.lineHeight);
  });

  it('thins a crowded time axis but keeps the first label, only when allowed', () => {
    const years = Array.from({ length: 11 }, (_, i) => String(2014 + i));
    const thin = layoutXLabels(years, 22, STYLE, { allowThin: true });
    expect(thin.kind).toBe('flat');
    expect(thin.show[0]).toBe(true);
    expect(thin.show.filter(Boolean).length).toBeLessThan(years.length);
    // Shown labels never touch: the gap between drawn labels is at least one label wide plus air.
    const every = thin.show.indexOf(true, 1);
    expect(every * 22).toBeGreaterThanOrEqual(textWidth('2024', STYLE) + 8);
    // Without allowThin (bar charts) the labels are slanted rather than skipped while there is any room for them.
    expect(layoutXLabels(years, 26, STYLE).kind).toBe('angled');
    expect(layoutXLabels(years, 26, STYLE).show.every(Boolean)).toBe(true);
  });

  it('wraps multi-word names onto lines that fit the slot, never breaking a word', () => {
    const L = layoutXLabels(['Sport and exercise', 'Reading', 'Video games'], 80, STYLE);
    expect(L.kind).toBe('flat');
    expect(L.lines[0]?.length).toBeGreaterThan(1);
    for (const lines of L.lines) {
      expect(maxLineWidth(lines, STYLE)).toBeLessThanOrEqual(80);
      expect(lines.join(' ').split(' ').every((w) => ['Sport', 'and', 'exercise', 'Reading', 'Video', 'games'].includes(w))).toBe(true);
    }
    expect(L.height).toBe(L.lineHeight * Math.max(...L.lines.map((l) => l.length)));
  });

  it('angles labels that cannot wrap, with room below the axis and on the left', () => {
    const L = layoutXLabels(['Languages', 'Computing', 'Mathematics', 'Engineering'], 34, STYLE);
    expect(L.kind).toBe('angled');
    expect(L.angle).toBeGreaterThan(0);
    expect(L.height).toBeGreaterThan(STYLE.size * 2);
    // The first label hangs left of its tick, so the chart needs a left margin for it.
    expect(L.overhangLeft).toBeGreaterThan(textWidth('Languages', STYLE) * 0.5);
  });

  it('thins angled labels only when slots are too narrow for even slanted text', () => {
    const many = Array.from({ length: 12 }, (_, i) => `Category ${i + 1}`);
    expect(layoutXLabels(many, 30, STYLE).show.every(Boolean)).toBe(true);
    const tight = layoutXLabels(many, 10, STYLE);
    expect(tight.kind).toBe('angled');
    expect(tight.show.some((s) => !s)).toBe(true);
    expect(tight.show[0]).toBe(true);
  });
});
