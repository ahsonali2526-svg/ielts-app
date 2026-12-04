import { describe, expect, it } from 'vitest';
import type { DeckEntry, GrammarEntry, GrammarLesson, ListeningEntry, QuestionGroup, ReadingEntry, VocabItem } from '@/content';
import { CHECK_SIZE, buildCheck, pickDeck, pickLessons, resultMap, scoreCheck, type CheckItem, type CheckScore } from '../levelCheck';
import {
  PLACEMENT_PARTS, RATING_QUESTIONS, TOTAL_MINUTES, emptyOutcome, isEmptyOutcome, measuredSkills, nextPart, numberingOffset, outcomeFromPlacement, overallEstimate,
  pickListeningEntry, pickReadingEntry, pickReadingGroups, scorePart, scoreRating, suggestedBand, toPlacement,
} from '../placement';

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

/* ------------------------------------------------------------------ the four-skill placement test */

describe('placement: content', () => {
  const rEntry = (id: string, module: 'academic' | 'general', difficulty: 1 | 2 | 3, words: number): ReadingEntry =>
    ({ id, file: '', module, test: 1, part: 2, title: id, blurb: '', topic: 'science', difficulty, questions: 13, words, types: [] }) as ReadingEntry;
  const lEntry = (id: string, part: 1 | 2 | 3 | 4, seconds: number, hasMap = false): ListeningEntry =>
    ({ id, file: '', test: 1, part, title: id, blurb: '', topic: 'travel', questions: 10, words: 700, seconds, types: [], accents: [], hasMap }) as ListeningEntry;

  it('picks a short, mid-level reading text of the learner’s test type', () => {
    const list = [rEntry('ac-long', 'academic', 2, 1200), rEntry('ac-easy', 'academic', 1, 500), rEntry('ac-a', 'academic', 2, 800), rEntry('ac-b', 'academic', 2, 820), rEntry('ac-c', 'academic', 2, 850), rEntry('gt-a', 'general', 2, 600)];
    for (const seed of ['a', 'b', 'c', 'd']) expect(['ac-a', 'ac-b', 'ac-c']).toContain(pickReadingEntry(list, 'academic', seed)?.id);
    expect(pickReadingEntry(list, 'general', 's')?.id).toBe('gt-a');
    expect(pickReadingEntry([rEntry('ac-easy', 'academic', 1, 500)], 'general', 's')?.id).toBe('ac-easy');
    expect(pickReadingEntry([], 'academic', 's')).toBeUndefined();
  });

  it('picks a short listening part without a map', () => {
    const list = [lEntry('p4', 4, 200), lEntry('map', 2, 210, true), lEntry('p1-long', 1, 400), lEntry('p1', 1, 290), lEntry('p2', 2, 300), lEntry('p1b', 1, 310)];
    for (const seed of ['a', 'b', 'c']) expect(['p1', 'p2', 'p1b']).toContain(pickListeningEntry(list, seed)?.id);
    expect(pickListeningEntry([lEntry('p4', 4, 200)], 's')?.id).toBe('p4');
  });

  it('keeps one question group of about six and numbers it from 1', () => {
    const group = (id: string, from: number, count: number): QuestionGroup =>
      ({ id, type: 'true-false-not-given', instructions: 'Do the statements agree?', items: Array.from({ length: count }, (_, i) => ({ n: from + i, prompt: `s${i}`, answer: ['TRUE'], explanation: 'x' })) }) as QuestionGroup;
    const groups = [group('g1', 1, 3), group('g2', 4, 6), group('g3', 10, 4)];
    const picked = pickReadingGroups(groups, 'seed');
    expect(picked.map((g) => g.id)).toEqual(['g2']);
    expect(numberingOffset(picked)).toBe(-3);
    expect(pickReadingGroups([group('big', 1, 12), group('small', 13, 2)], 's').map((g) => g.id)).toEqual(['big']);
    expect(pickReadingGroups([], 's')).toEqual([]);
  });

  it('marks a part and converts it with the right table', () => {
    const groups = [
      { id: 'g', type: 'true-false-not-given', instructions: 'Do the statements agree?', items: [1, 2, 3, 4].map((n) => ({ n, prompt: 'p', answer: ['TRUE'], explanation: 'x' })) },
    ] as QuestionGroup[];
    const all = scorePart(groups, { 1: 'TRUE', 2: 'true', 3: 'TRUE', 4: 'TRUE' }, 'reading', 'academic');
    expect(all).toMatchObject({ correct: 4, total: 4 });
    expect(all?.band).toBeGreaterThanOrEqual(8.5);
    const half = scorePart(groups, { 1: 'TRUE', 2: 'FALSE' }, 'listening', 'academic');
    expect(half).toMatchObject({ correct: 1, total: 4 });
    expect(half?.band).toBeLessThan(5);
    expect(scorePart([], {}, 'reading', 'general')).toBeNull();
  });
});

