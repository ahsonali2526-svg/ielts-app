import { describe, expect, it } from 'vitest';
import type { QuestionGroup, ReadingSet } from '@/content';
import { markSet } from '@/engine/questions';
import { answerText, buildMistakes, promptFor } from './mistakes';

const explanation = 'Because the passage says so in paragraph B, clearly.';

const mc: QuestionGroup = {
  id: 'mc', type: 'multiple-choice', instructions: 'Choose the correct letter, A, B, C or D.',
  items: [{ n: 1, prompt: 'Why did   costs rise?', choices: ['Fuel', 'Rising wages', 'Tax'], answer: ['B'], explanation }],
};
const notes: QuestionGroup = {
  id: 'notes', type: 'note-completion', instructions: 'Complete the notes below.', wordLimit: 'ONE WORD ONLY',
  body: { kind: 'text', text: '# Tea\n- Pluckers take the [[2]] and two [[3]]\n- Dried in [[4]]' },
  items: [
    { n: 2, answer: ['bud'], explanation },
    { n: 3, answer: ['leaves'], explanation },
    { n: 4, answer: ['ovens'], explanation },
  ],
};
const table: QuestionGroup = {
  id: 'table', type: 'table-completion', instructions: 'Complete the table below.',
  body: { kind: 'table', headers: ['Stage', 'Detail'], rows: [['Rolling', 'breaks the [[5]]']] },
  items: [{ n: 5, answer: ['cells'], explanation }],
};
const headings: QuestionGroup = {
  id: 'head', type: 'matching-headings', instructions: 'Choose the correct heading for each paragraph.',
  options: [{ key: 'i', text: 'A long history' }, { key: 'ii', text: 'Modern methods' }],
  items: [{ n: 6, prompt: 'Paragraph A', answer: ['ii'], explanation }],
};

const set = { id: 'ac-test', title: 'Tea', groups: [mc, notes, table, headings] } as Pick<ReadingSet, 'id' | 'title' | 'groups'>;

describe('promptFor', () => {
  it('uses the item prompt, tidied', () => {
    expect(promptFor(mc, mc.items[0]!)).toBe('Why did costs rise?');
  });
  it('shows the gap line for completion tasks', () => {
    expect(promptFor(notes, notes.items[0]!)).toBe('Pluckers take the ____ and two …');
    expect(promptFor(table, table.items[0]!)).toBe('Rolling · breaks the ____');
  });
  it('falls back to the question number', () => {
    expect(promptFor({ ...notes, body: undefined }, notes.items[0]!)).toBe('Question 2');
  });
});

describe('answerText', () => {
  it('spells out letters and option keys', () => {
    expect(answerText(mc, mc.items[0]!, 'b')).toBe('B. Rising wages');
    expect(answerText(headings, headings.items[0]!, 'ii')).toBe('ii. Modern methods');
    expect(answerText(notes, notes.items[0]!, 'leaf')).toBe('leaf');
    expect(answerText(notes, notes.items[0]!, '  ')).toBe('No answer');
  });
});

describe('buildMistakes', () => {
  it('logs wrong and blank answers only, in question order', () => {
    const result = markSet(set.groups, { 1: 'B', 2: 'tip', 3: 'leaves', 6: 'i' });
    const log = buildMistakes(set, result);
    expect(log.map((m) => m.key)).toEqual(['reading/ac-test/2', 'reading/ac-test/4', 'reading/ac-test/5', 'reading/ac-test/6']);
    expect(log[0]).toMatchObject({ kind: 'reading', refId: 'ac-test', title: 'Tea', tag: 'note-completion', given: 'tip', expected: 'bud', explanation });
    expect(log[1]?.given).toBe('No answer');
    expect(log[3]).toMatchObject({ given: 'i. A long history', expected: 'ii. Modern methods' });
  });

  it('logs nothing for a perfect run', () => {
    const result = markSet(set.groups, { 1: 'B', 2: 'bud', 3: 'leaves', 4: 'ovens', 5: 'cells', 6: 'ii' });
    expect(buildMistakes(set, result)).toEqual([]);
  });
});
