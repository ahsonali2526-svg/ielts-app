import { describe, expect, it } from 'vitest';
import type { QuestionGroup, QuestionItem } from '@/content';
import type { AnswerRecord, PracticeExercise } from '@/engine/exercises';
import type { MistakeEntry } from '@/store';
import {
  buildDrill, DRILL_MAX_OWN, DRILL_TARGET, drillOutcome, drillPath, drillTargets, exerciseId, freshMistake, gapPrompt, openOfType, parseDrillParams,
  practiseMore, questionExercise, questionNumber, skipNote, storedExercise, type DrillSources, type FreshExercise,
} from './logic';

const NOW = new Date(2026, 11, 4, 12, 0).getTime();

function mistake(over: Partial<MistakeEntry> & Pick<MistakeEntry, 'key' | 'kind'>): MistakeEntry {
  return { refId: 'set-1', title: 'Tea trade', tag: 'sentence-completion', prompt: 'Tea came to Europe in the ____ century.', given: 'sixteen', expected: 'seventeenth', explanation: 'Paragraph B.', at: NOW, resolved: false, ...over };
}

function group(over: Partial<QuestionGroup> & Pick<QuestionGroup, 'type'>, items: Partial<QuestionItem>[]): QuestionGroup {
  return {
    id: 'g1',
    instructions: 'Answer the questions below.',
    items: items.map((it, i) => ({ n: i + 1, answer: ['x'], explanation: 'Because the text says so.', ...it })),
    ...over,
  } as QuestionGroup;
}
const firstItem = (g: QuestionGroup) => g.items[0] as QuestionItem;

describe('which mistakes a drill uses', () => {
  const log = [
    mistake({ key: 'reading/a/1', kind: 'reading', at: NOW - 3000 }),
    mistake({ key: 'reading/a/2', kind: 'reading', at: NOW - 1000 }),
    mistake({ key: 'reading/a/3', kind: 'reading', at: NOW - 2000, resolved: true }),
    mistake({ key: 'reading/a/4', kind: 'reading', tag: 'true-false-not-given' }),
    mistake({ key: 'listening/b#1', kind: 'listening' }),
    mistake({ key: 'vocabulary/x#1', kind: 'vocabulary', tag: undefined }),
  ];

  it('keeps open mistakes of one skill and type, newest first', () => {
    expect(openOfType(log, 'reading', 'sentence-completion').map((m) => m.key)).toEqual(['reading/a/2', 'reading/a/1']);
    expect(openOfType(log, 'listening', 'sentence-completion')).toHaveLength(1);
    expect(openOfType(log, 'reading', 'map-labelling')).toEqual([]);
  });

  it('lists drill targets by open count, skipping untagged mistakes', () => {
    const targets = drillTargets(log);
    expect(targets.map((t) => `${t.kind}:${t.tag}:${t.open}`)).toEqual(['reading:sentence-completion:2', 'listening:sentence-completion:1', 'reading:true-false-not-given:1']);
    expect(targets[0]?.path).toBe('/progress/drill/reading/sentence-completion');
    expect(drillTargets(log, 1)).toHaveLength(1);
  });

  it('builds and reads drill routes', () => {
    expect(drillPath('grammar', 'modals-conditionals')).toBe('/progress/drill/grammar/modals-conditionals');
    expect(drillPath('game', 'a b/c')).toBe('/progress/drill/game/a%20b%2Fc');
    expect(parseDrillParams('reading', 'true-false-not-given')).toEqual({ kind: 'reading', tag: 'true-false-not-given' });
    expect(parseDrillParams('game', 'a%20b%2Fc')).toEqual({ kind: 'game', tag: 'a b/c' });
    expect(parseDrillParams('nope', 'gap')).toBeNull();
    expect(parseDrillParams('grammar', '  ')).toBeNull();
  });

  it('reads question numbers and exercise ids from log keys', () => {
    expect(questionNumber('reading/ac-t01-p1/7')).toBe(7);
    expect(questionNumber('listening/ls-1#12')).toBe(12);
    expect(questionNumber('grammar/articles#ex-01')).toBeNull();
    expect(exerciseId('grammar/articles#ex-01')).toBe('ex-01');
    expect(exerciseId('reading/a/1')).toBeNull();
  });
});

