import { describe, expect, it } from 'vitest';
import { QUESTION_TYPES, type QuestionGroup } from '@/content';
import { DIAGRAM_SET } from '../demo/fixtures';
import { countAnswered, countQuestions, firstUnanswered, markSet } from '../mark';
import { groupOfType, keyAnswers, LISTENING, listeningSet, READING, readingSet } from './content';

const only = (group: QuestionGroup) => [group];

describe('markSet on the whole real bank', () => {
  const sets = [...READING, ...LISTENING];

  it('has real content to test with', () => {
    expect(READING.length).toBeGreaterThan(0);
    expect(LISTENING.length).toBeGreaterThan(0);
  });

  it('gives full marks to the answer key of every set', () => {
    for (const set of sets) {
      const result = markSet(set.groups, keyAnswers(set.groups));
      expect(result.correct, set.id).toBe(result.total);
      expect(result.total, set.id).toBe(countQuestions(set.groups));
    }
  });

  it('accepts every listed variant of every typed answer', () => {
    for (const set of sets) {
      for (const group of set.groups) {
        if (group.options?.length || !['sentence-completion', 'summary-completion', 'note-completion', 'table-completion', 'flow-chart-completion', 'form-completion', 'short-answer'].includes(group.type)) continue;
        for (const item of group.items) {
          for (const variant of item.answer) {
            expect(markSet(only(group), { [item.n]: variant }).items[item.n]?.ok, `${set.id} q${item.n} "${variant}"`).toBe(true);
          }
        }
      }
    }
  });

  it('gives nothing for blank answers, and reports what was given', () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    const result = markSet(set.groups, {});
    expect(result.correct).toBe(0);
    expect(result.total).toBe(13);
    expect(Object.values(result.items).every((r) => r.given === '' && !r.ok)).toBe(true);
  });
});

describe('choice types compare case-insensitively', () => {
  it('true-false-not-given', () => {
    const { group } = groupOfType('true-false-not-given');
    const answers = Object.fromEntries(group.items.map((it) => [it.n, ` ${(it.answer[0] ?? '').toLowerCase().replace(' ', '   ')} `]));
    const result = markSet(only(group), answers);
    expect(result.correct).toBe(group.items.length);
    expect(result.byType['true-false-not-given']).toEqual({ correct: group.items.length, total: group.items.length });
  });

  it('true-false-not-given marks a wrong judgement wrong', () => {
    const { group } = groupOfType('true-false-not-given', (g) => g.items.some((it) => it.answer[0] === 'TRUE'));
    const item = group.items.find((it) => it.answer[0] === 'TRUE');
    if (!item) throw new Error('fixture');
    const entry = markSet(only(group), { [item.n]: 'FALSE' }).items[item.n];
    expect(entry).toMatchObject({ ok: false, given: 'FALSE', expected: ['TRUE'], type: 'true-false-not-given', groupId: group.id });
  });

  it('yes-no-not-given', () => {
    const { group } = groupOfType('yes-no-not-given');
    const answers = Object.fromEntries(group.items.map((it) => [it.n, (it.answer[0] ?? '').toLowerCase()]));
    expect(markSet(only(group), answers).correct).toBe(group.items.length);
    // TRUE is not a YES/NO answer.
    const yes = group.items.find((it) => it.answer[0] === 'YES');
    if (yes) expect(markSet(only(group), { [yes.n]: 'TRUE' }).items[yes.n]?.ok).toBe(false);
  });

  it('multiple-choice letters', () => {
    const set = readingSet('ac-t01-p3', ['multiple-choice']);
    const group = set.groups.find((g) => g.type === 'multiple-choice');
    if (!group) throw new Error('fixture');
    const item = group.items[0];
    if (!item) throw new Error('fixture');
    const key = item.answer[0] ?? 'A';
    expect(markSet(only(group), { [item.n]: key.toLowerCase() }).items[item.n]?.ok).toBe(true);
    const wrong = key === 'A' ? 'B' : 'A';
    expect(markSet(only(group), { [item.n]: wrong }).items[item.n]).toMatchObject({ ok: false, given: wrong, expected: [key] });
  });

  it('matching-headings roman numerals ignore case', () => {
    const { group } = groupOfType('matching-headings');
    const answers = Object.fromEntries(group.items.map((it) => [it.n, (it.answer[0] ?? '').toUpperCase()]));
    expect(markSet(only(group), answers).correct).toBe(group.items.length);
  });

  it.each(['matching-information', 'matching-features', 'matching-sentence-endings', 'matching', 'map-labelling'] as const)('%s', (type) => {
    const { group } = groupOfType(type);
    const right = markSet(only(group), Object.fromEntries(group.items.map((it) => [it.n, (it.answer[0] ?? '').toLowerCase()])));
    expect(right.correct).toBe(group.items.length);
    expect(right.byType[type]?.total).toBe(group.items.length);
    const wrong = markSet(only(group), Object.fromEntries(group.items.map((it) => [it.n, 'Z'])));
    expect(wrong.correct).toBe(0);
  });

  it('a word-bank summary is marked by option key, not by typing the word', () => {
    const { group } = groupOfType('summary-completion', (g) => (g.options?.length ?? 0) > 0);
    const item = group.items[0];
    if (!item) throw new Error('fixture');
    const key = item.answer[0] ?? '';
    const word = group.options?.find((o) => o.key === key)?.text ?? '';
    expect(markSet(only(group), { [item.n]: key.toLowerCase() }).items[item.n]?.ok).toBe(true);
    expect(markSet(only(group), { [item.n]: word }).items[item.n]?.ok).toBe(false);
  });
});

