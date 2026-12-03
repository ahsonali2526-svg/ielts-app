/**
 * Vocabulary quiz generator: meaning and word multiple choice, example-sentence gaps, synonyms and match sets.
 * Pure and seeded.
 */
import type { VocabItem } from '@/content';
import { rngFrom, shuffle, type Rng } from '@/lib/random';
import { blankTerm, shortDefinition } from '../inflect';
import type { PracticeExercise } from '../types';
import { capitalise, DEFAULT_COUNT, key, sentence, withAnswer, type GeneratorOptions } from './shared';

export type VocabQuestionKind = 'meaning-to-word' | 'word-to-meaning' | 'gap' | 'synonym' | 'match';

export const VOCAB_QUESTION_KINDS: readonly VocabQuestionKind[] = ['meaning-to-word', 'word-to-meaning', 'gap', 'synonym', 'match'];

export interface VocabOptions extends GeneratorOptions {
  /** A bigger set of items to borrow distractors from (e.g. every deck) when the deck itself runs short. */
  pool?: readonly VocabItem[];
  /** Only these question kinds (default: all five). */
  kinds?: readonly VocabQuestionKind[];
  /** Deck id, used for each exercise's `extras.ref` ("deckId/itemId", the SRS card key). */
  deckId?: string;
}

/** Longest definition shown whole on an option card. */
const OPTION_MAX = 150;

/** "noun" -> "word", "phrasal verb" -> "phrasal verb": what to call an item in an instruction. */
function noun(pos: VocabItem['pos']): string {
  switch (pos) {
    case 'phrasal verb':
    case 'idiom':
      return pos;
    case 'phrase':
    case 'collocation':
      return 'phrase';
    case 'linker':
      return 'linking word';
    default:
      return 'word';
  }
}

/** "Waste (noun): materials or things that are no longer needed." */
function meaningLine(item: VocabItem): string {
  return `${capitalise(item.term)} (${item.pos}): ${sentence(item.definition)}`;
}

/** Items that would also be a right answer for `target` (the same word, or listed as each other's synonyms). */
function overlaps(target: VocabItem, other: VocabItem): boolean {
  if (other === target || key(other.term) === key(target.term)) return true;
  const t = key(target.term);
  const o = key(other.term);
  return (target.synonyms ?? []).some((s) => key(s) === o) || (other.synonyms ?? []).some((s) => key(s) === t) || key(other.definition) === key(target.definition);
}

/**
 * Distractor items for `target`: the same part of speech from the deck first, then from the pool, then any part
 * of speech, never an item that would also be correct.
 */
function distractorItems(target: VocabItem, deck: readonly VocabItem[], pool: readonly VocabItem[], n: number, rng: Rng, extra?: (item: VocabItem) => boolean): VocabItem[] {
  const ok = (i: VocabItem) => !overlaps(target, i) && (extra ? extra(i) : true);
  const samePos = (i: VocabItem) => i.pos === target.pos;
  const tiers = [deck.filter(samePos), pool.filter(samePos), deck, pool];
  const out: VocabItem[] = [];
  const seen = new Set<string>([key(target.term)]);
  for (const tier of tiers) {
    for (const item of shuffle(tier, rng)) {
      if (out.length >= n) return out;
      if (seen.has(key(item.term)) || !ok(item)) continue;
      seen.add(key(item.term));
      out.push(item);
    }
  }
  return out;
}

interface VocabContext {
  deck: readonly VocabItem[];
  pool: readonly VocabItem[];
  rng: Rng;
  deckId?: string;
}

const refOf = (ctx: VocabContext, item: VocabItem) => (ctx.deckId ? `${ctx.deckId}/${item.id}` : item.id);

function meaningToWord(item: VocabItem, ctx: VocabContext): PracticeExercise | null {
  const others = distractorItems(item, ctx.deck, ctx.pool, 3, ctx.rng);
  if (others.length < 1) return null;
  const { options, answer } = withAnswer(item.term, others.map((o) => o.term), ctx.rng);
  return {
    kind: 'mcq',
    id: `meaning-${item.id}`,
    prompt: capitalise(sentence(item.definition)),
    options,
    answer,
    explanation: `${meaningLine(item)} Example: ${item.example}`,
    extras: { instruction: `Which ${noun(item.pos)} matches this meaning?`, tag: 'meaning', ref: refOf(ctx, item) },
  };
}

