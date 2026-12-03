/**
 * Deck quizzes: which words to ask about, and how quiz answers feed spaced repetition. Pure.
 */
import type { VocabItem } from '@/content';
import { isDue, type CardState, type Rating } from '@/lib/srs';

/** With at least this many studied words, a deck quiz tests those (retrieval practice); below it, the whole deck. */
export const STUDIED_MIN = 8;

export type QuizFocus = 'chosen' | 'studied' | 'all';

export interface QuizPlan {
  /** Words the questions are about. */
  items: VocabItem[];
  /** Where distractors come from (the whole deck), when it differs from `items`. */
  pool: VocabItem[] | undefined;
  focus: QuizFocus;
}

/** `words`: item ids from "Quiz these words" (the end of a Learn session). Unknown ids are ignored. */
export function planQuiz(items: readonly VocabItem[], cards: Record<string, CardState>, deckId: string, words: readonly string[] = []): QuizPlan {
  if (words.length > 0) {
    const wanted = new Set(words);
    const chosen = items.filter((i) => wanted.has(i.id));
    if (chosen.length > 0) return { items: chosen, pool: [...items], focus: 'chosen' };
  }
  const studied = items.filter((i) => `${deckId}/${i.id}` in cards);
  if (studied.length >= STUDIED_MIN) return { items: studied, pool: [...items], focus: 'studied' };
  return { items: [...items], pool: undefined, focus: 'all' };
}

export interface QuizAnswer {
  /** `extras.ref` of the exercise: a card key for single-word questions, a deck id for match sets. */
  ref?: string;
  correct: boolean;
  round: 'main' | 'review';
}

/**
 * Ratings to send to the SRS store after a quiz. Only words already being studied are touched (a quiz is not how a
 * word is first learned): a wrong first answer is an "again"; a right one counts as a "good" review only when the
 * card was due anyway, so an early quiz never pushes a word further away than its schedule.
 */
export function quizGrades(answers: readonly QuizAnswer[], cards: Record<string, CardState>, now: number): [string, Rating][] {
  const verdict = new Map<string, boolean>();
  for (const a of answers) {
    if (a.round !== 'main' || !a.ref || !a.ref.includes('/')) continue;
    if (!(a.ref in cards)) continue;
    verdict.set(a.ref, (verdict.get(a.ref) ?? true) && a.correct);
  }
  const out: [string, Rating][] = [];
  for (const [key, ok] of verdict) {
    const card = cards[key];
    if (!card) continue;
    if (!ok) out.push([key, 'again']);
    else if (isDue(card, now)) out.push([key, 'good']);
  }
  return out;
}