describe('typed answers use matchesAnswer', () => {
  it('sentence completion forgives case, punctuation and a leading article', () => {
    const { group } = groupOfType('sentence-completion', (g) => !g.options?.length);
    const item = group.items[0];
    if (!item) throw new Error('fixture');
    const key = item.answer[0] ?? '';
    for (const variant of [key.toUpperCase(), `  ${key}. `, `the ${key}`]) {
      expect(markSet(only(group), { [item.n]: variant }).items[item.n]?.ok, variant).toBe(true);
    }
    expect(markSet(only(group), { [item.n]: `${key} extra words here` }).items[item.n]?.ok).toBe(false);
  });

  it('form completion understands prices, times, dates and spelt names', () => {
    const set = listeningSet('ls-t01-p1');
    const result = markSet(set.groups, { 3: 'May 9th', 4: '6:30pm', 5: 'deverell', 7: '96', 8: 'Bank Transfer' });
    expect([3, 4, 5, 7, 8].map((n) => result.items[n]?.ok)).toEqual([true, true, true, true, true]);
    expect(markSet(set.groups, { 5: 'Deverel' }).items[5]?.ok).toBe(false);
  });

  it.each(['table-completion', 'note-completion', 'flow-chart-completion', 'short-answer', 'summary-completion'] as const)('%s accepts the key and rejects a wrong word', (type) => {
    const { group } = groupOfType(type, (g) => !g.options?.length);
    const item = group.items[0];
    if (!item) throw new Error('fixture');
    expect(markSet(only(group), { [item.n]: ` ${(item.answer[0] ?? '').toUpperCase()} ` }).items[item.n]?.ok).toBe(true);
    expect(markSet(only(group), { [item.n]: 'zebra crossing' }).items[item.n]?.ok).toBe(false);
  });

  it('diagram labelling (inline fixture)', () => {
    const result = markSet(DIAGRAM_SET.groups, { 1: 'Earth', 2: 'a pebble', 3: 'condenses', 4: 'cup', 7: 'A hole' });
    expect([1, 2, 3, 4, 7].map((n) => result.items[n]?.ok)).toEqual([true, true, true, false, true]);
    expect(result.byType['diagram-labelling']).toEqual({ correct: 3, total: 6 });
    expect(result.byType['short-answer']).toEqual({ correct: 1, total: 2 });
  });
});

