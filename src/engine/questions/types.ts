import type { QuestionType } from '@/content';

/**
 * The learner's responses, keyed by the content's own item number (`item.n`, counted from 1 within a set).
 * Values: a letter ("B"), an option key ("iv"), TRUE / FALSE / NOT GIVEN, or typed text. '' means unanswered.
 */
export type Answers = Record<number, string>;

export interface ItemResult {
  ok: boolean;
  /** What the learner gave for this mark ('' when nothing). */
  given: string;
  /** Accepted answers, most canonical first. */
  expected: string[];
  type: QuestionType;
  groupId: string;
}

export interface TypeTally {
  correct: number;
  total: number;
}

export interface MarkResult {
  total: number;
  correct: number;
  /** One entry per item number. */
  items: Record<number, ItemResult>;
  byType: Partial<Record<QuestionType, TypeTally>>;
}

export type QuestionMode = 'answer' | 'review';

/** Ways a caller can say which questions are flagged for review. */
export type FlagSet = ReadonlySet<number> | readonly number[] | Readonly<Record<number, boolean>>;
