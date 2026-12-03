import { describe, expect, it } from 'vitest';
import { ChartSpec, MapSpec } from '@/content/schema';
import { ALL_SAMPLES, parkAnswers, parkMap } from './samples';

describe('gallery samples', () => {
  it('are valid content: every exam sample passes the frozen ChartSpec schema', () => {
    for (const sample of ALL_SAMPLES) {
      const result = ChartSpec.safeParse(sample);
      expect(result.success, `${sample.title}: ${result.success ? '' : result.error.message}`).toBe(true);
    }
  });

  it('cover every chart kind and variant the gallery promises', () => {
    const kinds = new Set(ALL_SAMPLES.map((s) => s.kind));
    expect([...kinds].sort()).toEqual(['bar', 'line', 'maps', 'pie', 'process', 'table']);
    const lines = ALL_SAMPLES.filter((s) => s.kind === 'line').map((s) => (s.kind === 'line' ? s.series.length : 0));
    expect(lines).toEqual(expect.arrayContaining([1, 5]));
    const pies = ALL_SAMPLES.filter((s) => s.kind === 'pie').map((s) => (s.kind === 'pie' ? s.pies.length : 0));
    expect(pies.sort()).toEqual([1, 2, 3]);
    const bars = ALL_SAMPLES.filter((s) => s.kind === 'bar');
    expect(bars.some((s) => s.kind === 'bar' && s.stacked)).toBe(true);
    expect(bars.some((s) => s.kind === 'bar' && s.horizontal)).toBe(true);
    expect(bars.some((s) => s.kind === 'bar' && !s.stacked && !s.horizontal && s.series.length > 1)).toBe(true);
    const processes = ALL_SAMPLES.filter((s) => s.kind === 'process').map((s) => (s.kind === 'process' ? `${s.layout}-${s.steps.length}` : ''));
    expect(processes.sort()).toEqual(['cycle-6', 'linear-7']);
  });

  it('include a lettered park map (A to H) with an answer for every letter', () => {
    expect(MapSpec.safeParse(parkMap).success).toBe(true);
    const letters = parkMap.features.flatMap((f) => ('letter' in f && f.letter ? [f.letter] : [])).sort();
    expect(letters).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(Object.keys(parkAnswers).sort()).toEqual(letters);
  });
});
