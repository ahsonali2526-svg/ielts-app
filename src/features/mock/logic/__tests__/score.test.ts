import { describe, expect, it } from 'vitest';
import type { QuestionGroup } from '@/content';
import facts from '@/data/facts.json';
import { rawToBand } from '@/lib/scoring';
import { TIMING } from '../constants';
import { createState, type MockState } from '../machine';
import { sectionsFor, type MockPlan } from '../plan';
import { bracket, buildDetail, explainOverall, explainWriting, meanBand, mergeByType, readDetail, scoreMock, scoreQuestions, scoreWriting, type ScoredSet } from '../score';

/** A set of `count` TRUE/FALSE/NOT GIVEN items (answer TRUE) numbered 1..count. */
function tfng(id: string, count: number): ScoredSet {
  const group: QuestionGroup = {
    id: 'g1',
    type: 'true-false-not-given',
    instructions: 'Do the following statements agree with the information in the text?',
    items: Array.from({ length: count }, (_, i) => ({ n: i + 1, prompt: `Statement ${i + 1}`, answer: ['TRUE'], explanation: 'The text says so in the second paragraph, clearly.' })),
  };
  return { id, title: id.toUpperCase(), groups: [group] };
}

function shortAnswer(id: string, count: number): ScoredSet {
  const group: QuestionGroup = {
    id: 'g1',
    type: 'short-answer',
    instructions: 'Answer the questions below with ONE WORD ONLY.',
    wordLimit: 'ONE WORD ONLY',
    items: Array.from({ length: count }, (_, i) => ({ n: i + 1, prompt: `Question ${i + 1}`, answer: ['river'], explanation: 'The speaker names the river as the meeting point.' })),
  };
  return { id, title: id, groups: [group] };
}

const correct = (count: number, of = count) => Object.fromEntries(Array.from({ length: of }, (_, i) => [i + 1, i < count ? 'TRUE' : 'FALSE']));

describe('explainOverall (official rounding examples from facts.json)', () => {
  const examples = (facts as { overallRounding: { examples: { scores: number[]; average: number; overall: number }[] } }).overallRounding.examples;
  it.each(examples.map((e) => [e.scores.join(' '), e]))('%s', (_, e) => {
    const [l = 0, r = 0, w = 0, s = 0] = e.scores;
    const x = explainOverall([l, r, w, s]);
    expect(x.mean).toBeCloseTo(e.average, 6);
    expect(x.band).toBe(e.overall);
  });

  it('names the rule in plain words', () => {
    expect(explainOverall([6.5, 6.5, 5, 7])).toMatchObject({ rule: 'up-half', band: 6.5 });
    expect(explainOverall([6.5, 6.5, 5, 7]).sentence).toContain('.25');
    expect(explainOverall([7, 6.5, 6.5, 7])).toMatchObject({ rule: 'up-whole', band: 7 });
    expect(explainOverall([6.5, 6.5, 5.5, 6])).toMatchObject({ rule: 'down', band: 6 });
    expect(explainOverall([6.5, 6, 6, 7])).toMatchObject({ rule: 'nearest-half', band: 6.5 });
    expect(explainOverall([8, 7, 6.5, 6])).toMatchObject({ rule: 'nearest-whole', band: 7 });
    expect(explainOverall([6, 6, 7, 7])).toMatchObject({ rule: 'exact', band: 6.5 });
    for (const bands of [[6.5, 6.5, 5, 7], [6.5, 6.5, 5.5, 6], [6, 6, 7, 7]] as const) expect(explainOverall(bands).sentence).not.toMatch(/[—–]/);
  });
});

describe('explainWriting', () => {
  it('counts Task 2 twice and gives a conservative low figure', () => {
    const x = explainWriting(6, 6.5);
    expect(x.mean).toBeCloseTo(6.333, 3);
    expect(x.band).toBe(6.5);
    expect(x.low).toBe(6);
    expect(x.sentence).toContain('2 × 6.5');
    expect(explainWriting(6, 6).sentence).toBe('Task 2 counts twice: (6.0 + 2 × 6.0) ÷ 3 = 6.0.');
  });

  it('brackets a mean between half bands', () => {
    expect(bracket(6.25)).toEqual([6, 6.5]);
    expect(bracket(8.9)).toEqual([8.5, 9]);
    expect(meanBand([6, 6.5, 7])).toBe(6.5);
    expect(meanBand([])).toBeNull();
  });
});

describe('scoreQuestions', () => {
  it('pools the parts and converts with the right table', () => {
    const sets = [tfng('a', 13), tfng('b', 13), tfng('c', 14)];
    const answers = [correct(10, 13), correct(10, 13), correct(10, 14)];
    const academic = scoreQuestions(sets, answers, 'readingAcademic');
    expect(academic.correct).toBe(30);
    expect(academic.total).toBe(40);
    expect(academic.band).toBe(rawToBand('readingAcademic', 30));
    const general = scoreQuestions(sets, answers, 'readingGeneral');
    // The same 30 marks are worth less in General Training.
    expect(general.band).toBeLessThan(academic.band);
    expect(academic.parts.map((p) => p.correct)).toEqual([10, 10, 10]);
  });

  it('scales a short section to /40 and scores missing answers as wrong', () => {
    const r = scoreQuestions([shortAnswer('x', 10)], [{ 1: 'River', 2: 'the river', 3: 'rivers' }], 'listening');
    expect(r.correct).toBe(2);
    expect(r.band).toBe(rawToBand('listening', 2, 10));
    expect(scoreQuestions([], [], 'listening').band).toBe(0);
  });

  it('merges the per-type tallies', () => {
    const r = scoreQuestions([tfng('a', 5), shortAnswer('b', 5)], [correct(3, 5), { 1: 'river' }], 'listening');
    expect(mergeByType(r.results)).toEqual({ 'true-false-not-given': { correct: 3, total: 5 }, 'short-answer': { correct: 1, total: 5 } });
  });
});