describe('re-asking an original question', () => {
  it('turns multiple choice into a choice with the right option', () => {
    const g = group({ type: 'multiple-choice' }, [{ prompt: 'Why did prices rise?', choices: ['Tax', 'Demand', 'War'], answer: ['B'] }]);
    const r = questionExercise(g, firstItem(g), 'd1');
    expect(r).toMatchObject({ exercise: { kind: 'mcq', id: 'd1', prompt: 'Why did prices rise?', options: ['Tax', 'Demand', 'War'], answer: 1 } });
  });

  it('turns TRUE / FALSE / NOT GIVEN and YES / NO / NOT GIVEN into three-way choices', () => {
    const t = group({ type: 'true-false-not-given' }, [{ prompt: 'Tea is older than coffee.', answer: ['NOT GIVEN'] }]);
    expect(questionExercise(t, firstItem(t), 'd')).toMatchObject({ exercise: { kind: 'mcq', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answer: 2 } });
    const y = group({ type: 'yes-no-not-given' }, [{ prompt: 'The writer agrees.', answer: ['no'] }]);
    expect(questionExercise(y, firstItem(y), 'd')).toMatchObject({ exercise: { options: ['YES', 'NO', 'NOT GIVEN'], answer: 1 } });
  });

  it('uses shared options for matching and word banks', () => {
    const g = group({ type: 'matching-features', options: [{ key: 'A', text: 'Smith' }, { key: 'B', text: 'Jones' }], optionsTitle: 'Researchers' }, [{ prompt: 'Found the first leaf.', answer: ['B'] }]);
    expect(questionExercise(g, firstItem(g), 'd')).toMatchObject({ exercise: { kind: 'mcq', options: ['A. Smith', 'B. Jones'], answer: 1, extras: { instruction: 'Researchers' } } });
  });

  it('turns typed answers into a gap with every accepted answer and the word limit', () => {
    const g = group({ type: 'sentence-completion', wordLimit: 'NO MORE THAN TWO WORDS' }, [{ prompt: 'Tea reached Europe in the ____ century.', answer: ['17th', 'seventeenth'] }]);
    expect(questionExercise(g, firstItem(g), 'd')).toMatchObject({ exercise: { kind: 'gap', answers: ['17th', 'seventeenth'], hint: 'NO MORE THAN TWO WORDS', prompt: 'Tea reached Europe in the ____ century.' } });
  });

  it('builds a gap prompt from the group body, blanking only this gap', () => {
    const g = group({ type: 'note-completion', body: { kind: 'text', text: '# Visit\n- Bring an [[1]] and a [[2]]\n- Meet at [[3]]' } }, [{ answer: ['umbrella'] }, { answer: ['towel'] }]);
    expect(gapPrompt(g, 2)).toBe('Bring an … and a ____');
    const second = g.items[1] as QuestionItem;
    expect(questionExercise(g, second, 'd')).toMatchObject({ exercise: { kind: 'gap', prompt: 'Bring an … and a ____', answers: ['towel'] } });
    const table = group({ type: 'table-completion', body: { kind: 'table', headers: ['Day', 'Event'], rows: [['Monday', 'Talk on [[1]]']] } }, [{ answer: ['bees'] }]);
    expect(gapPrompt(table, 1)).toBe('Monday · Event: Talk on ____');
  });

  it('skips types that need the passage, the map or several answers', () => {
    const headings = group({ type: 'matching-headings', options: [{ key: 'i', text: 'A' }, { key: 'ii', text: 'B' }] }, [{ prompt: 'Paragraph A', answer: ['ii'] }]);
    expect(questionExercise(headings, firstItem(headings), 'd')).toEqual({ skip: 'needs-text' });
    const map = group({ type: 'map-labelling' }, [{ prompt: 'Café', answer: ['C'] }]);
    expect(questionExercise(map, firstItem(map), 'd')).toEqual({ skip: 'needs-map' });
    const multi = group({ type: 'multiple-select', options: [{ key: 'A', text: 'x' }, { key: 'B', text: 'y' }] }, [{ answer: ['A'] }]);
    expect(questionExercise(multi, firstItem(multi), 'd')).toEqual({ skip: 'several-answers' });
  });
});

