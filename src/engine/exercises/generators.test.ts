import { describe, expect, it } from 'vitest';
import type { ConfusedPair, MistakeItem, ParaphraseItem, SpellingItem, VocabDeck, VocabItem } from '@/content';
import environment from '@/content/data/vocab/topic-environment.json';
import academic from '@/content/data/vocab/academic-01.json';
import technology from '@/content/data/vocab/topic-technology.json';
import { fromConfused, fromMistakes, fromParaphrase, fromSpelling, fromVocab } from './generators';
import { markExercise } from './mark';
import type { PracticeExercise } from './types';

const env = environment as unknown as VocabDeck;
const aca = academic as unknown as VocabDeck;
const tech = technology as unknown as VocabDeck;
const pool: VocabItem[] = [...env.items, ...aca.items, ...tech.items];

/** Every generated exercise must be answerable: its own key marks as right. */
function selfCheck(list: readonly PracticeExercise[]) {
  for (const e of list) {
    switch (e.kind) {
      case 'mcq':
        expect(e.options.length).toBeGreaterThanOrEqual(2);
        expect(new Set(e.options.map((o) => o.toLowerCase())).size).toBe(e.options.length);
        expect(markExercise(e, e.answer)).toBe(true);
        break;
      case 'gap':
        expect(e.prompt.match(/_{2,}/g)).toHaveLength(1);
        expect(markExercise(e, e.answers[0] ?? '')).toBe(true);
        break;
      case 'match':
        expect(markExercise(e, e.pairs.map((_, i) => i))).toBe(true);
        break;
      default:
        break;
    }
  }
}

