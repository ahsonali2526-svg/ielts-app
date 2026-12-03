import { describe, expect, it } from 'vitest';
import { loadListening, manifest, type QuestionGroup } from '@/content';
import { markSet } from '@/engine/questions';
import { bodyLine, buildMistakes, clock, describeAnswer, fixedKeys, headlineFor, itemContext, scaledTo40 } from './review';
import { formatRun, parseMode, parseRun, runTotals, setHref } from './run';

const form: QuestionGroup = {
  id: 'g1',
  type: 'form-completion',
  instructions: 'Complete the form below.',
  wordLimit: 'ONE WORD AND/OR A NUMBER',
  body: { kind: 'text', title: 'Booking form', text: '# Course\nPottery course chosen: [[1]]\n- Must bring: an [[2]] and [[3]]' },
  items: [
    { n: 1, answer: ['wheel throwing'], explanation: 'The caller chooses the wheel class.' },
    { n: 2, answer: ['apron'], explanation: 'She is told to bring an apron.' },
    { n: 3, answer: ['towel'], explanation: 'She is told to bring a towel too.' },
  ],
};

const table: QuestionGroup = {
  id: 'g2',
  type: 'table-completion',
  instructions: 'Complete the table below.',
  body: { kind: 'table', headers: ['Flat', 'Rent', 'Problem'], rows: [['Tannery Court', '£[[4]]', 'no lift'], ['[[5]] Road', '£820', 'noise']] },
  items: [
    { n: 4, answer: ['750'], explanation: 'The rent is seven hundred and fifty.' },
    { n: 5, answer: ['Alder'], explanation: 'The road is spelled out as Alder.' },
  ],
};

const choice: QuestionGroup = {
  id: 'g3',
  type: 'multiple-choice',
  instructions: 'Choose the correct letter, A, B or C.',
  items: [{ n: 6, prompt: 'What is new this year?', choices: ['a species', 'longer hours', 'a walk-in enclosure'], answer: ['C'], explanation: 'The enclosure is new this year.' }],
};

const matching: QuestionGroup = {
  id: 'g4',
  type: 'matching',
  instructions: 'Which comment does the tutor make about each section?',
  options: [{ key: 'A', text: 'too long' }, { key: 'B', text: 'well organised' }],
  items: [{ n: 7, prompt: 'Introduction', answer: ['B'], explanation: 'The tutor praises the structure.' }],
};

describe('question context', () => {
  it('finds the gap line in a form, a table and a flow chart', () => {
    expect(bodyLine(form, 1)).toBe('Pottery course chosen: ____');
    expect(bodyLine(form, 3)).toBe('Must bring: an ____ and ____');
    expect(bodyLine(table, 4)).toBe('Tannery Court · Rent: £____');
    expect(bodyLine(table, 5)).toBe('Flat: ____ Road');
    expect(bodyLine({ ...form, body: { kind: 'flow', steps: ['Collect clay', 'Shape it on the [[1]]'] } }, 1)).toBe('Shape it on the ____');
    expect(bodyLine(form, 9)).toBeNull();
    expect(bodyLine(choice, 6)).toBeNull();
  });

  it('builds a prompt for every kind of item', () => {
    expect(itemContext(form, form.items[0]!)).toBe('Pottery course chosen: ____');
    expect(itemContext(choice, choice.items[0]!)).toBe('What is new this year?');
    expect(itemContext({ ...matching, type: 'map-labelling' }, matching.items[0]!)).toBe('Map: Introduction');
    expect(itemContext({ ...matching, type: 'multiple-select', prompt: 'Which TWO things?' }, matching.items[0]!)).toBe('Which TWO things?');
    expect(itemContext({ ...choice, items: [] }, { n: 9, answer: ['A'], explanation: 'x'.repeat(20) })).toBe('Question 9');
  });

  it('spells out choice answers with their text', () => {
    expect(describeAnswer(choice, choice.items[0]!, 'c')).toBe('C (a walk-in enclosure)');
    expect(describeAnswer(choice, choice.items[0]!, 'Z')).toBe('Z');
    expect(describeAnswer(matching, matching.items[0]!, 'B')).toBe('B (well organised)');
    expect(describeAnswer(form, form.items[0]!, ' apron ')).toBe('apron');
    expect(describeAnswer(form, form.items[0]!, '')).toBe('');
  });
});

