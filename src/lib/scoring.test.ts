import { describe, expect, it } from 'vitest';
import {
  bandColor, bandLabel, bandTable, bandTone, formatBand, marksToNextBand, overallBand, pctToBandEstimate, rawToBand, roundHalf, sumNeededForOverall,
  writingBand, type BandKind,
} from './scoring';

const KINDS: BandKind[] = ['listening', 'readingAcademic', 'readingGeneral'];

describe('rawToBand', () => {
  it('matches the official anchor points', () => {
    // docs/research/scoring.md, section 2
    expect(rawToBand('listening', 35)).toBe(8);
    expect(rawToBand('listening', 30)).toBe(7);
    expect(rawToBand('listening', 23)).toBe(6);
    expect(rawToBand('listening', 16)).toBe(5);
    expect(rawToBand('readingAcademic', 35)).toBe(8);
    expect(rawToBand('readingAcademic', 30)).toBe(7);
    expect(rawToBand('readingAcademic', 23)).toBe(6);
    expect(rawToBand('readingAcademic', 15)).toBe(5);
    expect(rawToBand('readingGeneral', 35)).toBe(7); // ielts.org anchor is 35 (some IDP pages still print 34)
    expect(rawToBand('readingGeneral', 30)).toBe(6);
    expect(rawToBand('readingGeneral', 23)).toBe(5);
    expect(rawToBand('readingGeneral', 15)).toBe(4);
  });

  it('switches band exactly at the table boundaries', () => {
    expect(rawToBand('listening', 40)).toBe(9);
    expect(rawToBand('listening', 39)).toBe(9);
    expect(rawToBand('listening', 38)).toBe(8.5);
    expect(rawToBand('listening', 32)).toBe(7.5);
    expect(rawToBand('listening', 31)).toBe(7);
    expect(rawToBand('listening', 29)).toBe(6.5);
    expect(rawToBand('listening', 26)).toBe(6.5);
    expect(rawToBand('listening', 25)).toBe(6);
    // Listening band 4 is 11-12 on every IDP page with the full table (corrected from 10-12 on 2026-11-27)
    expect(rawToBand('listening', 11)).toBe(4);
    expect(rawToBand('listening', 10)).toBe(3.5);
    expect(rawToBand('readingAcademic', 33)).toBe(7.5);
    expect(rawToBand('readingAcademic', 32)).toBe(7);
    expect(rawToBand('readingAcademic', 27)).toBe(6.5);
    expect(rawToBand('readingAcademic', 26)).toBe(6);
    expect(rawToBand('readingGeneral', 40)).toBe(9);
    expect(rawToBand('readingGeneral', 39)).toBe(8.5);
    expect(rawToBand('readingGeneral', 36)).toBe(7.5);
    expect(rawToBand('readingGeneral', 35)).toBe(7);
    expect(rawToBand('readingGeneral', 34)).toBe(7); // IDP table: band 7 = 34-35
    expect(rawToBand('readingGeneral', 33)).toBe(6.5);
  });

  it('steps down below the table floor and stops at band 1', () => {
    expect(rawToBand('listening', 4)).toBe(2.5);
    expect(rawToBand('listening', 3)).toBe(2);
    expect(rawToBand('listening', 2)).toBe(1.5);
    expect(rawToBand('listening', 1)).toBe(1);
    expect(rawToBand('listening', 0)).toBe(1);
    expect(rawToBand('readingGeneral', 6)).toBe(2.5);
    expect(rawToBand('readingGeneral', 5)).toBe(2);
    expect(rawToBand('readingGeneral', 3)).toBe(1);
    expect(rawToBand('readingGeneral', 0)).toBe(1);
  });

  it('scales partial sets to a score out of 40', () => {
    expect(rawToBand('listening', 10, 10)).toBe(9);
    expect(rawToBand('listening', 10, 13)).toBe(7); // 30.8 -> 31
    expect(rawToBand('readingAcademic', 13, 13)).toBe(9);
    expect(rawToBand('readingAcademic', 7, 14)).toBe(5.5); // 20 of 40
    expect(rawToBand('readingAcademic', 20, 80)).toBe(4); // 10 of 40
  });

  it('clamps impossible input instead of failing', () => {
    expect(rawToBand('listening', 55)).toBe(9);
    expect(rawToBand('listening', -5)).toBe(1);
    expect(rawToBand('listening', 5, 0)).toBe(1);
    expect(rawToBand('listening', Number.NaN)).toBe(1);
  });

  it('never goes down when the score goes up, and stays on half bands', () => {
    for (const kind of KINDS) {
      let previous = 0;
      for (let raw = 0; raw <= 40; raw += 1) {
        const band = rawToBand(kind, raw);
        expect(band).toBeGreaterThanOrEqual(previous);
        expect(band * 2).toBe(Math.round(band * 2));
        expect(band).toBeGreaterThanOrEqual(1);
        expect(band).toBeLessThanOrEqual(9);
        previous = band;
      }
    }
  });
});

