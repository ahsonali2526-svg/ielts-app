import { describe, expect, it } from 'vitest';
import { QUESTION_TYPES, type QuestionGroup } from '@/content';
import { isCovered, mergeSpans, pieces, subtractSpan } from '../highlight';
import { groupRange, hasWordBank, isTypedGroup, mapLetters, normalizeChoice, pickOptions, rangeLabel } from '../kinds';
import { markSet } from '../mark';
import { QUESTION_TYPE_META, summarizeByType } from '../meta';
import { findQuote, locateQuote } from '../quote';
import { bodyLines, gapNumbers, gapWidth, splitGaps, splitSentence } from '../text';
import { groupOfType, LISTENING, READING, readingSet } from './content';

describe('text helpers', () => {
  it('splits [[n]] gaps out of running text', () => {
    expect(splitGaps('Barges carried [[11]] to the [[12]].')).toEqual([
      { kind: 'text', text: 'Barges carried ' },
      { kind: 'gap', n: 11 },
      { kind: 'text', text: ' to the ' },
      { kind: 'gap', n: 12 },
      { kind: 'text', text: '.' },
    ]);
    expect(splitGaps('[[1]]')).toEqual([{ kind: 'gap', n: 1 }]);
    expect(gapNumbers('a [[3]] b [[4]] c')).toEqual([3, 4]);
    expect(gapNumbers('no gaps here')).toEqual([]);
  });

  it('reads sub-headings, bullets and form fields', () => {
    expect(bodyLines('# Course\n- bring an [[9]]\nDay of class: [[2]]\nPlain line', true)).toEqual([
      { kind: 'heading', text: 'Course' },
      { kind: 'bullet', text: 'bring an [[9]]' },
      { kind: 'field', label: 'Day of class', text: '[[2]]' },
      { kind: 'line', text: 'Plain line' },
    ]);
    // Without fields a colon line stays a line; blank lines are dropped.
    expect(bodyLines('Time: 6 pm\n\n', false)).toEqual([{ kind: 'line', text: 'Time: 6 pm' }]);
  });

  it('splits a sentence at its ____ gap', () => {
    expect(splitSentence('Seeds are stored in ____ until spring.')).toEqual({ before: 'Seeds are stored in ', after: ' until spring.' });
    expect(splitSentence('What is stored?')).toEqual({ before: 'What is stored? ', after: '' });
  });

  it('sizes gaps in steps and grows them while typing', () => {
    expect(gapWidth(['tea'])).toBe(8);
    expect(gapWidth(['hand building'])).toBe(16);
    expect(gapWidth(['a', 'much longer accepted answer'])).toBe(29);
    expect(gapWidth(['tea'], 'a much longer answer typed')).toBe(28);
    expect(gapWidth(['tea'], 'x'.repeat(60))).toBe(34);
  });
});

describe('group kinds', () => {
  it('knows typed groups from picked ones', () => {
    expect(isTypedGroup(groupOfType('note-completion').group)).toBe(true);
    expect(isTypedGroup(groupOfType('short-answer').group)).toBe(true);
    const bank = groupOfType('summary-completion', (g) => (g.options?.length ?? 0) > 0).group;
    expect(hasWordBank(bank)).toBe(true);
    expect(isTypedGroup(bank)).toBe(false);
    expect(isTypedGroup(groupOfType('matching-headings').group)).toBe(false);
    expect(isTypedGroup(groupOfType('true-false-not-given').group)).toBe(false);
  });

  it('labels question ranges with the offset', () => {
    const { group } = groupOfType('true-false-not-given');
    const [a, b] = groupRange(group);
    expect(rangeLabel(group)).toBe(`Questions ${a}-${b}`);
    expect(rangeLabel(group, 13)).toBe(`Questions ${a + 13}-${b + 13}`);
    expect(rangeLabel({ ...group, items: group.items.slice(0, 1) })).toMatch(/^Question \d+$/);
    expect(rangeLabel({ ...group, items: [] })).toBe('');
    expect(groupRange({ ...group, items: [] })).toEqual([0, 0]);
  });

  it('finds the lettered positions of a real map', () => {
    const { group } = groupOfType('map-labelling');
    const letters = mapLetters(group).map((o) => o.key);
    expect(letters.length).toBeGreaterThanOrEqual(group.items.length);
    expect([...letters].sort()).toEqual(letters);
    for (const item of group.items) expect(letters).toContain(item.answer[0]);
  });

  it('falls back to paragraph letters for matching information without options', () => {
    const base = groupOfType('matching-information').group;
    const bare: QuestionGroup = { ...base, options: undefined };
    expect(pickOptions(bare, ['A', 'B']).map((o) => o.key)).toEqual(['A', 'B']);
    expect(normalizeChoice('  not   given ')).toBe('NOT GIVEN');
  });
});

