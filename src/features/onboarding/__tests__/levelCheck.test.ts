import { describe, expect, it } from 'vitest';
import type { DeckEntry, GrammarEntry, GrammarLesson, VocabItem } from '@/content';
import { CHECK_SIZE, buildCheck, pickDeck, pickLessons, resultMap, scoreCheck, type CheckItem } from '../levelCheck';

const entry = (id: string, level: GrammarEntry['level']): GrammarEntry => ({ id, file: `${id}.json`, title: id, category: 'tenses', level, summary: '', exercises: 12 });

function lesson(id: string, level: GrammarLesson['level']): GrammarLesson {
  const exercises = Array.from({ length: 10 }, (_, i) => ({ kind: 'mcq' as const, id: `ex-${i}`, prompt: `Q ${i} ____`, options: ['a', 'b'], answer: 0, explanation: 'x' }));
  // One slow kind that the check must leave out.
  exercises.push({ kind: 'mcq', id: 'ex-keep', prompt: 'keep ____', options: ['a', 'b'], answer: 0, explanation: 'x' });
  return { kind: 'grammar-lesson', id, title: id, category: 'tenses', level, summary: '', whyItMatters: '', sections: [], mistakes: [], ieltsUse: [], exercises: [...exercises, { kind: 'order', id: 'ex-order', tokens: ['a', 'b', 'c'], explanation: 'x' }] } as unknown as GrammarLesson;
}

function vocab(n: number): VocabItem[] {
  const pos = ['noun', 'verb', 'adjective'] as const;
  return Array.from({ length: n }, (_, i) => ({
    id: `w${i}`,
    term: `word${i}`,
    pos: pos[i % 3] ?? 'noun',
    definition: `meaning number ${i} of a word`,
    example: `This sentence has word${i} in it.`,
    synonyms: [`syn${i}`],
    band: ([5, 6, 7, 8] as const)[i % 4] ?? 6,
  })) as VocabItem[];
}

describe('picking content', () => {
  it('takes one lesson per level, topping up when a level is missing', () => {
    const picked = pickLessons([entry('a', 'foundation'), entry('b', 'intermediate'), entry('c', 'advanced'), entry('d', 'advanced')], 'seed');
    expect(picked.map((e) => e.level)).toEqual(['foundation', 'intermediate', 'advanced']);
    expect(pickLessons([entry('a', 'foundation'), entry('b', 'foundation')], 's')).toHaveLength(2);
    expect(pickLessons([], 's')).toEqual([]);
  });

  it('prefers the deck with the widest spread of bands', () => {
    const deck = (id: string, bands: Record<string, number>, count = 60): DeckEntry => ({ id, file: '', title: id, description: '', category: 'academic', count, bands });
    expect(pickDeck([deck('narrow', { '6': 60 }), deck('wide', { '5': 10, '6': 10, '7': 10, '8': 10 }, 40)])?.id).toBe('wide');
    expect(pickDeck([])).toBeUndefined();
  });
});

describe('buildCheck', () => {
  const lessons = [lesson('f', 'foundation'), lesson('i', 'intermediate'), lesson('a', 'advanced')];

  it('builds ten mixed, unique, quick questions', () => {
    const items = buildCheck(lessons, { id: 'deck', items: vocab(40) }, 'seed-1');
    expect(items).toHaveLength(CHECK_SIZE);
    expect(new Set(items.map((i) => i.exercise.id)).size).toBe(CHECK_SIZE);
    expect(items.filter((i) => i.source === 'grammar')).toHaveLength(6);
    expect(items.filter((i) => i.source === 'vocabulary')).toHaveLength(4);
    expect(items.some((i) => i.exercise.kind === 'order')).toBe(false);
    expect(new Set(items.filter((i) => i.source === 'grammar').map((i) => i.band))).toEqual(new Set([5, 6.5, 7.5]));
    expect(new Set(items.filter((i) => i.source === 'vocabulary').map((i) => i.band))).toEqual(new Set([5, 6, 7, 8]));
  });

  it('is seeded', () => {
    const a = buildCheck(lessons, { id: 'deck', items: vocab(40) }, 'same').map((i) => i.exercise.id);
    const b = buildCheck(lessons, { id: 'deck', items: vocab(40) }, 'same').map((i) => i.exercise.id);
    expect(a).toEqual(b);
  });

  it('fills the whole check with grammar when there is no deck, and copes with nothing at all', () => {
    expect(buildCheck(lessons, null, 's')).toHaveLength(CHECK_SIZE);
    expect(buildCheck([], null, 's')).toEqual([]);
  });
});

describe('scoreCheck', () => {
  const item = (id: string, band: number): CheckItem => ({ exercise: { kind: 'mcq', id, prompt: 'p', options: ['a', 'b'], answer: 0, explanation: 'x' }, band, source: 'grammar' });
  const items = [item('a', 5), item('b', 6), item('c', 7), item('d', 8)];

  it('maps all right to 8.5 and none right to 4.0', () => {
    expect(scoreCheck(items, new Map(items.map((i) => [i.exercise.id, true])))).toMatchObject({ correct: 4, total: 4, band: 8.5, range: [8, 9] });
    expect(scoreCheck(items, new Map())).toMatchObject({ correct: 0, band: 4, range: [4, 4.5] });
  });

  it('weights harder questions more', () => {
    const easy = scoreCheck(items, new Map([['a', true], ['b', true]]));
    const hard = scoreCheck(items, new Map([['c', true], ['d', true]]));
    expect(hard.band).toBeGreaterThan(easy.band);
    expect(easy.band).toBe(5.5);
  });

  it('reads first-pass answers from a runner result', () => {
    const ex = items[0]?.exercise;
    if (!ex) throw new Error('no item');
    const map = resultMap({
      answers: [
        { exercise: ex, round: 'main', correct: true, skipped: false, given: 'a', expected: 'a' },
        { exercise: ex, round: 'review', correct: false, skipped: false, given: 'b', expected: 'a' },
        { exercise: { ...ex, id: 'b' }, round: 'main', correct: true, skipped: true, given: '', expected: 'a' },
      ],
    });
    expect(map.get('a')).toBe(true);
    expect(map.get('b')).toBe(false);
  });
});