describe('fromVocab', () => {
  it('is pure and seeded', () => {
    const a = fromVocab(env.items, { count: 10, seed: 7, pool });
    const b = fromVocab(env.items, { count: 10, seed: 7, pool });
    expect(a).toEqual(b);
    expect(fromVocab(env.items, { count: 10, seed: 8, pool })).not.toEqual(a);
    expect(env.items[0]?.term).toBe('global warming'); // input untouched
  });

  it('mixes every question kind with unique ids', () => {
    const quiz = fromVocab(env.items, { count: 10, seed: 'mix', pool, deckId: env.id });
    expect(quiz).toHaveLength(10);
    expect(new Set(quiz.map((e) => e.id)).size).toBe(10);
    const tags = new Set(quiz.map((e) => e.extras?.tag));
    for (const t of ['meaning', 'gap', 'synonym', 'match']) expect(tags.has(t)).toBe(true);
    expect(quiz[0]?.kind).not.toBe('match');
    selfCheck(quiz);
    for (const e of quiz) expect(e.extras?.ref).toMatch(e.kind === 'match' ? /^topic-environment$/ : /^topic-environment\//);
  });

  it('uses each word as a target at most once while fresh words remain', () => {
    const quiz = fromVocab(aca.items, { count: 20, seed: 3 });
    const targets = quiz.filter((e) => e.kind !== 'match').map((e) => e.id.replace(/^[a-z]+-/, ''));
    expect(new Set(targets).size).toBe(targets.length);
  });

  it('draws meaning-to-word distractors with the same part of speech and never a second right answer', () => {
    for (let seed = 0; seed < 15; seed += 1) {
      for (const e of fromVocab(env.items, { count: 12, seed, kinds: ['meaning-to-word'] })) {
        if (e.kind !== 'mcq') continue;
        const target = env.items.find((i) => `meaning-${i.id}` === e.id);
        expect(target).toBeDefined();
        if (!target) continue;
        // Small classes (two idioms in a deck) borrow from other parts of speech; big ones never need to.
        const samePos = env.items.filter((x) => x.pos === target.pos).length >= 8;
        for (const [i, option] of e.options.entries()) {
          if (i === e.answer) continue;
          const item = env.items.find((x) => x.term === option);
          if (samePos) expect(item?.pos).toBe(target.pos);
          expect((target.synonyms ?? []).map((s) => s.toLowerCase())).not.toContain(option.toLowerCase());
        }
      }
    }
  });

  it('builds gaps only where the word or a form of it is in the example', () => {
    const gaps = fromVocab(env.items, { count: 30, seed: 1, kinds: ['gap'] });
    expect(gaps.length).toBeGreaterThan(20);
    for (const e of gaps) {
      if (e.kind !== 'gap') throw new Error('expected a gap');
      const item = env.items.find((i) => `gap-${i.id}` === e.id);
      expect(item).toBeDefined();
      expect(item?.example.replace(/_{2,}/, '')).not.toBe(e.prompt);
      expect(e.prompt.replace('____', e.answers[0] ?? '')).toBe(item?.example);
      expect(e.hint).toBeTruthy();
    }
  });

  it('builds synonym questions from listed synonyms', () => {
    const syn = fromVocab(env.items, { count: 8, seed: 2, kinds: ['synonym'] });
    expect(syn.length).toBe(8);
    for (const e of syn) {
      if (e.kind !== 'mcq') throw new Error('expected mcq');
      const item = env.items.find((i) => `synonym-${i.id}` === e.id);
      expect(item?.synonyms).toContain(e.options[e.answer]);
    }
  });

  it('builds match sets of four words with short meanings', () => {
    const sets = fromVocab(env.items, { count: 3, seed: 4, kinds: ['match'] });
    expect(sets).toHaveLength(3);
    for (const e of sets) {
      if (e.kind !== 'match') throw new Error('expected match');
      expect(e.pairs).toHaveLength(4);
      for (const [, meaning] of e.pairs) expect(meaning.length).toBeLessThanOrEqual(80);
    }
    selfCheck(sets);
  });

  it('copes with tiny decks and odd input', () => {
    expect(fromVocab([], { count: 5 })).toEqual([]);
    expect(fromVocab(env.items, { count: 0 })).toEqual([]);
    const two = env.items.slice(0, 2);
    const quiz = fromVocab(two, { count: 6, seed: 1 });
    expect(quiz.length).toBeGreaterThan(0);
    selfCheck(quiz);
  });
});

const confused: ConfusedPair[] = [
  {
    id: 'affect-effect',
    a: { word: 'affect', meaning: 'to change or influence something', example: 'Noise affects sleep.' },
    b: { word: 'effect', meaning: 'a result or change caused by something', example: 'Noise has an effect on sleep.' },
    tip: 'Affect is usually the verb; effect is usually the noun.',
    quiz: [
      { sentence: 'Long working hours can ____ your health.', answer: 'a' },
      { sentence: 'The new law had little ____ on prices.', answer: 'b' },
    ],
  },
  {
    id: 'lose-loose',
    a: { word: 'lose', meaning: 'to stop having something', example: 'Do not lose your ticket.' },
    b: { word: 'loose', meaning: 'not tight', example: 'These shoes are loose.' },
    tip: 'Lose has one o and rhymes with choose.',
    quiz: [
      { sentence: 'Many workers could ____ their jobs.', answer: 'a' },
      { sentence: 'This jacket is too ____ on me.', answer: 'b' },
      { sentence: 'Try not to ____ your keys.', answer: 'a' },
    ],
  },
];

describe('other generators', () => {
  it('fromConfused makes two-option gap choices, covering every pair first', () => {
    const list = fromConfused(confused, { count: 2, seed: 1 });
    expect(list).toHaveLength(2);
    expect(new Set(list.map((e) => e.extras?.ref))).toEqual(new Set(['affect-effect', 'lose-loose']));
    const all = fromConfused(confused, { count: 99, seed: 1 });
    expect(all).toHaveLength(5);
    for (const e of all) {
      if (e.kind !== 'mcq') throw new Error('expected mcq');
      expect(e.options).toHaveLength(2);
      expect(e.prompt).toContain('____');
    }
    const first = all.find((e) => e.id === 'confused-affect-effect-1');
    expect(first?.kind === 'mcq' && first.options[first.answer]).toBe('affect');
    selfCheck(all);
  });

  it('fromSpelling offers the word among its misspellings, in its sentence when possible', () => {
    const items: SpellingItem[] = [
      { id: 'accommodation', word: 'accommodation', misspellings: ['accomodation', 'acommodation'], definition: 'a place to live or stay', example: 'Student accommodation is expensive.', tip: 'Double c, double m.' },
      { id: 'necessary', word: 'necessary', misspellings: ['neccessary', 'necesary', 'neccesary', 'nesessary'], definition: 'needed', example: 'Necessary changes were made.' },
      { id: 'environment', word: 'environment', misspellings: ['enviroment'], definition: 'the natural world', example: 'Protecting environments matters.' },
    ];
    const list = fromSpelling(items, { seed: 2 });
    expect(list).toHaveLength(3);
    const acc = list.find((e) => e.id === 'spelling-accommodation');
    expect(acc?.kind === 'mcq' && acc.prompt).toBe('Student ____ is expensive.');
    const nec = list.find((e) => e.id === 'spelling-necessary');
    // Capitalised at the start of a sentence, so every option is capitalised too; at most four options.
    expect(nec?.kind === 'mcq' && nec.options.every((o) => /^N/.test(o))).toBe(true);
    expect(nec?.kind === 'mcq' && nec.options.length).toBe(4);
    // The example only has a plural: fall back to the definition rather than blanking the wrong form.
    const env2 = list.find((e) => e.id === 'spelling-environment');
    expect(env2?.kind === 'mcq' && env2.prompt).toBe('The natural world.');
    selfCheck(list);
  });

  it('fromParaphrase puts the paraphrase among its distractors', () => {
    const items: ParaphraseItem[] = Array.from({ length: 12 }, (_, i) => ({
      id: `p${i}`,
      original: `Original sentence ${i}.`,
      paraphrase: `Right rewrite ${i}.`,
      distractors: [`Wrong rewrite ${i}a.`, `Wrong rewrite ${i}b.`],
      technique: 'synonyms',
      explanation: 'It keeps the meaning',
    }));
    const list = fromParaphrase(items, { count: 5, seed: 9 });
    expect(list).toHaveLength(5);
    for (const e of list) if (e.kind === 'mcq') expect(e.options[e.answer]).toMatch(/^Right rewrite/);
    expect(list[0]?.explanation).toMatch(/Technique: synonyms\.$/);
    selfCheck(list);
  });

  it('fromMistakes asks which sentence is correct', () => {
    const items: MistakeItem[] = [
      { id: 'informations', category: 'nouns-articles', wrong: 'I need some informations.', right: 'I need some information.', why: 'Information is uncountable.' },
      { id: 'depend-of', category: 'prepositions', wrong: 'It depends of the weather.', right: 'It depends on the weather.', why: 'We say depend on.' },
    ];
    const list = fromMistakes(items, { seed: 1 });
    expect(list).toHaveLength(2);
    for (const e of list) {
      if (e.kind !== 'mcq') throw new Error('expected mcq');
      expect(e.prompt).toBe('Which sentence is correct?');
      expect(e.options).toHaveLength(2);
    }
    expect(list.find((e) => e.id === 'mistake-depend-of')?.extras?.instruction).toBe('Prepositions');
    selfCheck(list);
  });
});
