/** Generators for the confusable-word, spelling, paraphrase and common-mistake packs. Pure and seeded. */
import type { ConfusedPair, MistakeItem, ParaphraseItem, SpellingItem } from '@/content';
import { rngFrom, shuffle } from '@/lib/random';
import { blankTerm } from '../inflect';
import type { PracticeExercise } from '../types';
import { capitalise, DEFAULT_COUNT, key, sentence, take, withAnswer, type GeneratorOptions } from './shared';

/** Confusable pairs ("affect" / "effect"): each gap sentence becomes a two-option choice. One sentence per pair first. */
export function fromConfused(pairs: readonly ConfusedPair[], options: GeneratorOptions = {}): PracticeExercise[] {
  const rng = rngFrom(options.seed);
  const count = Math.max(0, Math.floor(options.count ?? DEFAULT_COUNT));
  // Round-robin over the pairs so a short quiz covers as many pairs as possible.
  const queues = shuffle(pairs, rng).map((pair) => shuffle(pair.quiz.map((q, i) => ({ pair, q, i })), rng));
  const picked: { pair: ConfusedPair; q: ConfusedPair['quiz'][number]; i: number }[] = [];
  for (let round = 0; picked.length < count && queues.some((q) => q.length > round); round += 1) {
    for (const q of queues) {
      const next = q[round];
      if (next && picked.length < count) picked.push(next);
    }
  }
  return picked.map(({ pair, q, i }) => {
    const right = q.answer === 'a' ? pair.a : pair.b;
    const wrong = q.answer === 'a' ? pair.b : pair.a;
    const { options: opts, answer } = withAnswer(right.word, [wrong.word], rng);
    return {
      kind: 'mcq',
      id: `confused-${pair.id}-${i + 1}`,
      prompt: q.sentence,
      options: opts,
      answer,
      explanation: `${capitalise(right.word)}: ${sentence(right.meaning)} ${pair.tip}`,
      extras: { instruction: 'Choose the right word', tag: 'confused', ref: pair.id },
    };
  });
}

/** Spelling: pick the correct spelling from the word and its typical misspellings, in its example sentence. */
export function fromSpelling(items: readonly SpellingItem[], options: GeneratorOptions = {}): PracticeExercise[] {
  const rng = rngFrom(options.seed);
  return take(items, options, rng).map((item) => {
    const blank = blankTerm(item.word, 'noun', item.example);
    // Only blank the exact word: the options are its spellings, not its plural or past forms.
    const exact = blank && key(blank.answer) === key(item.word) ? blank : null;
    const upper = exact !== null && /^\p{Lu}/u.test(exact.answer);
    const shape = (w: string) => (upper ? capitalise(w) : w);
    const { options: opts, answer } = withAnswer(shape(item.word), item.misspellings.slice(0, 3).map(shape), rng);
    return {
      kind: 'mcq',
      id: `spelling-${item.id}`,
      prompt: exact ? exact.prompt : capitalise(sentence(item.definition)),
      options: opts,
      answer,
      explanation: [`${capitalise(item.word)}: ${sentence(item.definition)}`, item.tip].filter(Boolean).join(' '),
      extras: { instruction: 'Choose the correct spelling', say: item.word, tag: 'spelling', ref: item.id },
    };
  });
}

/** Paraphrase: which rewrite keeps the meaning of the original sentence? */
export function fromParaphrase(items: readonly ParaphraseItem[], options: GeneratorOptions = {}): PracticeExercise[] {
  const rng = rngFrom(options.seed);
  return take(items, options, rng).map((item) => {
    const { options: opts, answer } = withAnswer(item.paraphrase, item.distractors, rng);
    return {
      kind: 'mcq',
      id: `paraphrase-${item.id}`,
      prompt: item.original,
      options: opts,
      answer,
      explanation: `${sentence(item.explanation)} Technique: ${item.technique}.`,
      extras: { instruction: 'Which sentence keeps the meaning?', tag: 'paraphrase', ref: item.id },
    };
  });
}

const CATEGORY_LABELS: Record<MistakeItem['category'], string> = {
  tenses: 'Tenses',
  'sentence-structure': 'Sentence structure',
  clauses: 'Clauses',
  'modals-conditionals': 'Modals and conditionals',
  'passive-reporting': 'Passive and reporting',
  'nouns-articles': 'Nouns and articles',
  'adjectives-adverbs': 'Adjectives and adverbs',
  prepositions: 'Prepositions',
  cohesion: 'Linking and cohesion',
  punctuation: 'Punctuation',
  'word-formation': 'Word formation',
  accuracy: 'Accuracy',
};

/** Common mistakes: "Which sentence is correct?" with the right and the wrong version, and the why as explanation. */
export function fromMistakes(items: readonly MistakeItem[], options: GeneratorOptions = {}): PracticeExercise[] {
  const rng = rngFrom(options.seed);
  return take(items, options, rng).map((item) => {
    const { options: opts, answer } = withAnswer(item.right, [item.wrong], rng);
    return {
      kind: 'mcq',
      id: `mistake-${item.id}`,
      prompt: 'Which sentence is correct?',
      options: opts,
      answer,
      explanation: item.why,
      extras: { instruction: CATEGORY_LABELS[item.category], tag: item.category, ref: item.id },
    };
  });
}
