import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/content';
import presentLesson from '@/content/data/grammar/present-simple-and-continuous.json';
import articlesLesson from '@/content/data/grammar/articles.json';
import futureLesson from '@/content/data/grammar/future-forms.json';
import comparativesLesson from '@/content/data/grammar/comparatives-and-superlatives.json';
import { answerText, expansions, fillGap, gapCandidates, gapContext, isComplete, markExercise, markGap, promptText, responseText, wrongPairs } from './mark';

type Gap = Extract<Exercise, { kind: 'gap' }>;
type Lesson = { exercises: Exercise[] };

function exercise<K extends Exercise['kind']>(lesson: unknown, id: string, kind: K): Extract<Exercise, { kind: K }> {
  const ex = (lesson as Lesson).exercises.find((e) => e.id === id);
  if (!ex || ex.kind !== kind) throw new Error(`fixture ${id} is not a ${kind}`);
  return ex as Extract<Exercise, { kind: K }>;
}

const gap = (prompt: string, answers: string[]): Gap => ({ kind: 'gap', id: 'g', prompt, answers, explanation: 'x' });

describe('expansions (contractions)', () => {
  it('expands each contraction to its full form and keeps the written form', () => {
    expect(expansions("I'm doing").map((w) => w.join(' '))).toEqual(["i'm doing", 'i am doing']);
    expect(expansions("'re").map((w) => w.join(' '))).toEqual(["'re", 'are']);
    expect(expansions("doesn't eat").map((w) => w.join(' '))).toContain('does not eat');
    expect(expansions("won't").map((w) => w.join(' '))).toContain('will not');
    expect(expansions("can't").map((w) => w.join(' '))).toEqual(expect.arrayContaining(['can not', 'cannot']));
  });

  it("reads 's as is or has, and 'd as would or had", () => {
    const s = expansions("she's").map((w) => w.join(' '));
    expect(s).toEqual(expect.arrayContaining(['she is', 'she has']));
    const d = expansions("I'd").map((w) => w.join(' '));
    expect(d).toEqual(expect.arrayContaining(['i would', 'i had']));
  });

  it('straightens curly apostrophes and drops punctuation', () => {
    expect(expansions('I’ve finished.').map((w) => w.join(' '))).toContain('i have finished');
  });
});

describe('gap marking', () => {
  const doing = exercise(presentLesson, 'ex-09', 'gap'); // "At the moment, I ____ a course ..." keyed "am doing" / "'m doing"
  const having = exercise(presentLesson, 'ex-14', 'gap'); // "... because she ____ a shower." keyed "is having" / "'s having"
  const eat = exercise(presentLesson, 'ex-05', 'gap'); // "My sister ____ meat." keyed "does not eat" / "doesn't eat"

  it('accepts every keyed answer, ignoring case and punctuation', () => {
    for (const ex of [doing, having, eat]) for (const a of ex.answers) expect(markExercise(ex, a)).toBe(true);
    expect(markExercise(doing, '  AM DOING. ')).toBe(true);
  });

  it('accepts the contracted and full forms of each other', () => {
    expect(markGap('I ____ a course.', ['am doing'], "'m doing")).toBe(true);
    expect(markGap('I ____ a course.', ["'m doing"], 'am doing')).toBe(true);
    expect(markGap('She ____ meat.', ['does not eat'], "doesn't eat")).toBe(true);
    expect(markGap('She ____ meat.', ["doesn't eat"], 'does not eat')).toBe(true);
    expect(markGap('They ____ here.', ["'re living"], 'are living')).toBe(true);
    expect(markGap('We ____ it.', ["'ve finished"], 'have finished')).toBe(true);
    expect(markGap('It ____ rain.', ["'ll"], 'will')).toBe(true);
    expect(markGap('I ____ go.', ["'d rather"], 'would rather')).toBe(true);
    expect(markGap('I ____ gone.', ["'d"], 'had')).toBe(true);
    expect(markGap('He ____ arrived.', ["'s"], 'has')).toBe(true);
    expect(markGap('It ____ work.', ["won't"], 'will not')).toBe(true);
  });

  it('accepts a response that retypes the word before the gap', () => {
    expect(markExercise(doing, "I'm doing")).toBe(true);
    expect(markExercise(doing, 'I am doing')).toBe(true);
    expect(markExercise(doing, 'i’m doing')).toBe(true);
    expect(markExercise(having, "she's having")).toBe(true);
    expect(markExercise(having, 'She is having')).toBe(true);
    expect(markExercise(eat, "My sister doesn't eat")).toBe(true);
    expect(markExercise(eat, 'sister does not eat')).toBe(true);
  });

  it('accepts retyped words after the gap too', () => {
    const fall = exercise(futureLesson, 'ex-03', 'gap'); // "... It ____ fall." keyed "is going to" / "'s going to"
    expect(markExercise(fall, "It's going to fall")).toBe(true);
    expect(markExercise(fall, 'is going to fall.')).toBe(true);
    expect(markGap('____ is important to sleep.', ['It'], "It's")).toBe(true);
  });

  it('still rejects wrong answers, including wrong contractions', () => {
    expect(markExercise(doing, 'do')).toBe(false);
    expect(markExercise(doing, "I'm do")).toBe(false);
    expect(markExercise(having, 'has')).toBe(false);
    expect(markExercise(having, "she'd having")).toBe(false);
    expect(markExercise(eat, "don't eat")).toBe(false);
    expect(markExercise(eat, 'eats')).toBe(false);
    expect(markExercise(doing, 'I')).toBe(false);
    expect(markExercise(doing, '')).toBe(false);
    expect(markExercise(doing, '   ')).toBe(false);
  });

  it('is strict about articles (unlike reading answers)', () => {
    const degree = exercise(articlesLesson, 'ex-02', 'gap');
    expect(degree.answers).toEqual(['a']);
    expect(markExercise(degree, 'a')).toBe(true);
    expect(markExercise(degree, 'A')).toBe(true);
    expect(markExercise(degree, 'an')).toBe(false);
    expect(markExercise(degree, 'the')).toBe(false);
    expect(markExercise(degree, 'has a')).toBe(true);

    const bigger = comparativesLesson.exercises.find((e) => e.kind === 'gap' && (e as Gap).answers.includes('a bit bigger')) as Gap;
    expect(markExercise(bigger, 'a bit bigger')).toBe(true);
    expect(markExercise(bigger, 'the bit bigger')).toBe(false);
    expect(markExercise(bigger, 'bit bigger')).toBe(false);
    expect(markGap('Most scientists agree that ____ is a threat.', ['global warming'], 'the global warming')).toBe(false);
  });

  it('finds the words around the gap and builds candidates from them', () => {
    expect(gapContext('At the moment, I ____ a course in design.')).toEqual({ before: ['at', 'the', 'moment', 'i'], after: ['a', 'course', 'in'] });
    expect(gapContext('No gap here')).toEqual({ before: [], after: [] });
    expect(gapCandidates('I ____ it.', "I've finished it")).toContain('have finished');
    // Never strips the whole response.
    expect(gapCandidates('I ____ it.', 'I')).not.toContain('');
  });
});