describe('bandTable', () => {
  it('is contiguous from the floor up to 40 with no gaps or overlaps', () => {
    for (const kind of KINDS) {
      const rows = bandTable(kind);
      expect(rows.length).toBeGreaterThanOrEqual(10);
      expect(rows[0]?.max).toBe(40);
      for (let i = 1; i < rows.length; i += 1) {
        const above = rows[i - 1];
        const row = rows[i];
        expect(row && above && row.max === above.min - 1).toBe(true);
        expect(row && above && row.band < above.band).toBe(true);
      }
    }
  });
});

describe('roundHalf', () => {
  it('rounds to the nearest half band with quarters going up', () => {
    expect(roundHalf(6.25)).toBe(6.5);
    expect(roundHalf(6.75)).toBe(7);
    expect(roundHalf(6.125)).toBe(6);
    expect(roundHalf(6.375)).toBe(6.5);
    expect(roundHalf(6.625)).toBe(6.5);
    expect(roundHalf(6.875)).toBe(7);
    expect(roundHalf(6)).toBe(6);
    expect(roundHalf(6.5)).toBe(6.5);
    expect(roundHalf(6.24)).toBe(6);
    expect(roundHalf(Number.NaN)).toBe(0);
  });
});

describe('overallBand', () => {
  it('reproduces the worked examples from the research brief', () => {
    expect(overallBand(6.5, 6.5, 5, 7)).toBe(6.5); // 6.25, official example
    expect(overallBand(6.5, 6.5, 5.5, 6)).toBe(6); // 6.125, official example
    expect(overallBand(4, 3.5, 4, 4)).toBe(4); // 3.875
    expect(overallBand(7, 6.5, 6.5, 7)).toBe(7); // 6.75
    expect(overallBand(7.5, 7, 6, 6.5)).toBe(7); // 6.75
    expect(overallBand(6.5, 6.5, 6, 6.5)).toBe(6.5); // 6.375
    expect(overallBand(7, 6.5, 6.5, 6.5)).toBe(6.5); // 6.625
    expect(overallBand(8, 7, 6.5, 6)).toBe(7); // 6.875
    expect(overallBand(9, 9, 8.5, 8.5)).toBe(9); // 8.75
  });

  it('handles all eight fractional parts of the mean', () => {
    // mean = 6 + k/8 for k = 0..7 -> .0 .0 .5 .5 .5 .5 next.0 next.0
    const expected = [6, 6, 6.5, 6.5, 6.5, 6.5, 7, 7];
    expected.forEach((want, k) => {
      expect(overallBand(6 + k * 0.5, 6, 6, 6)).toBe(want);
    });
  });

  it('agrees with the integer formula for every combination of half bands', () => {
    const bands = Array.from({ length: 19 }, (_, i) => i / 2);
    let checked = 0;
    for (const l of bands) for (const r of bands) for (const w of bands) for (const s of [0, 4.5, 6.5, 9]) {
      const doubled = Math.round((l + r + w + s) * 2);
      expect(overallBand(l, r, w, s)).toBe(Math.floor((doubled + 2) / 4) / 2);
      checked += 1;
    }
    expect(checked).toBe(19 * 19 * 19 * 4);
  });

  it('stays inside 0 to 9 and survives bad input', () => {
    expect(overallBand(9, 9, 9, 9)).toBe(9);
    expect(overallBand(0, 0, 0, 0)).toBe(0);
    expect(overallBand(Number.NaN, 6, 6, 6)).toBe(0);
  });

  it('needs the section bands to sum to 4X - 1 for overall X', () => {
    expect(sumNeededForOverall(7)).toBe(27);
    expect(sumNeededForOverall(6.5)).toBe(25);
    expect(overallBand(7, 7, 6.5, 6.5)).toBe(7);
    expect(overallBand(7, 6.5, 6.5, 6.5)).toBe(6.5);
  });
});