describe('re-asking from the stored text', () => {
  it('re-asks TRUE / FALSE / NOT GIVEN as a three-way choice', () => {
    const r = storedExercise(mistake({ key: 'k', kind: 'reading', tag: 'true-false-not-given', prompt: 'Tea is bitter.', expected: 'FALSE' }), 'd');
    expect(r).toMatchObject({ exercise: { kind: 'mcq', options: ['TRUE', 'FALSE', 'NOT GIVEN'], answer: 1 } });
  });

  it('re-asks short typed answers as a gap', () => {
    expect(storedExercise(mistake({ key: 'k', kind: 'reading' }), 'd')).toMatchObject({ exercise: { kind: 'gap', answers: ['seventeenth'] } });
    const spelling = mistake({ key: 'vocabulary/spelling#w', kind: 'vocabulary', tag: 'spelling', prompt: 'Without delay; immediately', expected: 'immediately' });
    expect(storedExercise(spelling, 'd')).toMatchObject({ exercise: { kind: 'gap', prompt: 'Without delay; immediately', answers: ['immediately'] } });
  });

  it('skips answers that were spelled out from options the log does not keep', () => {
    expect(storedExercise(mistake({ key: 'k', kind: 'reading', tag: 'multiple-choice', expected: 'B. Rising costs' }), 'd')).toEqual({ skip: 'needs-options' });
    expect(storedExercise(mistake({ key: 'k', kind: 'listening', tag: 'form-completion', expected: 'C (a walk-in enclosure)' }), 'd')).toEqual({ skip: 'needs-options' });
    expect(storedExercise(mistake({ key: 'k', kind: 'vocabulary', tag: 'meaning', prompt: 'improve', expected: 'to make something better than it was' }), 'd')).toEqual({ skip: 'needs-options' });
    expect(storedExercise(mistake({ key: 'k', kind: 'grammar', tag: 'order', prompt: 'Build it', expected: 'I have lived here' }), 'd')).toEqual({ skip: 'needs-options' });
    expect(storedExercise(mistake({ key: 'k', kind: 'reading', tag: 'matching-information', expected: 'C' }), 'd')).toEqual({ skip: 'needs-text' });
    expect(storedExercise(mistake({ key: 'k', kind: 'reading', expected: 'No answer' }), 'd')).toEqual({ skip: 'no-answer' });
  });
});

describe('building a drill', () => {
  const gap = (id: string): PracticeExercise => ({ kind: 'gap', id, prompt: 'She ____ here.', answers: ['works'], explanation: 'Present simple.' });

  it('re-asks own mistakes first, newest first, capped, and counts the rest for later', () => {
    const log = Array.from({ length: DRILL_MAX_OWN + 3 }, (_, i) => mistake({ key: `reading/a/${i + 1}`, kind: 'reading', at: NOW - i * 1000 }));
    const plan = buildDrill(log, 'reading', 'sentence-completion');
    expect(plan.own).toBe(DRILL_MAX_OWN);
    expect(plan.later).toBe(3);
    expect(plan.open).toBe(DRILL_MAX_OWN + 3);
    expect(plan.items[0]?.key).toBe('reading/a/1');
    expect(plan.items.every((i) => i.origin === 'mistake')).toBe(true);
    expect(new Set(plan.items.map((i) => i.exercise.id)).size).toBe(plan.items.length);
    expect(plan.more).toEqual({ to: '/reading?type=sentence-completion', label: 'More sentence completion in Reading' });
  });

  it('prefers the original question over the stored text', () => {
    const g = group({ type: 'multiple-choice' }, [{ prompt: 'Why?', choices: ['A one', 'B one', 'C one'], answer: ['C'] }]);
    const log = [mistake({ key: 'reading/set-1/1', kind: 'reading', tag: 'multiple-choice', expected: 'C. C one' })];
    expect(buildDrill(log, 'reading', 'multiple-choice').items).toHaveLength(0);
    const sources: DrillSources = { questions: new Map([['reading/set-1/1', { group: g, item: firstItem(g) }]]) };
    const plan = buildDrill(log, 'reading', 'multiple-choice', sources);
    expect(plan.items[0]?.exercise).toMatchObject({ kind: 'mcq', answer: 2 });
    expect(plan.skippedTotal).toBe(0);
  });

  it('counts skipped mistakes by reason and explains them', () => {
    const log = [
      mistake({ key: 'reading/a/1', kind: 'reading', tag: 'multiple-choice', expected: 'B. Tax' }),
      mistake({ key: 'reading/a/2', kind: 'reading', tag: 'multiple-choice', expected: 'A. War' }),
    ];
    const plan = buildDrill(log, 'reading', 'multiple-choice');
    expect(plan.items).toHaveLength(0);
    expect(plan.skipped).toEqual([{ reason: 'needs-options', count: 2 }]);
    expect(skipNote(plan)).toBe('Skipped 2 whose answer options were not saved. Retry them in the full set with Practise again in the log.');
    expect(skipNote({ skipped: [{ reason: 'needs-text', count: 1 }, { reason: 'needs-map', count: 2 }], skippedTotal: 3 })).toBe(
      'Skipped 1 that needs the passage or recording and 2 that need the map. Retry them in the full set with Practise again in the log.',
    );
    expect(skipNote({ skipped: [], skippedTotal: 0 })).toBeNull();
  });

  it('tops grammar drills up with fresh items it has no open mistake on', () => {
    const log = [
      mistake({ key: 'grammar/tenses#ex-01', kind: 'grammar', refId: 'tenses', title: 'Tenses', tag: 'gap' }),
      mistake({ key: 'grammar/tenses#ex-09', kind: 'grammar', refId: 'tenses', title: 'Tenses', tag: 'mcq' }),
    ];
    const original = gap('ex-01');
    const fresh: FreshExercise[] = Array.from({ length: 12 }, (_, i) => ({ exercise: gap(`ex-${String(i + 1).padStart(2, '0')}`), key: `grammar/tenses#ex-${String(i + 1).padStart(2, '0')}`, refId: 'tenses', title: 'Tenses' }));
    const plan = buildDrill(log, 'grammar', 'gap', { exercises: new Map([['grammar/tenses#ex-01', original]]), fresh }, 'seed');
    expect(plan.own).toBe(1);
    expect(plan.fresh).toBe(DRILL_TARGET - 1);
    expect(plan.items).toHaveLength(DRILL_TARGET);
    expect(plan.items[0]).toMatchObject({ origin: 'mistake', key: 'grammar/tenses#ex-01' });
    const freshKeys = plan.items.filter((i) => i.origin === 'fresh').map((i) => i.key);
    expect(freshKeys).not.toContain('grammar/tenses#ex-01');
    expect(freshKeys).not.toContain('grammar/tenses#ex-09');
    expect(new Set(plan.items.map((i) => i.exercise.id)).size).toBe(DRILL_TARGET);
    // Same seed, same top-up.
    expect(buildDrill(log, 'grammar', 'gap', { exercises: new Map([['grammar/tenses#ex-01', original]]), fresh }, 'seed').items.map((i) => i.key)).toEqual(plan.items.map((i) => i.key));
    expect(plan.more?.to).toBe('/grammar/tenses');
  });

  it('points to the source when the type has no hub filter', () => {
    expect(practiseMore('vocabulary', 'spelling', mistake({ key: 'k', kind: 'vocabulary', refId: 'spelling', title: 'Spelling bee' }))).toEqual({ to: '/vocabulary/spelling', label: 'Practise Spelling bee' });
    expect(practiseMore('vocabulary', 'spelling', undefined)).toBeNull();
  });
});