describe('markExercise for every kind', () => {
  const mcq: Exercise = { kind: 'mcq', id: 'm', prompt: 'My father ____ in a bank.', options: ['work', 'works', 'is work'], answer: 1, explanation: 'x' };
  const order = exercise(presentLesson, 'ex-06', 'order');
  const spot = exercise(presentLesson, 'ex-07', 'spot');
  const noError = exercise(presentLesson, 'ex-10', 'spot');
  const match = exercise(presentLesson, 'ex-04', 'match');

  it('mcq compares the option index', () => {
    expect(markExercise(mcq, 1)).toBe(true);
    expect(markExercise(mcq, 0)).toBe(false);
    expect(markExercise(mcq, 'works')).toBe(false);
    expect(markExercise(mcq, null)).toBe(false);
  });

  it('order compares the built sentence', () => {
    expect(markExercise(order, order.tokens)).toBe(true);
    expect(markExercise(order, [...order.tokens].reverse())).toBe(false);
    expect(markExercise(order, order.tokens.slice(1))).toBe(false);
    // Repeated words are interchangeable: only the reading matters.
    const repeated: Exercise = { kind: 'order', id: 'o', tokens: ['the', 'cat', 'saw', 'the', 'dog.'], explanation: 'x' };
    expect(markExercise(repeated, ['the', 'cat', 'saw', 'the', 'dog.'])).toBe(true);
  });

  it('spot compares the index, -1 meaning no error', () => {
    expect(markExercise(spot, 1)).toBe(true);
    expect(markExercise(spot, 0)).toBe(false);
    expect(markExercise(spot, -1)).toBe(false);
    expect(markExercise(noError, -1)).toBe(true);
    expect(markExercise(noError, 2)).toBe(false);
  });

  it('match needs every pair right', () => {
    const right = match.pairs.map((_, i) => i);
    expect(markExercise(match, right)).toBe(true);
    const swapped = [1, 0, ...right.slice(2)];
    expect(markExercise(match, swapped)).toBe(false);
    expect(wrongPairs(match, swapped)).toEqual([0, 1]);
    expect(markExercise(match, right.slice(1))).toBe(false);
    expect(markExercise(match, right.map((r, i) => (i === 0 ? -1 : r)))).toBe(false);
  });

  it('match accepts either partner when two right items read the same', () => {
    const twins: Exercise = { kind: 'match', id: 't', prompt: 'p', pairs: [['I go', 'habit'], ['I run', 'habit'], ['I am going', 'now']] };
    expect(markExercise(twins, [1, 0, 2])).toBe(true);
    expect(markExercise(twins, [2, 0, 1])).toBe(false);
  });

  it('isComplete knows when Check can be pressed', () => {
    expect(isComplete(mcq, 2)).toBe(true);
    expect(isComplete(mcq, 5)).toBe(false);
    expect(isComplete(order, order.tokens.slice(1))).toBe(false);
    expect(isComplete(order, order.tokens)).toBe(true);
    expect(isComplete(spot, -1)).toBe(true);
    expect(isComplete(match, [0, -1, 2, 3, 4])).toBe(false);
    expect(isComplete(match, [0, 1, 2, 3, 4])).toBe(true);
    expect(isComplete(gap('I ____.', ['go']), ' ')).toBe(false);
  });
});

describe('display text', () => {
  it('describes prompts, answers and responses', () => {
    const spot = exercise(presentLesson, 'ex-07', 'spot');
    expect(answerText(spot)).toBe('arrives always → always arrives');
    expect(responseText(spot, -1)).toBe('No error');
    expect(promptText(spot)).toBe("My manager arrives always at the office before eight o'clock.");
    const order = exercise(presentLesson, 'ex-06', 'order');
    expect(answerText(order)).toBe('How often do you use public transport?');
    expect(fillGap('I ____ a course.', 'am doing')).toBe('I am doing a course.');
    const mcq: Exercise = { kind: 'mcq', id: 'm', prompt: 'p', options: ['a', 'b'], answer: 1, explanation: 'x' };
    expect(answerText(mcq)).toBe('b');
    expect(responseText(mcq, 0)).toBe('a');
    expect(responseText(mcq, null)).toBe('');
  });
});
