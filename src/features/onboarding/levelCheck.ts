/**
 * Part 1 of the placement test (see placement.ts): 10 mixed questions from real grammar lessons (three levels) and vocabulary
 * items (bands 5 to 8), weighted by level and mapped to a rough band. Pure, seeded and unit tested.
 */
import type { DeckEntry, Exercise, GrammarEntry, GrammarLesson, VocabItem } from '@/content';
import { fromVocab } from '@/engine/exercises';
import type { PracticeExercise, RunnerResult } from '@/engine/exercises';
import { rngFrom, shuffle, type Seed } from '@/lib/random';
import { roundHalf } from '@/lib/scoring';

export type GrammarLevel = GrammarEntry['level'];
export const GRAMMAR_LEVELS: readonly GrammarLevel[] = ['foundation', 'intermediate', 'advanced'];

/** The band a question of this level stands for. */
export const LEVEL_BAND: Record<GrammarLevel, number> = { foundation: 5, intermediate: 6.5, advanced: 7.5 };

export const CHECK_SIZE = 10;
export const GRAMMAR_SHARE = 6;
/** Below this many questions the check is not meaningful, so the screen offers a self-estimate instead. */
export const CHECK_MIN = 4;

/** Quick kinds only: a level check should feel light (no sentence building or matching grids). */
const QUICK_KINDS: ReadonlySet<Exercise['kind']> = new Set(['mcq', 'gap', 'spot']);

export interface CheckItem {
  exercise: PracticeExercise;
  /** Band this question stands for (5 to 8). */
  band: number;
  source: 'grammar' | 'vocabulary';
}

/** One lesson per level, picked from the manifest (seeded). Missing levels are skipped. */
export function pickLessons(entries: readonly GrammarEntry[], seed: Seed): GrammarEntry[] {
  const rng = rngFrom(seed);
  const out: GrammarEntry[] = [];
  for (const level of GRAMMAR_LEVELS) {
    const pool = entries.filter((e) => e.level === level && e.exercises > 0);
    const chosen = shuffle(pool, rng)[0];
    if (chosen) out.push(chosen);
  }
  // Fewer than three levels: top up with any other lessons so the grammar half is still full.
  if (out.length < GRAMMAR_LEVELS.length) {
    for (const e of shuffle(entries, rng)) {
      if (out.length >= GRAMMAR_LEVELS.length) break;
      if (!out.includes(e) && e.exercises > 0) out.push(e);
    }
  }
  return out;
}

/** The deck with the widest spread of bands (ties: more items), so the vocabulary half covers 5 to 8. */
export function pickDeck(entries: readonly DeckEntry[]): DeckEntry | undefined {
  const spread = (d: DeckEntry) => ['5', '6', '7', '8'].filter((b) => (d.bands[b] ?? 0) > 0).length;
  return [...entries].sort((a, b) => spread(b) - spread(a) || b.count - a.count)[0];
}

/** Grammar questions spread across the loaded lessons (quick kinds, ids made unique per lesson). */
export function grammarItems(lessons: readonly GrammarLesson[], count: number, seed: Seed): CheckItem[] {
  const rng = rngFrom(seed);
  const pools = lessons.map((l) =>
    shuffle(l.exercises.filter((e) => QUICK_KINDS.has(e.kind)), rng).map<CheckItem>((e) => ({
      exercise: { ...e, id: `${l.id}--${e.id}`, extras: { tag: l.category } },
      band: LEVEL_BAND[l.level],
      source: 'grammar',
    })),
  );
  const out: CheckItem[] = [];
  // Round robin, so each level gets its fair share.
  for (let round = 0; out.length < count && pools.some((p) => p.length > round); round += 1) {
    for (const pool of pools) {
      const item = pool[round];
      if (item && out.length < count) out.push(item);
    }
  }
  return out;
}

/** Vocabulary questions, one per band from 5 up where possible, using the exercise engine's generator. */
export function vocabItems(items: readonly VocabItem[], deckId: string, count: number, seed: Seed): CheckItem[] {
  if (count <= 0 || items.length === 0) return [];
  const rng = rngFrom(seed);
  const byBand = new Map<number, VocabItem[]>();
  for (const item of shuffle(items, rng)) byBand.set(item.band, [...(byBand.get(item.band) ?? []), item]);
  const bands = [...byBand.keys()].sort((a, b) => a - b);
  const chosen: VocabItem[] = [];
  for (let round = 0; chosen.length < count && round < items.length; round += 1) {
    let added = false;
    for (const band of bands) {
      const next = byBand.get(band)?.[round];
      if (next && chosen.length < count) {
        chosen.push(next);
        added = true;
      }
    }
    if (!added) break;
  }
  const exercises = fromVocab(chosen, { count: chosen.length, seed, pool: items, deckId, kinds: ['meaning-to-word', 'synonym', 'word-to-meaning'] });
  const bandOf = new Map(chosen.map((i) => [`${deckId}/${i.id}`, i.band]));
  return exercises.map((exercise) => ({
    exercise: { ...exercise, id: `vocab--${exercise.id}` },
    band: bandOf.get(exercise.extras?.ref ?? '') ?? 6,
    source: 'vocabulary',
  }));
}

/** The whole check: grammar first-pass order is mixed with vocabulary, easier questions slightly earlier. */
export function buildCheck(lessons: readonly GrammarLesson[], deck: { id: string; items: readonly VocabItem[] } | null, seed: string): CheckItem[] {
  const vocab = deck ? vocabItems(deck.items, deck.id, CHECK_SIZE - GRAMMAR_SHARE, seed) : [];
  const grammar = grammarItems(lessons, CHECK_SIZE - vocab.length, seed);
  const all = [...grammar, ...vocab];
  const rng = rngFrom(`${seed}|order`);
  // Sort by band with a little jitter: a gentle ramp, not a strict ladder.
  return all
    .map((item) => ({ item, key: item.band + rng() * 1.6 }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item)
    .slice(0, CHECK_SIZE);
}

export interface CheckScore {
  correct: number;
  total: number;
  /** Rough band, 4.0 to 8.5. */
  band: number;
  /** A half band either side, kept inside 4.0 to 9.0. */
  range: [number, number];
}

/**
 * Weighted score: harder questions count more (weight = band - 4), so getting the band-8 words right matters more
 * than the foundation grammar. The share of weight earned maps linearly onto 4.0 to 8.5.
 */
export function scoreCheck(items: readonly CheckItem[], results: ReadonlyMap<string, boolean>): CheckScore {
  let earned = 0;
  let possible = 0;
  let correct = 0;
  for (const item of items) {
    const weight = Math.max(0.5, item.band - 4);
    possible += weight;
    if (results.get(item.exercise.id) === true) {
      earned += weight;
      correct += 1;
    }
  }
  const share = possible > 0 ? earned / possible : 0;
  const band = Math.min(8.5, Math.max(4, roundHalf(4 + share * 4.5)));
  return { correct, total: items.length, band, range: [Math.max(4, band - 0.5), Math.min(9, band + 0.5)] };
}

/** First-pass right or wrong for each exercise id in a runner result. */
export function resultMap(result: Pick<RunnerResult, 'answers'>): Map<string, boolean> {
  const map = new Map<string, boolean>();
  for (const a of result.answers) {
    if (a.round !== 'main' || map.has(a.exercise.id)) continue;
    map.set(a.exercise.id, a.correct && !a.skipped);
  }
  return map;
}