describe('placement: self-ratings', () => {
  it('needs every statement chosen, then averages to the nearest half band', () => {
    expect(scoreRating('writing', { ideas: 6, organisation: 7 })).toBeNull();
    expect(scoreRating('writing', { ideas: 6, organisation: 7, language: 6 })).toBe(6.5); // 6.33 -> 6.5
    expect(scoreRating('speaking', { fluency: 5, vocabulary: 5, accuracy: 6 })).toBe(5.5);
    expect(scoreRating('speaking', { fluency: 8, vocabulary: 8, accuracy: 8 })).toBe(8);
  });

  it('offers descriptors from band 4 to 8 for each statement', () => {
    for (const skill of ['writing', 'speaking'] as const) {
      expect(RATING_QUESTIONS[skill].length).toBeGreaterThanOrEqual(2);
      for (const q of RATING_QUESTIONS[skill]) expect(q.options.map((o) => o.band)).toEqual([4, 5, 6, 7, 8]);
    }
  });
});

describe('placement: outcome', () => {
  const language: CheckScore = { correct: 7, total: 10, band: 6.5, range: [6, 7] };

  it('walks through the five parts in order', () => {
    expect(PLACEMENT_PARTS).toEqual(['language', 'reading', 'listening', 'writing', 'speaking']);
    expect(nextPart('language')).toBe('reading');
    expect(nextPart('speaking')).toBeNull();
    expect(TOTAL_MINUTES).toBeGreaterThanOrEqual(12);
    expect(TOTAL_MINUTES).toBeLessThanOrEqual(16);
  });

  it('gives an overall estimate only when all four skills are measured', () => {
    const outcome = { ...emptyOutcome(), bands: { listening: 6.5, reading: 7, writing: 6, speaking: 6 } };
    expect(overallEstimate(outcome.bands)).toBe(6.5);
    expect(suggestedBand(outcome)).toBe(6.5);
    const partial = { ...emptyOutcome(), bands: { listening: 6.5, reading: 7, writing: null, speaking: null }, language };
    expect(overallEstimate(partial.bands)).toBeNull();
    expect(measuredSkills(partial)).toEqual(['listening', 'reading']);
    expect(suggestedBand(partial)).toBe(6.5); // mean of 6.5, 7 and 6.5
  });

  it('knows when nothing was measured', () => {
    expect(isEmptyOutcome(emptyOutcome())).toBe(true);
    expect(suggestedBand(emptyOutcome())).toBeNull();
    expect(isEmptyOutcome({ ...emptyOutcome(), language })).toBe(false);
    expect(suggestedBand({ ...emptyOutcome(), language })).toBe(6.5);
  });

  it('turns into the profile record and back', () => {
    const outcome = { ...emptyOutcome(), bands: { listening: 6, reading: null, writing: 5.5, speaking: null }, language };
    const saved = toPlacement(outcome, '2026-12-04');
    expect(saved).toEqual({ date: '2026-12-04', bands: { listening: 6, reading: null, writing: 5.5, speaking: null }, languageBand: 6.5 });
    const back = outcomeFromPlacement(saved);
    expect(back.bands).toEqual(saved.bands);
    expect(back.language?.band).toBe(6.5);
    expect(outcomeFromPlacement({ ...saved, languageBand: null }).language).toBeNull();
  });
});
