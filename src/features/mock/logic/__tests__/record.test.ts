import { describe, expect, it } from 'vitest';
import type { QuestionGroup } from '@/content';
import { markSet } from '@/engine/questions';
import { createState, reduce, type MockState } from '../machine';
import { sectionsFor, type MockPlan } from '../plan';
import { answerText, attemptInput, promptFor, sectionMistakes } from '../record';
import { scoreMock, type ScoredSet } from '../score';

const choice: QuestionGroup = {
  id: 'g1',
  type: 'multiple-choice',
  instructions: 'Choose the correct letter, A, B or C.',
  items: [{ n: 1, prompt: 'What is the main aim?', choices: ['To save money', 'To meet friends', 'To learn'], answer: ['C'], explanation: 'She says she wants to learn new skills above all.' }],
};
const gaps: QuestionGroup = {
  id: 'g2',
  type: 'note-completion',
  instructions: 'Complete the notes below. Write ONE WORD ONLY for each answer.',
  wordLimit: 'ONE WORD ONLY',
  body: { kind: 'text', text: '# Club\n- Meets on [[2]] evenings\n- Bring a [[3]] and [[2]]' },
  items: [
    { n: 2, answer: ['Tuesday'], explanation: 'The speaker names Tuesday as the meeting night.' },
    { n: 3, answer: ['towel'], explanation: 'Members are told to bring a towel each week.' },
  ],
};
const set = (id: string): ScoredSet => ({ id, title: `Set ${id}`, groups: [choice, gaps] });

function plan(scope: MockPlan['scope']): MockPlan {
  return { testId: 'academic-1', scope, sections: sectionsFor(scope), listeningParts: 2, readingPassages: 1, part1Count: 0, part3Count: 0, followUps: 0 };
}

describe('promptFor / answerText', () => {
  it('uses the prompt, else the gap line with the gap shown', () => {
    expect(promptFor(choice, choice.items[0]!, 11)).toBe('What is the main aim?');
    expect(promptFor(gaps, gaps.items[0]!, 12)).toBe('Meets on ____ evenings');
    expect(promptFor(gaps, gaps.items[1]!, 13)).toBe('Bring a ____ and …');
  });
  it('spells out choice letters and blanks', () => {
    expect(answerText(choice, choice.items[0]!, 'b')).toBe('B. To meet friends');
    expect(answerText(gaps, gaps.items[0]!, '')).toBe('No answer');
    expect(answerText(gaps, gaps.items[0]!, 'monday')).toBe('monday');
  });
});

describe('sectionMistakes', () => {
  it('files wrong answers under the skill and the set, with the test number in fallback prompts', () => {
    const sets = [set('ls-a'), set('ls-b')];
    const results = [markSet(sets[0]!.groups, { 1: 'C', 2: 'Tuesday', 3: 'towel' }), markSet(sets[1]!.groups, { 1: 'A' })];
    const list = sectionMistakes('listening', sets, results, [0, 3]);
    expect(list.map((m) => m.key)).toEqual(['listening/ls-b/1', 'listening/ls-b/2', 'listening/ls-b/3']);
    expect(list[0]).toMatchObject({ kind: 'listening', refId: 'ls-b', given: 'A. To save money', expected: 'C. To learn', tag: 'multiple-choice' });
    expect(list[1]?.given).toBe('No answer');
  });
});

describe('attemptInput', () => {
  const content = { module: 'academic' as const, listening: [set('l1'), set('l2')], reading: [set('r1')] };
  const test = { id: 'academic-1', module: 'academic' as const, number: 1 };

  it('a single section keeps its band and mode', () => {
    const p = plan('reading');
    let s: MockState = reduce(createState(p), { type: 'begin' }, p);
    s = reduce(s, { type: 'answer', section: 'reading', part: 0, n: 1, value: 'C' }, p);
    s = reduce(s, { type: 'tick', seconds: 125 }, p);
    s = reduce(s, { type: 'submit' }, p);
    const score = scoreMock(s, p, content);
    const input = attemptInput(s, p, score, test, 7);
    expect(input).toMatchObject({ kind: 'mock', refId: 'academic-1', mode: 'reading', correct: 1, total: 3, seconds: 125, title: 'Academic mock test 1 · Reading' });
    expect(input.band).toBe(score.bands.reading);
    expect((input.detail as { bands: object }).bands).toEqual({ reading: score.bands.reading });
  });

  it('a full test without Speaking has no overall band and no mode', () => {
    const p = plan('full');
    let s = createState(p);
    for (const _ of [0, 1, 2]) s = reduce(reduce(s, { type: 'begin' }, p), { type: 'submit' }, p);
    s = reduce(s, { type: 'begin' }, p);
    for (const _ of [0, 1]) s = reduce(s, { type: 'recordingEnded' }, p);
    s = reduce(s, { type: 'submit' }, p);
    s = reduce(s, { type: 'begin' }, p);
    s = reduce(s, { type: 'submit' }, p);
    s = reduce(s, { type: 'begin' }, p);
    s = reduce(s, { type: 'submit' }, p);
    s = reduce(s, { type: 'speakingSkip' }, p);
    const input = attemptInput(s, p, scoreMock(s, p, content), test, 7);
    expect(input.mode).toBeUndefined();
    expect(input.band).toBeUndefined();
    expect(input.title).toBe('Academic mock test 1');
  });
});
