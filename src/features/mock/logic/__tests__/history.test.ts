import { describe, expect, it } from 'vitest';
import type { MockTestEntry, QuestionGroup } from '@/content';
import { manifest } from '@/content';
import type { Attempt } from '@/store';
import { attemptBands, attemptOverall, attemptScope, mockHistory, moduleSummary, nextTest } from '../history';
import { findTest, globalAnswers, globalGroups, locate, numberSlots, parseScope, partOffsets, sectionsFor, testsFor, testTitle } from '../plan';

const test = (n: number, module: 'academic' | 'general' = 'academic'): MockTestEntry => ({
  id: `${module}-${n}`, module, number: n, listening: [], reading: [], writingTask1: '', writingTask2: '', speakingPart1: [], cueCard: '',
});

let clock = 1000;
const attempt = (refId: string, over: Partial<Attempt> = {}): Attempt => ({ id: `a${clock}`, kind: 'mock', refId, title: refId, at: (clock += 1000), seconds: 60, xp: 40, ...over });

describe('attempt readers', () => {
  it('reads scope, bands and overall', () => {
    const full = attempt('academic-1', { band: 6.5, detail: { bands: { listening: 7, reading: 6.5, writing: 6, speaking: 6.5 }, overall: 6.5 } });
    expect(attemptScope(full)).toBe('full');
    expect(attemptBands(full)).toEqual({ listening: 7, reading: 6.5, writing: 6, speaking: 6.5 });
    expect(attemptOverall(full)).toBe(6.5);
    const reading = attempt('academic-1', { mode: 'reading', band: 7 });
    expect(attemptScope(reading)).toBe('reading');
    expect(attemptBands(reading)).toEqual({ reading: 7 });
    expect(attemptOverall(reading)).toBeNull();
    const partial = attempt('academic-1', { detail: { bands: { listening: 7, reading: 6.5, writing: 6 }, overall: null } });
    expect(attemptOverall(partial)).toBeNull();
    expect(attemptBands(attempt('academic-1', { detail: { bands: { listening: 0, reading: 'x' } } }))).toEqual({});
  });
});

describe('mockHistory and moduleSummary', () => {
  const tests = [test(1), test(2), test(3)];
  const list = [
    attempt('academic-1', { band: 6, detail: { bands: { listening: 6, reading: 6, writing: 6, speaking: 6 }, overall: 6 } }),
    attempt('academic-1', { mode: 'listening', band: 7.5 }),
    attempt('academic-2', { band: 7, detail: { bands: { listening: 7.5, reading: 7, writing: 6.5, speaking: 7 }, overall: 7 } }),
    attempt('general-1', { band: 8, detail: { overall: 8 } }),
    { ...attempt('academic-3'), kind: 'reading' as const },
  ].reverse();

  it('groups attempts per test with best bands', () => {
    const h = mockHistory(list, tests);
    expect(h['academic-1']?.attempts).toHaveLength(2);
    expect(h['academic-1']?.bestOverall).toBe(6);
    expect(h['academic-1']?.best).toEqual({ listening: 7.5, reading: 6, writing: 6, speaking: 6 });
    expect(h['academic-3']?.attempts).toHaveLength(0);
    expect(h['general-1']).toBeUndefined();
  });

  it('summarises a module, with the trend oldest first', () => {
    const s = moduleSummary(list, tests);
    expect(s.attempts).toHaveLength(3);
    expect(s.bestOverall).toBe(7);
    expect(s.fullCount).toBe(2);
    expect(s.sectionCount).toBe(1);
    expect(s.trend.map((p) => p.value)).toEqual([6, 7]);
    expect(s.best.listening).toBe(7.5);
  });

  it('suggests the test in progress, then the first untaken, then the oldest', () => {
    const h = mockHistory(list, tests);
    expect(nextTest(tests, h, new Set(['academic-2']))?.id).toBe('academic-2');
    expect(nextTest(tests, h, new Set())?.id).toBe('academic-3');
    const allDone = [...list, attempt('academic-3', { detail: { overall: 5 } })].sort((a, b) => b.at - a.at);
    expect(nextTest(tests, mockHistory(allDone, tests), new Set())?.id).toBe('academic-1');
    expect(nextTest([], {}, new Set())).toBeNull();
  });
});

describe('plan helpers', () => {
  const part = (from: number, to: number): QuestionGroup[] => [
    { id: 'g1', type: 'short-answer', instructions: 'Answer the questions below.', items: Array.from({ length: to - from + 1 }, (_, i) => ({ n: from + i, answer: ['x'], explanation: 'An explanation long enough.' })) },
  ];

  it('numbers parts 1-40 by their own item numbers', () => {
    const parts = [part(1, 10), part(1, 10), part(1, 10), part(1, 10)];
    expect(partOffsets(parts)).toEqual([0, 10, 20, 30]);
    const slots = numberSlots(parts);
    expect(slots).toHaveLength(40);
    expect(locate(slots, 27)).toEqual({ global: 27, part: 2, n: 7 });
    const groups = globalGroups(parts);
    expect(groups.map((g) => g.id)).toEqual(['p1-g1', 'p2-g1', 'p3-g1', 'p4-g1']);
    expect(groups[3]?.items[9]?.n).toBe(40);
    expect(globalAnswers(parts, [{ 2: 'a' }, {}, { 10: 'b' }, {}])).toEqual({ 2: 'a', 30: 'b' });
  });

  it('handles reading passages of 13, 13 and 14 questions', () => {
    expect(partOffsets([part(1, 13), part(1, 13), part(1, 14)])).toEqual([0, 13, 26]);
  });

  it('reads scopes, titles and the manifest safely', () => {
    expect(parseScope('reading')).toBe('reading');
    expect(parseScope('cooking')).toBe('full');
    expect(parseScope(null)).toBe('full');
    expect(sectionsFor('writing')).toEqual(['writing']);
    expect(testTitle(test(3, 'general'))).toBe('General Training mock test 3');
    expect(testTitle(test(2), 'speaking')).toBe('Academic mock test 2 · Speaking');
    expect(findTest(undefined)).toBeUndefined();
    expect(testsFor('academic', [test(2), test(1), test(1, 'general')]).map((t) => t.number)).toEqual([1, 2]);
  });

  it('finds every test of the real manifest with complete parts', () => {
    for (const t of manifest.mockTests) {
      expect(findTest(t.id)?.id).toBe(t.id);
      expect(t.listening).toHaveLength(4);
      expect(t.reading).toHaveLength(3);
      expect(manifest.listening.some((l) => l.id === t.listening[0])).toBe(true);
    }
  });
});
