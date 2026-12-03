/**
 * The practice loop as a pure reducer, so the rules are unit-tested apart from the UI:
 * answer -> check -> continue; a wrong first-pass answer comes back once in a review round at the end;
 * a run of correct answers builds a streak; optional hearts never block practice (running out offers a refill).
 */
import type { Exercise } from '@/content';
import type { AnswerRecord, Round, RunnerResult } from './types';

export interface SessionItem {
  exercise: Exercise;
  round: Round;
}

export type SessionPhase = 'answering' | 'checked' | 'review-intro' | 'out-of-lives' | 'done';

export interface SessionState {
  items: SessionItem[];
  index: number;
  phase: SessionPhase;
  /** Number of first-pass items (the score's denominator). */
  mainCount: number;
  answers: AnswerRecord[];
  streak: number;
  bestStreak: number;
  /** null when the session has no hearts. */
  lives: number | null;
  maxLives: number | null;
  review: boolean;
  endedEarly: boolean;
}

export interface SessionOptions {
  /** Hearts; leave out (or 0) for none. */
  lives?: number;
  /** Bring wrong answers back once at the end (default true). */
  review?: boolean;
}

export type SessionAction =
  | { type: 'check'; correct: boolean; given: string; expected: string; skipped?: boolean }
  | { type: 'continue' }
  | { type: 'start-review' }
  | { type: 'refill' }
  | { type: 'finish' };

export function createSession(exercises: readonly Exercise[], options: SessionOptions = {}): SessionState {
  const lives = options.lives && options.lives > 0 ? Math.floor(options.lives) : null;
  return {
    items: exercises.map((exercise) => ({ exercise, round: 'main' })),
    index: 0,
    phase: exercises.length > 0 ? 'answering' : 'done',
    mainCount: exercises.length,
    answers: [],
    streak: 0,
    bestStreak: 0,
    lives,
    maxLives: lives,
    review: options.review ?? true,
    endedEarly: false,
  };
}

/** Move to the next item (or the review intro, or the end). */
function advance(state: SessionState): SessionState {
  const index = state.index + 1;
  if (index >= state.items.length) return { ...state, index: state.items.length, phase: 'done' };
  const enteringReview = state.items[index]?.round === 'review' && state.items[state.index]?.round === 'main';
  return { ...state, index, phase: enteringReview ? 'review-intro' : 'answering' };
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'check': {
      const item = state.items[state.index];
      if (state.phase !== 'answering' || !item) return state;
      const { correct } = action;
      const record: AnswerRecord = {
        exercise: item.exercise,
        round: item.round,
        correct,
        skipped: action.skipped ?? false,
        given: action.given,
        expected: action.expected,
      };
      const streak = correct ? state.streak + 1 : 0;
      const comesBack = !correct && item.round === 'main' && state.review;
      return {
        ...state,
        phase: 'checked',
        answers: state.answers.concat(record),
        items: comesBack ? state.items.concat({ exercise: item.exercise, round: 'review' }) : state.items,
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
        lives: state.lives !== null && !correct ? Math.max(0, state.lives - 1) : state.lives,
      };
    }
    case 'continue':
      if (state.phase !== 'checked') return state;
      if (state.lives === 0 && state.index + 1 < state.items.length) return { ...state, phase: 'out-of-lives' };
      return advance(state);
    case 'start-review':
      return state.phase === 'review-intro' ? { ...state, phase: 'answering' } : state;
    case 'refill':
      if (state.phase !== 'out-of-lives') return state;
      return advance({ ...state, lives: state.maxLives });
    case 'finish':
      return state.phase === 'done' ? state : { ...state, phase: 'done', endedEarly: state.answers.length < state.items.length };
  }
}

/** Steps done and steps in the session so far (the total grows when a wrong answer joins the review round). */
export function sessionProgress(state: SessionState): { done: number; total: number } {
  const done = Math.min(state.items.length, state.index + (state.phase === 'checked' ? 1 : 0));
  return { done: state.phase === 'done' ? state.items.length : done, total: state.items.length };
}

/** Number of items waiting in the review round. */
export function reviewCount(state: SessionState): number {
  return state.items.filter((i) => i.round === 'review').length;
}

/** The result handed to `onFinish`. Score and mistakes count the first pass only. */
export function sessionResult(state: SessionState, seconds: number): RunnerResult {
  const main = state.answers.filter((a) => a.round === 'main');
  return {
    correct: main.filter((a) => a.correct).length,
    total: state.mainCount,
    seconds: Math.max(0, Math.round(seconds)),
    wrong: main.filter((a) => !a.correct).map((a) => a.exercise),
    answers: state.answers,
    bestStreak: state.bestStreak,
    endedEarly: state.endedEarly,
  };
}

/** Did the learner get this exercise right in the review round? */
export function fixedInReview(answers: readonly AnswerRecord[], exercise: Exercise): boolean {
  return answers.some((a) => a.round === 'review' && a.exercise === exercise && a.correct);
}