describe('the drill result', () => {
  const log = [mistake({ key: 'reading/a/1', kind: 'reading', at: NOW }), mistake({ key: 'reading/a/2', kind: 'reading', at: NOW - 1 })];
  const fresh: FreshExercise[] = [{ exercise: { kind: 'gap', id: 'x', prompt: 'A ____ day.', answers: ['sunny'], explanation: 'Weather.' }, key: 'reading/b/5', refId: 'b', title: 'Weather' }];
  const plan = buildDrill(log, 'reading', 'sentence-completion', { fresh });
  const answer = (index: number, correct: boolean, round: 'main' | 'review' = 'main'): AnswerRecord => {
    const item = plan.items[index];
    if (!item) throw new Error('no item');
    return { exercise: item.exercise, round, correct, skipped: false, given: correct ? 'right' : 'wrong', expected: 'sunny' };
  };

  it('clears mistakes answered right first time and keeps the rest open', () => {
    expect(plan.items.map((i) => i.origin)).toEqual(['mistake', 'mistake', 'fresh']);
    const outcome = drillOutcome(plan, { answers: [answer(0, true), answer(1, false), answer(2, false), answer(1, true, 'review'), answer(2, true, 'review')] });
    expect(outcome).toMatchObject({ correct: 1, total: 3 });
    expect(outcome.cleared.map((i) => i.key)).toEqual(['reading/a/1']);
    expect(outcome.stillOpen.map((i) => i.key)).toEqual(['reading/a/2']);
    expect(outcome.freshWrong).toHaveLength(1);
  });

  it('files a wrong fresh answer under its own set', () => {
    const outcome = drillOutcome(plan, { answers: [answer(2, false)] });
    const entry = outcome.freshWrong[0];
    if (!entry) throw new Error('no fresh slip');
    expect(freshMistake(entry)).toEqual({ key: 'reading/b/5', kind: 'reading', refId: 'b', title: 'Weather', tag: 'sentence-completion', prompt: 'A ____ day.', given: 'wrong', expected: 'sunny', explanation: 'Weather.' });
  });
});
