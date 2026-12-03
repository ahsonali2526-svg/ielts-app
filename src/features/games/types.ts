/** The contract between the game screen (frame) and each self-contained game component. */
import type { ReactNode } from 'react';
import type { ScoreState } from './logic/score';

/** One thing to look at again on the end screen (and in the mistakes log). */
export interface ReviewItem {
  /** Stable id within the game, e.g. the content item id. */
  id: string;
  prompt: string;
  /** The right answer. */
  answer: string;
  /** What the player gave, when there was something. */
  given?: string;
  why?: string;
  /** Mistakes-log tag, e.g. "spelling" or a grammar category. */
  tag?: string;
}

export interface GameFinish {
  correct: number;
  total: number;
  /** Override the accuracy used for stars (0..1), e.g. Word Match rates flips, not answers. */
  accuracy?: number;
  review?: ReviewItem[];
  /** Saved on the attempt (score, best combo and stars are added for you). */
  detail?: Record<string, unknown>;
  /** Extra content on the end card (the daily challenge's share box). */
  extra?: (ctx: { score: number; stars: number }) => ReactNode;
}

export interface GameApi {
  score: ScoreState;
  /** A right answer: returns the points gained (combo applied). */
  hit: (bonus?: number, base?: number) => number;
  miss: () => void;
  penalty: (points: number) => void;
  finish: (result: GameFinish) => void;
  quit: () => void;
}

export interface GameOptions {
  /** Word Match: the chosen deck. */
  deckId?: string;
  /** Today's day key (fixed while the screen is open). */
  day: string;
  /** Daily challenge already played today: this round does not count. */
  practice: boolean;
}

export interface GameProps {
  api: GameApi;
  /** Fresh for every play, so "Play again" brings new questions. */
  seed: string;
  /** False during the 3-2-1 countdown: timers wait, input is ignored. */
  active: boolean;
  options: GameOptions;
}