describe('multiple-select is marked as a set', () => {
  // ls-t02-p3 g1: "Which TWO parts ... did the tutor praise?" key B and D, items 1 and 2.
  const group = listeningSet('ls-t02-p3').groups.find((g) => g.id === 'g1');
  if (!group) throw new Error('fixture');
  const keys = group.items.map((it) => it.answer[0]);
  const mark = (a: Record<number, string>) => markSet(only(group), a);

  it('uses the real two-mark group', () => {
    expect(group.type).toBe('multiple-select');
    expect(keys).toEqual(['B', 'D']);
  });

  it('both right in slot order', () => {
    expect(mark({ 1: 'B', 2: 'D' }).correct).toBe(2);
  });

  it('order does not matter', () => {
    const result = mark({ 1: 'D', 2: 'B' });
    expect(result.correct).toBe(2);
    expect(result.items[1]).toMatchObject({ ok: true, given: 'B', expected: ['B'] });
    expect(result.items[2]).toMatchObject({ ok: true, given: 'D', expected: ['D'] });
  });

  it('one right, one wrong: the miss reports the wrong letter', () => {
    const result = mark({ 1: 'A', 2: 'B' });
    expect(result.correct).toBe(1);
    expect(result.items[1]).toMatchObject({ ok: true, given: 'B' });
    expect(result.items[2]).toMatchObject({ ok: false, given: 'A', expected: ['D'] });
  });

  it('a letter chosen twice counts once', () => {
    const result = mark({ 1: 'B', 2: 'b' });
    expect(result.correct).toBe(1);
    expect(result.items[2]).toMatchObject({ ok: false, given: '' });
  });

  it('lower case and spaces are fine', () => {
    expect(mark({ 1: ' d', 2: 'b ' }).correct).toBe(2);
  });

  it('a single right letter in either slot earns its mark', () => {
    expect(mark({ 2: 'D' }).correct).toBe(1);
    expect(mark({ 1: 'D' }).items[2]?.ok).toBe(true);
  });

  it('two wrong letters earn nothing and are both reported', () => {
    const result = mark({ 1: 'A', 2: 'C' });
    expect(result.correct).toBe(0);
    expect([result.items[1]?.given, result.items[2]?.given]).toEqual(['A', 'C']);
  });

  it('nothing chosen', () => {
    const result = mark({});
    expect(result.correct).toBe(0);
    expect(result.total).toBe(2);
    expect(result.byType['multiple-select']).toEqual({ correct: 0, total: 2 });
  });

  it('three-mark groups work the same way', () => {
    const three: QuestionGroup = {
      ...group,
      id: 'three',
      items: [
        { n: 5, answer: ['A'], explanation: 'Option A is mentioned in the talk.' },
        { n: 6, answer: ['C'], explanation: 'Option C is mentioned in the talk.' },
        { n: 7, answer: ['E'], explanation: 'Option E is mentioned in the talk.' },
      ],
    };
    const result = markSet([three], { 5: 'E', 6: 'B', 7: 'A' });
    expect(result.correct).toBe(2);
    expect(result.items[6]).toMatchObject({ ok: false, given: 'B', expected: ['C'] });
  });

  it('an item that accepts several letters never blocks another item (best pairing wins)', () => {
    // Item 1 accepts A or B, item 2 only A. Choosing A and B must earn both marks, whatever the slot order.
    const overlap: QuestionGroup = {
      ...group,
      id: 'overlap',
      items: [
        { n: 1, answer: ['A', 'B'], explanation: 'Either A or B is accepted here.' },
        { n: 2, answer: ['A'], explanation: 'Only A is accepted here.' },
      ],
    };
    for (const answers of [{ 1: 'A', 2: 'B' }, { 1: 'B', 2: 'A' }]) {
      const result = markSet([overlap], answers);
      expect(result.correct).toBe(2);
      expect(result.items[1]).toMatchObject({ ok: true, given: 'B' });
      expect(result.items[2]).toMatchObject({ ok: true, given: 'A' });
    }
    // Only A chosen: one letter pays one item, never two.
    expect(markSet([overlap], { 1: 'A' }).correct).toBe(1);
  });
});

describe('totals and helpers', () => {
  it('copes with an empty group and an empty set', () => {
    const { group } = groupOfType('true-false-not-given');
    const empty: QuestionGroup = { ...group, id: 'empty', items: [] };
    const result = markSet([empty, group], keyAnswers([group]));
    expect(result.total).toBe(group.items.length);
    expect(result.correct).toBe(group.items.length);
    expect(markSet([], {})).toEqual({ total: 0, correct: 0, items: {}, byType: {} });
    expect(countQuestions([])).toBe(0);
    expect(firstUnanswered([empty], {})).toBeNull();
  });

  it('byType adds up across groups of the same type', () => {
    const set = readingSet('ac-t01-p2', ['matching-headings']);
    const result = markSet(set.groups, keyAnswers(set.groups));
    const sum = Object.values(result.byType).reduce((s, t) => s + (t?.total ?? 0), 0);
    expect(sum).toBe(result.total);
    for (const type of Object.keys(result.byType)) expect(QUESTION_TYPES).toContain(type);
  });

  it('countQuestions, countAnswered and firstUnanswered', () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    expect(countQuestions(set.groups)).toBe(13);
    expect(firstUnanswered(set.groups, {})).toBe(1);
    expect(firstUnanswered(set.groups, { 1: 'TRUE', 2: '  ', 3: 'FALSE' })).toBe(2);
    expect(countAnswered(set.groups, { 1: 'TRUE', 2: '  ', 3: 'FALSE' })).toBe(2);
    expect(firstUnanswered(set.groups, keyAnswers(set.groups))).toBeNull();
  });
});
