import { describe, expect, it } from 'vitest';
import { firstRunPart, fitRun, formatRun, parseMode, parseRun, runStep, runTotals, setHref } from './run';

const entries = [
  { id: 't1p1', test: 1, part: 1 },
  { id: 't1p2', test: 1, part: 2 },
  { id: 't1p3', test: 1, part: 3 },
  { id: 't1p4', test: 1, part: 4 },
  { id: 't2p1', test: 2, part: 1 },
];

describe('parseRun / formatRun', () => {
  it('returns null outside a run and [] at the start', () => {
    expect(parseRun(null)).toBeNull();
    expect(parseRun('start')).toEqual([]);
    expect(parseRun('')).toEqual([]);
  });
  it('round-trips scores', () => {
    const scores = [
      { correct: 7, total: 10 },
      { correct: 10, total: 10 },
    ];
    expect(parseRun(formatRun(scores))).toEqual(scores);
    expect(formatRun([])).toBe('start');
  });
  it('rejects nonsense and impossible scores', () => {
    expect(parseRun('abc')).toEqual([]);
    expect(parseRun('11-10')).toEqual([]);
    expect(parseRun('3-0')).toEqual([]);
  });
  it('keeps at most three earlier parts', () => {
    expect(parseRun('1-10.2-10.3-10.4-10')).toHaveLength(3);
  });
});

describe('parseMode and setHref', () => {
  it('accepts only the two modes', () => {
    expect(parseMode('exam')).toBe('exam');
    expect(parseMode('practice')).toBe('practice');
    expect(parseMode('fast')).toBeNull();
  });
  it('builds links with run and mode', () => {
    expect(setHref('a b')).toBe('/listening/a%20b');
    expect(setHref('x', { mode: 'exam', run: [] })).toBe('/listening/x?run=start&mode=exam');
  });
});

describe('runTotals', () => {
  it('adds the parts and gives the official band for 40 questions', () => {
    const t = runTotals([
      { correct: 8, total: 10 },
      { correct: 8, total: 10 },
      { correct: 7, total: 10 },
      { correct: 7, total: 10 },
    ]);
    expect(t.correct).toBe(30);
    expect(t.total).toBe(40);
    expect(t.band).toBe(7);
  });
  it('is zero for an empty run', () => {
    expect(runTotals([])).toEqual({ correct: 0, total: 0, band: 0 });
  });
});

describe('runStep', () => {
  const score = { correct: 6, total: 10 };
  it('is single outside a run', () => {
    expect(runStep(entries, { test: 1, part: 1 }, null, score, 'exam')).toEqual({ kind: 'single' });
  });
  it('goes to the next part of the same test with the scores so far', () => {
    const step = runStep(entries, { test: 1, part: 2 }, [{ correct: 9, total: 10 }], score, 'exam');
    expect(step.kind).toBe('next');
    if (step.kind !== 'next') return;
    expect(step.part).toBe(3);
    expect(step.href).toBe('/listening/t1p3?run=9-10.6-10&mode=exam');
  });
  it('finishes after the last part', () => {
    const run = [score, score, score];
    const step = runStep(entries, { test: 1, part: 4 }, run, score, 'practice');
    expect(step).toEqual({ kind: 'finished', scores: [score, score, score, score] });
  });
  it('finishes when the test has no later part', () => {
    expect(runStep(entries, { test: 2, part: 1 }, [], score, 'exam').kind).toBe('finished');
  });
});

describe('fitRun / firstRunPart', () => {
  it('passes null through and empties a run at part 1', () => {
    expect(fitRun(null, 2)).toBeNull();
    expect(fitRun([{ correct: 8, total: 10 }], 1)).toEqual([]);
  });
  it('keeps at most the scores of the earlier parts, newest last', () => {
    const run = [{ correct: 1, total: 10 }, { correct: 2, total: 10 }, { correct: 3, total: 10 }];
    expect(fitRun(run, 3)).toEqual([{ correct: 2, total: 10 }, { correct: 3, total: 10 }]);
    expect(fitRun(run, 4)).toEqual(run);
  });
  it('labels parts from where the run started', () => {
    expect(firstRunPart(4, 3)).toBe(1);
    expect(firstRunPart(3, 0)).toBe(3);
    expect(firstRunPart(2, 5)).toBe(1);
  });
});
