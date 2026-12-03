import { describe, expect, it } from 'vitest';
import { bandTable, overallBand, rawToBand } from '@/lib/scoring';
import { FACTS } from './facts';
import {
  bandForCorrect, clampBand, explainOverall, formatMean, halfSteps, minCorrectFor, nextOverallStep, readingKind, rowForBand,
  skillOrder, targetCombos, type Bands,
} from './bands';

const b = (listening: number, reading: number, writing: number, speaking: number): Bands => ({ listening, reading, writing, speaking });

describe('explainOverall', () => {
  it('agrees with overallBand for every quarter-step mean', () => {
    const steps = halfSteps(4, 9);
    for (const l of steps) for (const r of [5, 6.5, 8]) for (const w of [5.5, 6]) for (const s of [6, 7.5]) {
      const e = explainOverall(b(l, r, w, s));
      expect(e.overall).toBe(overallBand(l, r, w, s));
      expect(e.sum).toBeCloseTo(l + r + w + s);
    }
  });

  it('labels each kind of rounding in plain words', () => {
    expect(explainOverall(b(6.5, 6.5, 5, 7))).toMatchObject({ mean: 6.25, overall: 6.5, kind: 'quarter-up' });
    expect(explainOverall(b(6.5, 6.5, 5, 7)).rule).toContain('.25');
    expect(explainOverall(b(7, 6.5, 6.5, 7))).toMatchObject({ mean: 6.75, overall: 7, kind: 'quarter-up' });
    expect(explainOverall(b(7, 6.5, 6.5, 7)).rule).toContain('next whole band');
    expect(explainOverall(b(6.5, 6, 6, 7))).toMatchObject({ mean: 6.375, overall: 6.5, kind: 'nearest-up' });
    expect(explainOverall(b(6.5, 6.5, 5.5, 6))).toMatchObject({ mean: 6.125, overall: 6, kind: 'nearest-down' });
    expect(explainOverall(b(7, 6.5, 6.5, 6.5))).toMatchObject({ mean: 6.625, overall: 6.5, kind: 'nearest-down' });
    expect(explainOverall(b(8, 7, 6.5, 6))).toMatchObject({ mean: 6.875, overall: 7, kind: 'nearest-up' });
    expect(explainOverall(b(6, 6, 6, 6))).toMatchObject({ kind: 'stays', overall: 6 });
    expect(explainOverall(b(6, 7, 6, 7)).rule).toContain('half band');
  });

  it('matches every worked example in facts.json', () => {
    const examples = (FACTS as { overallRounding?: { examples?: { scores: number[]; average: number; overall: number }[] } }).overallRounding?.examples ?? [];
    expect(examples.length).toBeGreaterThan(0);
    for (const ex of examples) {
      const [l = 0, r = 0, w = 0, s = 0] = ex.scores;
      const e = explainOverall(b(l, r, w, s));
      expect(e.mean).toBeCloseTo(ex.average);
      expect(e.overall).toBe(ex.overall);
    }
  });

  it('cleans bad input instead of throwing', () => {
    const e = explainOverall(b(Number.NaN, 12, -3, 6.3));
    expect(e.bands).toEqual(b(0, 9, 0, 6.5));
    expect(Number.isFinite(e.overall)).toBe(true);
  });
});

describe('small helpers', () => {
  it('formats means without losing precision', () => {
    expect(formatMean(6)).toBe('6.0');
    expect(formatMean(6.25)).toBe('6.25');
    expect(formatMean(6.375)).toBe('6.375');
    expect(formatMean(6.5)).toBe('6.5');
  });
  it('snaps bands to half steps', () => {
    expect(clampBand(6.74)).toBe(6.5);
    expect(clampBand(6.76)).toBe(7);
    expect(clampBand(10)).toBe(9);
    expect(halfSteps(5, 6.5)).toEqual([5, 5.5, 6, 6.5]);
  });
  it('maps the reading module to its table', () => {
    expect(readingKind('academic')).toBe('readingAcademic');
    expect(readingKind('general')).toBe('readingGeneral');
  });
});

