import { describe, expect, it } from 'vitest';
import { clbRows, requirementRows, type Requirement } from './facts';
import { clbForSkill, clbResult, countriesOf, filterRequirements, headlineOf, purposeOf } from './requirements';

const row = (purpose: string, extra: Partial<Requirement> = {}): Requirement => ({
  purpose, country: 'United Kingdom', testType: 'Academic', typical: '6.5 overall', notes: '', source: '', confidence: 'low', ...extra,
});

describe('purposeOf', () => {
  it('sorts the real rows into three purposes', () => {
    const rows = requirementRows();
    const by = (p: string) => rows.filter((r) => purposeOf(r) === p).map((r) => r.purpose);
    expect(by('study')).toContain('University of Oxford, undergraduate');
    expect(by('study')).toContain('MIT, undergraduate');
    expect(by('work')).toContain('Doctor registration (GMC)');
    expect(by('work')).toContain('Teacher registration (Ontario College of Teachers)');
    expect(by('migration')).toContain('Express Entry: Federal Skilled Worker');
    expect(by('migration')).toContain('Student visa, degree level and above');
    expect(by('migration')).toContain('Post-graduation work permit');
    for (const p of ['study', 'work', 'migration']) expect(by(p).length).toBeGreaterThan(3);
  });
});

describe('countriesOf', () => {
  it('counts rows and keeps "Various" last', () => {
    const list = countriesOf([row('a', { country: 'Various' }), row('b'), row('c'), row('d', { country: 'Canada' })]);
    expect(list).toEqual([{ country: 'United Kingdom', count: 2 }, { country: 'Canada', count: 1 }, { country: 'Various', count: 1 }]);
  });
});

describe('filterRequirements', () => {
  const rows = [row('University of Oxford, undergraduate'), row('Doctor registration (GMC)', { notes: 'One sitting' }), row('Express Entry: Federal Skilled Worker', { country: 'Canada', typical: 'CLB 7 in all four' })];
  it('filters by purpose, country and every query word', () => {
    expect(filterRequirements(rows, { purpose: 'work' }).map((r) => r.purpose)).toEqual(['Doctor registration (GMC)']);
    expect(filterRequirements(rows, { country: 'Canada' })).toHaveLength(1);
    expect(filterRequirements(rows, { query: 'oxford UNDERgrad' })).toHaveLength(1);
    expect(filterRequirements(rows, { query: 'oxford doctor' })).toHaveLength(0);
    expect(filterRequirements(rows, { query: 'sitting' })).toHaveLength(1);
    expect(filterRequirements(rows, { query: '   ' })).toHaveLength(3);
  });
});

describe('headlineOf', () => {
  it('reads clear leading figures', () => {
    expect(headlineOf('7.5 overall, 7.0 per skill')).toEqual({ kind: 'overall', band: 7.5 });
    expect(headlineOf('6.5 overall, no band below 6.0')).toEqual({ kind: 'overall', band: 6.5 });
    expect(headlineOf('CEFR B2 = 5.5 in each skill')).toEqual({ kind: 'each', band: 5.5 });
    expect(headlineOf('5.0 in each skill')).toEqual({ kind: 'each', band: 5 });
    expect(headlineOf('CLB 7 for TEER 0 or 1 jobs; CLB 5 for TEER 2 or 3 jobs')).toEqual({ kind: 'clb', level: 7 });
  });
  it('stays quiet on ranges and prose', () => {
    expect(headlineOf('4.5-5.5 overall, 4.0-5.0 per skill')).toBeNull();
    expect(headlineOf('Five levels from 6.5 (6.0 each) to 8.0 (8.0 each)')).toBeNull();
    expect(headlineOf('CEFR B2 in speaking and listening')).toBeNull();
  });
  it('never returns a band outside 1..9 for the real rows', () => {
    for (const r of requirementRows()) {
      const h = headlineOf(r.typical);
      if (h && h.kind !== 'clb') {
        expect(h.band).toBeGreaterThanOrEqual(1);
        expect(h.band).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe('Canada CLB', () => {
  const rows = clbRows();
  it('finds the highest level a skill meets', () => {
    expect(clbForSkill(rows, 'listening', 8.0)).toBe(9);
    expect(clbForSkill(rows, 'reading', 6.0)).toBe(7);
    expect(clbForSkill(rows, 'reading', 3.5)).toBe(4);
    expect(clbForSkill(rows, 'reading', 3)).toBeNull();
    expect(clbForSkill(rows, 'speaking', 9)).toBe(10);
  });
  it('the weakest skill sets the level', () => {
    const result = clbResult(rows, { listening: 8, reading: 6, writing: 7, speaking: 7 });
    expect(result.perSkill).toEqual({ listening: 9, reading: 7, writing: 9, speaking: 9 });
    expect(result.level).toBe(7);
    expect(result.limitedBy).toEqual(['reading']);
  });
  it('reports skills below every level', () => {
    const result = clbResult(rows, { listening: 8, reading: 2, writing: 7, speaking: 7 });
    expect(result.level).toBeNull();
    expect(result.limitedBy).toEqual(['reading']);
  });
  it('is empty-safe', () => {
    expect(clbResult([], { listening: 8, reading: 8, writing: 8, speaking: 8 }).level).toBeNull();
  });
});