describe('writingBand', () => {
  it('counts Task 2 double and rounds to the nearest half band', () => {
    // docs/research/scoring.md, section D
    expect(writingBand(6, 7)).toBe(6.5); // 6.67
    expect(writingBand(7, 6)).toBe(6.5); // 6.33
    expect(writingBand(5.5, 6.5)).toBe(6); // 6.17
    expect(writingBand(8, 6.5)).toBe(7); // 7.00
    expect(writingBand(5, 7)).toBe(6.5); // 6.33
    expect(writingBand(6, 6)).toBe(6);
  });

  it('offers the conservative rounded-down figure', () => {
    expect(writingBand(7, 6, 'down')).toBe(6);
    expect(writingBand(5, 7, 'down')).toBe(6);
    expect(writingBand(6, 7, 'down')).toBe(6.5);
    expect(writingBand(8, 6.5, 'down')).toBe(7);
  });

  it('rounds quarters up when criterion means are passed in', () => {
    expect(writingBand(6.25, 6.25)).toBe(6.5);
    expect(writingBand(6.75, 6.75)).toBe(7);
    expect(writingBand(9, 9)).toBe(9);
  });
});

describe('labels and tones', () => {
  it('names every band', () => {
    expect([9, 8, 7, 6, 5, 4, 3, 2, 1].map(bandLabel)).toEqual(['Expert', 'Very good', 'Good', 'Competent', 'Modest', 'Limited', 'Extremely limited', 'Intermittent', 'Non-user']);
    expect(bandLabel(6.5)).toBe('Competent');
    expect(bandLabel(0)).toBe('Did not attempt');
    expect(bandLabel(12)).toBe('Expert');
  });

  it('maps bands to state tones and theme colours', () => {
    expect(bandTone(9)).toBe('good');
    expect(bandTone(7)).toBe('good');
    expect(bandTone(6.5)).toBe('info');
    expect(bandTone(5.5)).toBe('info');
    expect(bandTone(5)).toBe('warn');
    expect(bandTone(4)).toBe('warn');
    expect(bandTone(3.5)).toBe('bad');
    expect(bandColor(7.5)).toBe('var(--good)');
    expect(bandColor(3)).toBe('var(--bad)');
  });

  it('formats bands with one decimal', () => {
    expect(formatBand(7)).toBe('7.0');
    expect(formatBand(6.5)).toBe('6.5');
    expect(formatBand(Number.NaN)).toBe('0.0');
  });
});

describe('estimates and nudges', () => {
  it('turns a fraction or a percentage into a band', () => {
    expect(pctToBandEstimate(1)).toBe(9);
    expect(pctToBandEstimate(0.75)).toBe(7); // 30 of 40
    expect(pctToBandEstimate(75)).toBe(7);
    expect(pctToBandEstimate(0.5, 'readingGeneral')).toBe(4.5); // 20 of 40
    expect(pctToBandEstimate(0)).toBe(1);
  });

  it('says how many more correct answers reach the next band', () => {
    expect(marksToNextBand('listening', 29)).toEqual({ band: 6.5, nextBand: 7, marks: 1 });
    expect(marksToNextBand('listening', 26)).toEqual({ band: 6.5, nextBand: 7, marks: 4 });
    expect(marksToNextBand('readingGeneral', 30)).toEqual({ band: 6, nextBand: 6.5, marks: 2 });
    expect(marksToNextBand('listening', 40)).toBeNull();
    expect(marksToNextBand('listening', 9, 13)).toEqual({ band: 6.5, nextBand: 7, marks: 1 });
  });
});
