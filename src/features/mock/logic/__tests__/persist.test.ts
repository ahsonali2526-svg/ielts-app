import { describe, expect, it } from 'vitest';
import { createState, reduce, type MockAction, type MockState } from '../machine';
import { decodeState, encodeState, META_KEY, progressKey, resumeSummary, savedScope } from '../persist';
import { sectionsFor, type MockPlan } from '../plan';

const plan: MockPlan = { testId: 'academic-2', scope: 'full', sections: sectionsFor('full'), listeningParts: 4, readingPassages: 3, part1Count: 9, part3Count: 5, followUps: 2 };
const run = (actions: MockAction[], from = createState(plan)): MockState => actions.reduce((s, a) => reduce(s, a, plan), from);

describe('encode / decode', () => {
  it('round-trips a sitting in the middle of Reading', () => {
    const s = run([
      { type: 'begin' },
      { type: 'answer', section: 'listening', part: 0, n: 1, value: 'Smith' },
      { type: 'answer', section: 'listening', part: 3, n: 10, value: 'oxygen' },
      { type: 'flag', section: 'listening', n: 34 },
      { type: 'ready' },
      { type: 'recordingEnded' },
      { type: 'ready' },
      { type: 'recordingEnded' },
      { type: 'ready' },
      { type: 'recordingEnded' },
      { type: 'ready' },
      { type: 'recordingEnded' },
      { type: 'submit' },
      { type: 'begin' },
      { type: 'answer', section: 'reading', part: 1, n: 7, value: 'iv' },
      { type: 'answer', section: 'reading', part: 2, n: 14, value: 'NOT GIVEN' },
      { type: 'flag', section: 'reading', n: 27 },
      { type: 'tick', seconds: 600 },
    ]);
    const saved = encodeState(s);
    expect(saved.answers[1001]).toBe('Smith');
    expect(saved.answers[1310]).toBe('oxygen');
    expect(saved.answers[2107]).toBe('iv');
    expect(saved.answers[2214]).toBe('NOT GIVEN');
    expect(typeof saved.answers[META_KEY]).toBe('string');

    const back = decodeState(saved, plan);
    expect(back).not.toBeNull();
    expect(back?.stage).toEqual({ kind: 'reading' });
    expect(back?.index).toBe(1);
    expect(back?.remaining).toBe(3000);
    expect(back?.listening[0]).toEqual({ 1: 'Smith' });
    expect(back?.listening[3]).toEqual({ 10: 'oxygen' });
    expect(back?.reading[1]).toEqual({ 7: 'iv' });
    expect(back?.reading[2]).toEqual({ 14: 'NOT GIVEN' });
    expect(back?.flags).toEqual({ listening: [34], reading: [27] });
    expect(back?.spent.reading).toBe(600);
    expect(back?.elapsed).toBe(s.elapsed);
    expect(back?.notice).toBeNull();
  });

  it('keeps both writing texts, the speaking position, the talk and marks', () => {
    const atWriting: MockState = { ...createState(plan), index: 2 };
    const s = run([{ type: 'begin' }, { type: 'write', task: 0, text: 'The graph shows...' }, { type: 'write', task: 1, text: 'Many people believe...' }, { type: 'submit' }, { type: 'begin' }, { type: 'speakingNext' }], atWriting);
    const withTalk: MockState = { ...s, speaking: { part: 2, step: 'talk' }, talk: { seconds: 104, transcript: 'I would like to describe' } };
    const back = decodeState(encodeState(withTalk), plan);
    expect(back?.writing).toEqual(['The graph shows...', 'Many people believe...']);
    expect(back?.speaking).toEqual({ part: 2, step: 'talk' });
    expect(back?.talk).toEqual({ seconds: 104, transcript: 'I would like to describe' });
    const marking: MockState = { ...withTalk, index: 4, stage: { kind: 'marking' }, marks: { task1: { band: 6, criteria: { task: 6, coherence: 6 } }, speaking: { band: 6.5 } } };
    expect(decodeState(encodeState(marking), plan)?.marks).toEqual({ task1: { band: 6, criteria: { task: 6, coherence: 6 } }, speaking: { band: 6.5 } });
  });

  it('returns null for another test, another scope, a newer version or rubbish', () => {
    const saved = encodeState(createState(plan));
    expect(decodeState(saved, { ...plan, testId: 'academic-3' })).toBeNull();
    expect(decodeState(saved, { ...plan, scope: 'reading', sections: ['reading'] })).toBeNull();
    expect(decodeState({ answers: { 0: '{"v":2,"testId":"academic-2","scope":"full"}' }, elapsed: 0 }, plan)).toBeNull();
    expect(decodeState({ answers: { 0: 'not json' }, elapsed: 0 }, plan)).toBeNull();
    expect(decodeState({ answers: {}, elapsed: 0 }, plan)).toBeNull();
    expect(decodeState(undefined, plan)).toBeNull();
  });

  it('repairs impossible positions instead of crashing', () => {
    const meta = { v: 1, testId: 'academic-2', scope: 'full', index: 1, stage: { kind: 'writing' }, remaining: -40, speaking: { part: 3, q: 99 }, flags: { listening: [3, 'x', 3, -1] } };
    const back = decodeState({ answers: { 0: JSON.stringify(meta), 1001: 'kept', 1999: 'kept too', 5000: 'ignored' }, elapsed: Number.NaN }, plan);
    // Index 1 is Reading, so a Writing stage there restarts at the Reading intro.
    expect(back?.stage).toEqual({ kind: 'intro' });
    expect(back?.remaining).toBeNull();
    expect(back?.speaking).toEqual({ part: 1, q: 0 });
    expect(back?.flags.listening).toEqual([3]);
    expect(back?.listening[0]).toEqual({ 1: 'kept' });
    expect(back?.listening[9]).toBeUndefined();
    expect(back?.elapsed).toBe(0);
  });

  it('treats a saved "finished" sitting as one still to be marked', () => {
    const meta = { v: 1, testId: 'academic-2', scope: 'full', index: 4, stage: { kind: 'finished' } };
    expect(decodeState({ answers: { 0: JSON.stringify(meta) }, elapsed: 10 }, plan)?.stage).toEqual({ kind: 'marking' });
  });

  it('reads the saved scope before the plan exists', () => {
    const reading: MockPlan = { ...plan, scope: 'reading', sections: ['reading'] };
    expect(savedScope(encodeState(createState(reading)), 'academic-2')).toBe('reading');
    expect(savedScope(encodeState(createState(reading)), 'academic-9')).toBeNull();
    expect(savedScope(undefined, 'academic-2')).toBeNull();
  });
});

describe('resumeSummary', () => {
  it('describes where the learner left off', () => {
    const s: MockState = { ...createState(plan), index: 1, stage: { kind: 'reading' }, remaining: 2521 };
    expect(resumeSummary(encodeState(s), 'academic-2', plan.sections)).toEqual({ section: 'reading', minutesLeft: 43, marking: false });
    const m: MockState = { ...createState(plan), index: 4, stage: { kind: 'marking' } };
    expect(resumeSummary(encodeState(m), 'academic-2', plan.sections)).toEqual({ section: null, minutesLeft: null, marking: true });
  });

  it('uses the store key convention', () => {
    expect(progressKey('general-3')).toBe('mock/general-3');
  });
});