describe('quote search', () => {
  it('ignores case, spacing, quote marks and dash styles', () => {
    const text = 'He said, “The  river’s edge — not the hill — was\nfirst.”';
    const hit = findQuote(text, "the river's edge - not the hill - was first");
    expect(hit).not.toBeNull();
    if (hit) expect(text.slice(hit[0], hit[1])).toBe('The  river’s edge — not the hill — was\nfirst');
  });

  it('tries without edge punctuation, then the longest part of an elided quote', () => {
    expect(findQuote('Tea was first drunk as medicine.', 'first drunk as medicine...')).not.toBeNull();
    const text = 'The leaves are withered for a day. Then they are rolled and left to oxidise in warm rooms.';
    const hit = findQuote(text, 'The leaves are withered ... rolled and left to oxidise');
    expect(hit && text.slice(hit[0], hit[1])).toBe('rolled and left to oxidise');
    expect(findQuote(text, 'nothing like this')).toBeNull();
  });

  it('locates which paragraph holds a quote', () => {
    expect(locateQuote(['alpha beta', 'gamma delta epsilon'], 'Delta  Epsilon')).toEqual({ index: 1, start: 6, end: 19 });
  });

  it('finds every evidence quote of the real reading bank in its passage', () => {
    const missing: string[] = [];
    for (const set of READING) {
      const paras = set.texts.flatMap((t) => t.paragraphs.map((p) => p.text));
      for (const g of set.groups) for (const it of g.items) if (it.evidence && !locateQuote(paras, it.evidence)) missing.push(`${set.id} q${it.n}`);
    }
    expect(missing).toEqual([]);
  });

  it('finds every evidence quote of the real listening bank in its script', () => {
    const missing: string[] = [];
    for (const set of LISTENING) {
      const turns = set.script.map((t) => t.text);
      for (const g of set.groups) for (const it of g.items) if (it.evidence && !locateQuote(turns, it.evidence)) missing.push(`${set.id} q${it.n}`);
    }
    expect(missing).toEqual([]);
  });
});

describe('highlight spans', () => {
  it('merges overlapping and touching spans', () => {
    expect(mergeSpans([[5, 8], [0, 3], [3, 4], [7, 12], [20, 20]])).toEqual([[0, 4], [5, 12]]);
  });

  it('knows when a stretch is already highlighted', () => {
    expect(isCovered([[0, 4], [4, 10]], [2, 9])).toBe(true);
    expect(isCovered([[0, 4], [6, 10]], [2, 9])).toBe(false);
  });

  it('removes a stretch from the middle of a highlight', () => {
    expect(subtractSpan([[0, 10]], [3, 6])).toEqual([[0, 3], [6, 10]]);
    expect(subtractSpan([[0, 10]], [0, 10])).toEqual([]);
    expect(subtractSpan([[0, 4], [8, 12]], [2, 10])).toEqual([[0, 2], [10, 12]]);
  });

  it('cuts text into marked, flashed and plain pieces', () => {
    const out = pieces('abcdefghij', [[2, 5]], [4, 7]);
    expect(out.map((p) => [p.text, p.marked, p.flash])).toEqual([
      ['ab', false, false],
      ['cd', true, false],
      ['e', true, true],
      ['fg', false, true],
      ['hij', false, false],
    ]);
    expect(pieces('abc', []).map((p) => p.text)).toEqual(['abc']);
  });
});

describe('question type meta', () => {
  it('describes every question type', () => {
    for (const type of QUESTION_TYPES) {
      const meta = QUESTION_TYPE_META[type];
      expect(meta.label.length, type).toBeGreaterThan(2);
      expect(meta.short.length, type).toBeGreaterThan(1);
      expect(meta.tip.length, type).toBeGreaterThan(30);
      // House style: no em dashes, no "simply" or "just".
      expect(`${meta.label} ${meta.tip}`, type).not.toMatch(/—|\bsimply\b|\bjust\b/i);
    }
  });

  it('summarises a result by type, in type order or weakest first', () => {
    // One set, so item numbers are unique (markSet keys results by item number).
    const set = readingSet('ac-t01-p3', ['multiple-choice', 'yes-no-not-given']);
    const mc = set.groups.find((g) => g.type === 'multiple-choice');
    const ynng = set.groups.find((g) => g.type === 'yes-no-not-given');
    if (!mc || !ynng) throw new Error('fixture');
    const result = markSet([ynng, mc], Object.fromEntries(ynng.items.map((it) => [it.n, it.answer[0] ?? ''])));
    const rows = summarizeByType(result);
    expect(rows.map((r) => r.type)).toEqual(['multiple-choice', 'yes-no-not-given']);
    expect(rows[1]).toMatchObject({ correct: ynng.items.length, total: ynng.items.length, pct: 1, short: 'Y/N/NG' });
    expect(summarizeByType(result, 'weakest')[0]?.type).toBe('multiple-choice');
    expect(summarizeByType({ total: 0, correct: 0, items: {}, byType: {} })).toEqual([]);
  });
});