function wordToMeaning(item: VocabItem, ctx: VocabContext): PracticeExercise | null {
  // Option cards wrap well, so only very long definitions are shortened (at a clause break where possible).
  const short = shortDefinition(item.definition, OPTION_MAX);
  const others = distractorItems(item, ctx.deck, ctx.pool, 3, ctx.rng, (o) => key(shortDefinition(o.definition, OPTION_MAX)) !== key(short));
  if (others.length < 1) return null;
  const { options, answer } = withAnswer(short, others.map((o) => shortDefinition(o.definition, OPTION_MAX)), ctx.rng);
  return {
    kind: 'mcq',
    id: `word-${item.id}`,
    prompt: item.term,
    options,
    answer,
    explanation: `${meaningLine(item)} Example: ${item.example}`,
    extras: { instruction: `What does this ${noun(item.pos)} mean?`, say: item.term, tag: 'meaning', ref: refOf(ctx, item) },
  };
}

/** A gap is only worth typing when the blank is short: long idioms are better as multiple choice. */
function exampleGap(item: VocabItem, ctx: VocabContext): PracticeExercise | null {
  const blank = blankTerm(item.term, item.pos, item.example);
  if (!blank || blank.answer.split(/\s+/).length > 4) return null;
  return {
    kind: 'gap',
    id: `gap-${item.id}`,
    prompt: blank.prompt,
    hint: shortDefinition(item.definition, 120),
    answers: [blank.answer],
    explanation: meaningLine(item),
    extras: { instruction: `Type the missing ${noun(item.pos)}`, placeholder: `${blank.answer.charAt(0).toLowerCase()}…`, tag: 'gap', ref: refOf(ctx, item) },
  };
}

function synonymChoice(item: VocabItem, ctx: VocabContext): PracticeExercise | null {
  const synonyms = (item.synonyms ?? []).filter((s) => key(s) !== key(item.term));
  if (synonyms.length === 0) return null;
  // Prefer a short synonym: single words make the cleanest options.
  const ranked = shuffle(synonyms, ctx.rng).sort((a, b) => a.split(' ').length - b.split(' ').length);
  const synonym = ranked[0] ?? synonyms[0] ?? '';
  const taken = new Set([...synonyms, ...(item.antonyms ?? [])].map(key));
  const others = distractorItems(item, ctx.deck, ctx.pool, 3, ctx.rng, (o) => !taken.has(key(o.term)) && !(o.synonyms ?? []).some((s) => key(s) === key(synonym)));
  if (others.length < 1) return null;
  const { options, answer } = withAnswer(synonym, others.map((o) => o.term), ctx.rng);
  return {
    kind: 'mcq',
    id: `synonym-${item.id}`,
    prompt: item.term,
    options,
    answer,
    explanation: `${capitalise(item.term)} and ${synonym} are close in meaning: ${sentence(item.definition)}`,
    extras: { instruction: 'Which is closest in meaning?', say: item.term, tag: 'synonym', ref: refOf(ctx, item) },
  };
}

function matchSet(items: readonly VocabItem[], ctx: VocabContext): PracticeExercise | null {
  const chosen: VocabItem[] = [];
  const defs = new Set<string>();
  for (const item of items) {
    const d = key(shortDefinition(item.definition, 80));
    if (defs.has(d) || chosen.some((c) => overlaps(c, item))) continue;
    defs.add(d);
    chosen.push(item);
    if (chosen.length === 4) break;
  }
  if (chosen.length < 3) return null;
  return {
    kind: 'match',
    id: `match-${chosen.map((c) => c.id).join('-').slice(0, 60)}`,
    prompt: 'Join each word to its meaning.',
    pairs: chosen.map((c) => [c.term, shortDefinition(c.definition, 80)] as [string, string]),
    explanation: 'Say each word aloud with its meaning, then try it in a sentence of your own.',
    // A set spans several words, so its ref is the deck rather than one card.
    extras: { instruction: 'Match the pairs', tag: 'match', ...(ctx.deckId ? { ref: ctx.deckId } : {}) },
  };
}

