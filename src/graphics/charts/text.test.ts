import { describe, expect, it } from 'vitest';
import { isSequence, layoutXLabels } from './axis';
import { maxLineWidth, textWidth, truncateText, wrapBalanced, wrapText } from './text';

const S = { size: 12 };

describe('textWidth', () => {
  it('grows with length, size and weight', () => {
    expect(textWidth('Housing', S)).toBeGreaterThan(textWidth('Shop', S));
    expect(textWidth('Housing', { size: 24 })).toBeCloseTo(textWidth('Housing', S) * 2);
    expect(textWidth('Housing', { size: 12, weight: 700 })).toBeGreaterThan(textWidth('Housing', S));
  });

  it('gives tabular digits one width', () => {
    expect(textWidth('111', { size: 12, tabular: true })).toBe(textWidth('888', { size: 12, tabular: true }));
    expect(textWidth('111', S)).toBeLessThan(textWidth('888', S));
  });

  it('measures symbols outside ASCII and adds tracking', () => {
    expect(textWidth('£', S)).toBeGreaterThan(0);
    expect(textWidth('ab', { size: 10, tracking: 0.1 })).toBeCloseTo(textWidth('ab', { size: 10 }) + 2);
    expect(textWidth('', S)).toBe(0);
  });
});

describe('wrapText', () => {
  it('wraps greedily within the width', () => {
    const lines = wrapText('Used bottles are left at collection points', 120, S);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(textWidth(line, S)).toBeLessThanOrEqual(120);
    expect(lines.join(' ')).toBe('Used bottles are left at collection points');
  });

  it('breaks long compounds at hyphens before breaking letters', () => {
    const lines = wrapText('well-established', textWidth('established', S) + 2, S);
    expect(lines).toEqual(['well-', 'established']);
  });

  it('hard-breaks a word that cannot fit, or keeps it whole when asked', () => {
    const narrow = textWidth('Super', S);
    const lines = wrapText('Supermarket', narrow, S);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe('Supermarket');
    expect(wrapText('Supermarket', narrow, S, { breakLongWords: false })).toEqual(['Supermarket']);
  });

  it('caps the number of lines with an ellipsis', () => {
    const lines = wrapText('one two three four five six seven eight', 40, S, { maxLines: 2 });
    expect(lines).toHaveLength(2);
    expect(lines[1]?.endsWith('…')).toBe(true);
  });

  it('returns nothing for empty text', () => {
    expect(wrapText('   ', 100, S)).toEqual([]);
  });
});

describe('truncateText and wrapBalanced', () => {
  it('truncates to fit', () => {
    const out = truncateText('Passengers per year (millions)', 80, S);
    expect(out.endsWith('…')).toBe(true);
    expect(textWidth(out, S)).toBeLessThanOrEqual(80);
    expect(truncateText('Short', 80, S)).toBe('Short');
  });

  it('balances two-line labels', () => {
    const greedy = wrapText('Information centre and shop', 150, S);
    const balanced = wrapBalanced('Information centre and shop', 150, S);
    expect(balanced).toHaveLength(greedy.length);
    expect(maxLineWidth(balanced, S)).toBeLessThanOrEqual(maxLineWidth(greedy, S));
  });
});

describe('layoutXLabels', () => {
  it('keeps short labels flat on one line', () => {
    const L = layoutXLabels(['Mon', 'Tue', 'Wed'], 80, S);
    expect(L.kind).toBe('flat');
    expect(L.show.every(Boolean)).toBe(true);
    expect(L.lines.every((l) => l.length === 1)).toBe(true);
  });

  it('thins a crowded time axis when allowed', () => {
    const years = Array.from({ length: 11 }, (_, i) => String(2014 + i));
    const L = layoutXLabels(years, 26, S, { allowThin: true });
    expect(L.kind).toBe('flat');
    expect(L.show.filter(Boolean).length).toBeLessThan(years.length);
    expect(L.show[0]).toBe(true);
  });

  it('wraps multi-word categories', () => {
    const L = layoutXLabels(['Sport and exercise', 'Reading', 'Video games'], 70, S);
    expect(L.kind).toBe('flat');
    expect(L.lines[0]?.length).toBeGreaterThan(1);
    expect(L.height).toBe((L.lines[0] ?? []).length * L.lineHeight);
  });

  it('angles labels that cannot wrap', () => {
    const L = layoutXLabels(['Languages', 'Computing', 'Cookery', 'Business'], 40, S);
    expect(L.kind).toBe('angled');
    expect(L.angle).toBeGreaterThan(0);
    expect(L.height).toBeGreaterThan(S.size);
  });

  it('recognises sequences', () => {
    expect(isSequence(['1990', '1995', '2000', '2005'])).toBe(true);
    expect(isSequence(['Jan', 'Feb', 'Mar', 'Apr'])).toBe(true);
    expect(isSequence(['Watching TV', 'Reading', 'Sport', 'Music'])).toBe(false);
    expect(isSequence(['1990', '1995'])).toBe(false);
  });
});
