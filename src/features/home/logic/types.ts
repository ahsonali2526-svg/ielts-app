/**
 * Shared shapes for the dashboard's pure logic. Everything the logic reads is passed in (a slice of the content
 * manifest plus the learner's state), so it is easy to test with small fixtures and never touches a store itself.
 */
import type { Manifest } from '@/content';
import type { ActivityKind, Attempt, BandEstimates, BestEntry, Draft, InProgress, Module, QuestToday } from '@/store';

/** The parts of the content manifest the dashboard uses. */
export type Bank = Pick<
  Manifest,
  'counts' | 'reading' | 'listening' | 'vocabDecks' | 'grammar' | 'task1' | 'letters' | 'task2' | 'part1' | 'cueCards' | 'articles' | 'mockTests'
>;

/** Flashcard totals the dashboard needs (see `useSrsSummary`), plus which decks the learner has opened. */
export interface SrsInfo {
  /** Cards seen at least once. */
  total: number;
  /** Cards past the learning steps (review + mastered). */
  learned: number;
  due: number;
  /** Deck ids with at least one card in the learner's review. */
  decks: ReadonlySet<string>;
}

export interface HomeCtx {
  bank: Bank;
  module: Module;
  /** Newest first, as the progress store keeps them. */
  attempts: Attempt[];
  best: Record<string, BestEntry>;
  done: Record<string, number>;
  drafts: Record<string, Draft>;
  inProgress: Record<string, InProgress>;
  srs: SrsInfo;
  quests: readonly QuestToday[];
  bands: BandEstimates;
  targetBand: number;
}

/** One concrete thing to open: a passage, a lesson, a deck, or a section when the bank has nothing to offer. */
export interface Activity {
  kind: ActivityKind;
  /** Content id, or '' for a section hub. */
  id: string;
  title: string;
  route: string;
  /** Short detail line, e.g. "Passage 1 · 13 questions". */
  meta: string;
}
