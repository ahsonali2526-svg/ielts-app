import { describe, expect, it } from 'vitest';
import {
  australiaLevels, cefrFor, cefrRows, clbRows, computerFacts, isWebLink, lastVerified, linkHost, officialAnchors, rawDisclaimer,
  requirementRows, sectionMinutes, testDayFacts, ukviCutoffs,
} from './facts';

describe('facts readers on the real file', () => {
  it('reads the headline data sets', () => {
    expect(lastVerified()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(rawDisclaimer()).toMatch(/approximate/i);
    expect(requirementRows().length).toBeGreaterThan(10);
    expect(clbRows()[0]?.clb).toBe(10);
    expect(cefrRows()[0]?.cefr).toBe('C2');
    expect(ukviCutoffs()).toEqual([{ level: 'B1', band: 4 }, { level: 'B2', band: 5.5 }, { level: 'C1', band: 7 }]);
    expect(officialAnchors('listening')).toContainEqual({ band: 7, correct: 30 });
    expect(testDayFacts().length).toBeGreaterThan(3);
    expect(australiaLevels().map((l) => l.level)).toContain('Proficient');
    expect(computerFacts().tools).toMatch(/highlight/i);
  });

  it('reads section lengths', () => {
    expect(sectionMinutes()).toEqual({ listening: 30, reading: 60, writing: 60, speaking: [11, 14], listeningCheck: 2 });
  });

  it('maps a band to a CEFR level', () => {
    const rows = cefrRows();
    expect(cefrFor(7, rows)?.cefr).toBe('C1');
    expect(cefrFor(6, rows)?.cefr).toBe('B2');
    expect(cefrFor(Number.NaN, rows)).toBeNull();
  });
});

describe('facts readers on missing or broken data', () => {
  // `undefined` is left out on purpose: it selects the default argument (the real file).
  const broken = [null, 42, 'text', [],{ requirements: 'nope', clb: [{ clb: 9 }], cefr: [{ cefr: 'B2', bands: {} }] }];

  it('never throws and returns empty values', () => {
    for (const source of broken) {
      expect(lastVerified(source)).toBeNull();
      expect(rawDisclaimer(source)).toBeNull();
      expect(requirementRows(source)).toEqual([]);
      expect(clbRows(source)).toEqual([]);
      expect(cefrRows(source)).toEqual([]);
      expect(ukviCutoffs(source)).toEqual([]);
      expect(australiaLevels(source)).toEqual([]);
      expect(testDayFacts(source)).toEqual([]);
      expect(officialAnchors('listening', source)).toEqual([]);
      expect(computerFacts(source).tools).toBeNull();
    }
  });

  it('falls back to the published format for section lengths', () => {
    expect(sectionMinutes({})).toEqual({ listening: 30, reading: 60, writing: 60, speaking: [11, 14], listeningCheck: 2 });
    expect(sectionMinutes({ sections: [{ id: 'speaking', durationMinutes: 13 }, { id: 'reading', durationMinutes: -4 }] }).speaking).toEqual([13, 13]);
    expect(sectionMinutes({ sections: [{ id: 'reading', durationMinutes: -4 }] }).reading).toBe(60);
  });

  it('keeps partial requirement rows that have the essentials', () => {
    const rows = requirementRows({ requirements: [{ purpose: 'X', typical: '6.5 overall' }, { purpose: 'No score' }, { typical: '7.0' }] });
    expect(rows).toEqual([{ purpose: 'X', typical: '6.5 overall', country: 'Various', testType: '', notes: '', source: '', confidence: 'low', checkedOn: null }]);
  });

  it('rejects a malformed date', () => {
    expect(lastVerified({ lastVerified: 'last week' })).toBeNull();
  });
});

describe('links', () => {
  it('recognises web links and shortens them', () => {
    expect(isWebLink('https://www.ox.ac.uk')).toBe(true);
    expect(isWebLink('docs/research/study-plans-requirements.md (recalled)')).toBe(false);
    expect(linkHost('https://www.canada.ca/en/immigration')).toBe('canada.ca');
  });
});

describe('learner-facing text helpers', () => {
  it('keeps one link per host and skips non-web references', async () => {
    const { uniqueByHost } = await import('./facts');
    expect(uniqueByHost(['https://www.canada.ca/a', 'https://canada.ca/b', 'docs/research/x.md', 'https://ielts.org/'])).toEqual([
      'https://www.canada.ca/a',
      'https://ielts.org/',
    ]);
  });

  it('drops fact-checker sentences and keeps the rest', async () => {
    const { learnerText } = await import('./facts');
    expect(learnerText('The level equals the lowest component. Functional rows were not re-read on 2026-11-27.')).toBe('The level equals the lowest component.');
    expect(learnerText('Results take 1.5 days. Check the page.')).toBe('Results take 1.5 days. Check the page.');
    expect(learnerText('Re-checked on 2026-11-27.')).toBeNull();
    expect(learnerText(null)).toBeNull();
  });
});
