/**
 * Shared types of the exercise engine. Content exercises (grammar lessons) are plain `Exercise` objects; the
 * generators return the same shape with optional presentation `extras`, so both run in the same runner.
 */
import type { Exercise } from '@/content';

export type ExerciseKind = Exercise['kind'];

/** The learner's response, one shape per exercise kind. */
export interface ResponseByKind {
  /** Zero-based option index. */
  mcq: number;
  /** Typed text. */
  gap: string;
  /** Tiles in the order the learner built them (the token strings, as written). */
  order: readonly string[];
  /** Index of the segment the learner thinks is wrong, or -1 for "No error". */
  spot: number;
  /** For each left item (content order), the content index of the right item it was joined to, or -1. */
  match: readonly number[];
}

export type ExerciseResponse = ResponseByKind[ExerciseKind];

/** `answering` lets the learner respond; `correct` and `wrong` lock the view and reveal the answer. */
export type ExerciseState = 'answering' | 'correct' | 'wrong';

/** Optional presentation extras that generators attach. Content exercises have none. */
export interface ExerciseExtras {
  /** Heading above the exercise ("Which word matches this meaning?"). Defaults to one per kind. */
  instruction?: string;
  /** Text a speaker button reads aloud (a term, a word to spell). */
  say?: string;
  /** Placeholder for a gap input, e.g. the first letter "g…". */
  placeholder?: string;
  /** Short label for the mistakes log and small chips: "definition", "synonym", "spelling" ... */
  tag?: string;
  /** Where the item came from, e.g. "topic-environment/waste" (a vocabulary SRS card key). */
  ref?: string;
}

export type PracticeExercise = Exercise & { extras?: ExerciseExtras };

export type Round = 'main' | 'review';

/** One checked answer inside a session. */
export interface AnswerRecord {
  exercise: Exercise;
  round: Round;
  correct: boolean;
  skipped: boolean;
  /** What the learner gave, as display text. */
  given: string;
  /** The right answer, as display text. */
  expected: string;
}

/** What `<ExerciseRunner onFinish>` receives. `correct` / `total` / `wrong` count the first pass only. */
export interface RunnerResult {
  correct: number;
  total: number;
  seconds: number;
  wrong: Exercise[];
  /** Every checked answer in order, including the review round (extra to the contract). */
  answers: AnswerRecord[];
  /** Longest run of correct answers. */
  bestStreak: number;
  /** True when the learner chose "Finish here" after running out of hearts. */
  endedEarly: boolean;
}