describe('mistakes', () => {
  const set = { id: 'ls-test', title: 'Booking a course', groups: [form, table, choice, matching] };

  it('logs wrong and blank answers with readable prompts, and lists the ones now right', () => {
    const result = markSet(set.groups, { 1: 'wheel throwing', 2: 'apple', 4: '750', 6: 'A', 7: 'B' });
    const mistakes = buildMistakes(set, result);
    expect(mistakes.map((m) => m.key)).toEqual(['listening/ls-test#2', 'listening/ls-test#3', 'listening/ls-test#5', 'listening/ls-test#6']);
    expect(mistakes[1]).toMatchObject({ given: '(blank)', expected: 'towel', prompt: 'Must bring: an ____ and ____', tag: 'form-completion', kind: 'listening' });
    expect(mistakes[3]).toMatchObject({ given: 'A (a species)', expected: 'C (a walk-in enclosure)' });
    expect(fixedKeys(set.id, result).sort()).toEqual(['listening/ls-test#1', 'listening/ls-test#4', 'listening/ls-test#7']);
  });

  it('gives every question in the real bank a prompt', async () => {
    for (const entry of manifest.listening) {
      const real = await loadListening(entry.id);
      const result = markSet(real.groups, {});
      const mistakes = buildMistakes(real, result);
      expect(mistakes).toHaveLength(result.total);
      for (const m of mistakes) {
        expect(m.prompt, `${entry.id} ${m.key}`).not.toMatch(/^Question \d+$/);
        expect(m.prompt).not.toContain('[[');
        expect(m.expected.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('result copy', () => {
  it('celebrates in steps', () => {
    expect(headlineFor(10, 10)).toMatchObject({ title: 'Full marks!', party: true, mood: 'cheer' });
    expect(headlineFor(8, 10).party).toBe(true);
    expect(headlineFor(6, 10)).toMatchObject({ party: false, mood: 'happy' });
    expect(headlineFor(1, 10).mood).toBe('think');
    expect(headlineFor(0, 0).mood).toBe('think');
    expect(headlineFor(1, 10, 'exam').sub).toMatch(/Practice mode/);
    expect(headlineFor(1, 10, 'practice').sub).not.toMatch(/Practice mode/);
    for (const n of [0, 3, 6, 8, 10]) expect(headlineFor(n, 10).sub).not.toMatch(/—|simply|just/);
  });

  it('scales and formats', () => {
    expect(scaledTo40(8, 10)).toBe(32);
    expect(scaledTo40(11, 10)).toBe(40);
    expect(scaledTo40(3, 0)).toBe(0);
    expect(clock(365)).toBe('6:05');
    expect(clock(Number.NaN)).toBe('0:00');
  });
});

describe('full-test runs and links', () => {
  it('parses and formats the run in the URL', () => {
    expect(parseRun(null)).toBeNull();
    expect(parseRun('start')).toEqual([]);
    expect(parseRun('')).toEqual([]);
    expect(parseRun('7-10.8-10')).toEqual([{ correct: 7, total: 10 }, { correct: 8, total: 10 }]);
    expect(parseRun('12-10')).toEqual([]);
    expect(parseRun('nonsense')).toEqual([]);
    expect(formatRun([])).toBe('start');
    expect(formatRun([{ correct: 7, total: 10 }, { correct: 9, total: 10 }])).toBe('7-10.9-10');
  });

  it('adds a run up to a whole-test band', () => {
    const t = runTotals([{ correct: 8, total: 10 }, { correct: 7, total: 10 }, { correct: 8, total: 10 }, { correct: 7, total: 10 }]);
    expect(t.correct).toBe(30);
    expect(t.total).toBe(40);
    expect(t.band).toBeGreaterThanOrEqual(6.5);
    expect(t.band).toBeLessThanOrEqual(7.5);
    expect(runTotals([]).band).toBe(0);
  });

  it('builds set links', () => {
    expect(setHref('ls-t01-p1')).toBe('/listening/ls-t01-p1');
    expect(setHref('ls-t01-p2', { mode: 'exam', run: [{ correct: 7, total: 10 }] })).toBe('/listening/ls-t01-p2?run=7-10&mode=exam');
    expect(setHref('ls-t01-p1', { run: [] })).toBe('/listening/ls-t01-p1?run=start');
    expect(parseMode('exam')).toBe('exam');
    expect(parseMode('loud')).toBeNull();
  });
});