describe('nextOverallStep', () => {
  it('says how much more reaches the next half band', () => {
    // 25 -> mean 6.25 -> overall 6.5; 7.0 needs a sum of 27
    expect(nextOverallStep(b(6.5, 6.5, 6, 6))).toEqual({ target: 7, more: 2 });
    // 26.5 -> mean 6.625 -> overall 6.5; half a band more anywhere gives 27
    expect(nextOverallStep(b(7, 6.5, 6.5, 6.5))).toEqual({ target: 7, more: 0.5 });
  });
  it('returns null at the top', () => {
    expect(nextOverallStep(b(9, 9, 9, 9))).toBeNull();
  });
});

describe('correct answers', () => {
  it('finds the lowest raw score for each band in every table', () => {
    for (const kind of ['listening', 'readingAcademic', 'readingGeneral'] as const) {
      for (const row of bandTable(kind)) {
        const min = minCorrectFor(kind, row.band);
        expect(min).toBe(row.min);
        expect(rawToBand(kind, min ?? 0)).toBe(row.band);
        if (row.min > 0) expect(rawToBand(kind, row.min - 1)).toBeLessThan(row.band);
      }
    }
  });
  it('matches the published anchors', () => {
    expect(minCorrectFor('listening', 7)).toBe(30);
    expect(minCorrectFor('readingAcademic', 6)).toBe(23);
    expect(bandForCorrect('readingGeneral', 30)).toBe(6);
    expect(rowForBand('listening', 6.5)).toMatchObject({ min: 26, max: 29 });
  });
  it('has no row below the floor, and the floor row covers lower targets', () => {
    expect(rowForBand('listening', 1)).toBeNull();
    expect(minCorrectFor('listening', 1)).toBe(bandTable('listening').at(-1)?.min ?? null);
    expect(minCorrectFor('listening', 9.5)).toBeNull();
  });
});

describe('targetCombos', () => {
  it('every combination reaches exactly the target', () => {
    for (const target of halfSteps(4, 9)) {
      const combos = targetCombos(target);
      expect(combos.length).toBeGreaterThan(0);
      for (const c of combos) {
        expect(overallBand(c.bands.listening, c.bands.reading, c.bands.writing, c.bands.speaking)).toBe(target);
        expect(c.overall).toBe(target);
        for (const v of Object.values(c.bands)) expect(v).toBeGreaterThanOrEqual(1);
        for (const v of Object.values(c.bands)) expect(v).toBeLessThanOrEqual(9);
      }
    }
  });
  it('starts with the even combination and puts the weakest skill lowest', () => {
    const combos = targetCombos(7, { weakest: 'listening' });
    expect(combos[0]?.bands).toEqual(b(7, 7, 7, 7));
    const oneLower = combos.find((c) => c.id === 'one-lower');
    expect(oneLower?.bands.listening).toBe(6);
  });
  it('defaults to Writing as the weakest skill', () => {
    expect(skillOrder(null).at(-1)).toBe('writing');
    expect(targetCombos(6.5).find((c) => c.id === 'one-lower')?.bands.writing).toBe(5.5);
  });
  it('respects a minimum in each skill', () => {
    const combos = targetCombos(7, { minEach: 6.5 });
    expect(combos.length).toBeGreaterThan(0);
    for (const c of combos) for (const v of Object.values(c.bands)) expect(v).toBeGreaterThanOrEqual(6.5);
    expect(combos.some((c) => c.id === 'one-lower')).toBe(false);
  });
  it('drops patterns that would go above 9', () => {
    // 9.0 overall needs a sum of 35: 9, 9, 8.5, 8.5 still makes it; nothing can sit above 9.
    const combos = targetCombos(9);
    expect(combos.map((c) => c.id)).toEqual(['balanced', 'two-half', 'one-lower']);
  });
});