/** How many of each kind for `count` questions: mostly meaning questions, then gaps and synonyms, one match set. */
function plan(count: number, kinds: readonly VocabQuestionKind[]): VocabQuestionKind[] {
  const allow = (k: VocabQuestionKind) => kinds.includes(k);
  const out: VocabQuestionKind[] = [];
  const add = (k: VocabQuestionKind, n: number) => {
    for (let i = 0; i < n && out.length < count; i += 1) if (allow(k)) out.push(k);
  };
  add('match', count >= 6 ? Math.max(1, Math.round(count / 10)) : 0);
  add('gap', Math.round(count * 0.2));
  add('synonym', Math.round(count * 0.2));
  add('word-to-meaning', Math.round(count * 0.2));
  const fillers = allow('meaning-to-word') ? ['meaning-to-word' as const] : kinds.filter((k) => k !== 'match');
  const pad = fillers.length > 0 ? fillers : kinds;
  for (let i = 0; out.length < count && pad.length > 0; i += 1) out.push(pad[i % pad.length] as VocabQuestionKind);
  return out;
}

/** Shuffle, then nudge so the same kind rarely comes twice in a row and a match set never opens the quiz. */
function arrange<T extends { kind: string; extras?: { tag?: string } }>(list: T[], rng: Rng): T[] {
  const out = shuffle(list, rng);
  const tag = (x: T | undefined) => x?.extras?.tag ?? x?.kind;
  for (let i = 1; i < out.length; i += 1) {
    if (tag(out[i]) !== tag(out[i - 1])) continue;
    const j = out.findIndex((x, k) => k > i && tag(x) !== tag(out[i - 1]) && tag(x) !== tag(out[i + 1]));
    if (j > i) [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  if (out.length > 2 && out[0]?.kind === 'match') [out[0], out[2]] = [out[2] as T, out[0] as T];
  return out;
}

/**
 * A mixed vocabulary quiz: meaning -> word and word -> meaning multiple choice (distractors share the part of
 * speech), typed gaps in the example sentence (only where the word, or a form of it, is found), synonym choice
 * and match sets of four words to their meanings. Each word is the target of at most one question while
 * unused words remain.
 */
export function fromVocab(items: readonly VocabItem[], options: VocabOptions = {}): PracticeExercise[] {
  const count = Math.max(0, Math.floor(options.count ?? DEFAULT_COUNT));
  const kinds = options.kinds && options.kinds.length > 0 ? options.kinds : VOCAB_QUESTION_KINDS;
  if (count === 0 || items.length === 0) return [];
  const rng = rngFrom(options.seed);
  const ctx: VocabContext = { deck: items, pool: options.pool ?? [], rng, deckId: options.deckId };
  const order = shuffle(items, rng);
  const uses = new Map<VocabItem, Set<VocabQuestionKind>>();
  const used = (i: VocabItem) => (uses.get(i)?.size ?? 0) > 0;
  const mark = (i: VocabItem, k: VocabQuestionKind) => uses.set(i, (uses.get(i) ?? new Set()).add(k));

  const build: Record<Exclude<VocabQuestionKind, 'match'>, (i: VocabItem, c: VocabContext) => PracticeExercise | null> = {
    'meaning-to-word': meaningToWord,
    'word-to-meaning': wordToMeaning,
    gap: exampleGap,
    synonym: synonymChoice,
  };

  const out: PracticeExercise[] = [];
  const tryKind = (kind: VocabQuestionKind): boolean => {
    if (kind === 'match') {
      const fresh = order.filter((i) => !used(i));
      const ex = matchSet(fresh.length >= 4 ? fresh : order, ctx);
      if (!ex || ex.kind !== 'match') return false;
      for (const [term] of ex.pairs) {
        const item = order.find((i) => i.term === term);
        if (item) mark(item, 'match');
      }
      out.push(ex);
      return true;
    }
    // Unused words first; then words not yet asked this way.
    for (const pass of [0, 1]) {
      for (const item of order) {
        if (pass === 0 ? used(item) : uses.get(item)?.has(kind)) continue;
        const ex = build[kind](item, ctx);
        if (ex) {
          mark(item, kind);
          out.push(ex);
          return true;
        }
      }
    }
    return false;
  };

  for (const kind of plan(count, kinds)) {
    if (tryKind(kind)) continue;
    // Fall back to any allowed kind that still works.
    for (const k of kinds) if (k !== kind && tryKind(k)) break;
  }
  return arrange(out.slice(0, count), rng);
}