describe('scoreWriting', () => {
  it('needs both marks, scores an empty task 0 and counts words', () => {
    expect(scoreWriting(['One two three.', 'Four five.'], {})).toEqual({ task1: null, task2: null, band: null, words: [3, 2] });
    expect(scoreWriting(['One two three.', 'Four five.'], { task1: { band: 6 }, task2: { band: 7 } }).band).toBe(6.5);
    expect(scoreWriting(['', 'Four five.'], { task2: { band: 6 } })).toEqual({ task1: 0, task2: 6, band: 4, words: [0, 2] });
  });
});

describe('scoreMock', () => {
  const plan: MockPlan = { testId: 'academic-1', scope: 'full', sections: sectionsFor('full'), listeningParts: 4, readingPassages: 3, part1Count: 3, part3Count: 3, followUps: 1 };
  const content = {
    module: 'academic' as const,
    listening: [tfng('l1', 10), tfng('l2', 10), tfng('l3', 10), tfng('l4', 10)],
    reading: [tfng('r1', 13), tfng('r2', 13), tfng('r3', 14)],
  };
  const finished = (over: Partial<MockState>): MockState => ({
    ...createState(plan),
    index: 4,
    stage: { kind: 'finished' },
    listening: [correct(9, 10), correct(8, 10), correct(7, 10), correct(6, 10)],
    reading: [correct(10, 13), correct(9, 13), correct(8, 14)],
    writing: ['A short report about the chart.', 'An essay with several words in it.'],
    marks: { task1: { band: 6 }, task2: { band: 6.5 }, speaking: { band: 7 } },
    spent: { listening: 1900, reading: TIMING.reading, writing: 3000, speaking: 780 },
    ...over,
  });

  it('gives every section a band and the official overall', () => {
    const score = scoreMock(finished({}), plan, content);
    expect(score.bands).toEqual({ listening: rawToBand('listening', 30), reading: rawToBand('readingAcademic', 27), writing: 6.5, speaking: 7 });
    expect(score.overall).toBe(explainOverall([rawToBand('listening', 30), rawToBand('readingAcademic', 27), 6.5, 7]).band);
    expect(score.correct).toBe(57);
    expect(score.total).toBe(80);
    expect(score.sections.map((s) => s.section)).toEqual(['listening', 'reading', 'writing', 'speaking']);
    expect(score.sections[0]?.seconds).toBe(1900);
    expect(score.byType['true-false-not-given']).toEqual({ correct: 57, total: 80 });
  });

  it('leaves the overall empty when Speaking is skipped', () => {
    const score = scoreMock(finished({ skipped: ['speaking'], marks: { task1: { band: 6 }, task2: { band: 6.5 } } }), plan, content);
    expect(score.overall).toBeNull();
    expect(score.bands.speaking).toBeUndefined();
    expect(score.sections[3]).toMatchObject({ section: 'speaking', status: 'skipped', band: null });
  });

  it('scores a single section on its own', () => {
    const reading: MockPlan = { ...plan, scope: 'reading', sections: ['reading'] };
    const score = scoreMock({ ...finished({}), scope: 'reading', index: 1 }, reading, content);
    expect(score.sections).toHaveLength(1);
    expect(Object.keys(score.bands)).toEqual(['reading']);
    expect(score.total).toBe(40);
  });

  it('builds a detail that reads back unchanged', () => {
    const state = finished({ talk: { seconds: 98, transcript: 'I want to talk about' } });
    const score = scoreMock(state, plan, content);
    const detail = buildDetail(state, score, 'academic', 7);
    const roundTrip = readDetail(JSON.parse(JSON.stringify(detail)));
    expect(roundTrip).toEqual(JSON.parse(JSON.stringify({ ...detail, marks: { task1: { band: 6, criteria: {} }, task2: { band: 6.5, criteria: {} }, speaking: { band: 7, criteria: {} } } })));
    expect(roundTrip?.answers.listening[0]?.[1]).toBe('TRUE');
  });

  it('reads damaged details safely', () => {
    expect(readDetail(null)).toBeNull();
    expect(readDetail({ v: 2, testId: 'x' })).toBeNull();
    const d = readDetail({ v: 1, testId: 'academic-1', scope: 'nonsense', bands: { listening: 'x', reading: 6 }, sections: [{ section: 'reading', band: 6 }, { section: 'cooking' }], writing: 'oops' });
    expect(d?.scope).toBe('full');
    expect(d?.bands).toEqual({ reading: 6 });
    expect(d?.sections).toHaveLength(1);
    expect(d?.writing).toEqual(['', '']);
    expect(d?.target).toBe(7);
  });
});
