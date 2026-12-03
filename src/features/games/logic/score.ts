/**
 * Scoring shared by every mini-game: points, a combo multiplier, a speed bonus and stars. Pure, so the feel of the
 * games can be unit-tested and tuned in one place.
 */

export interface ScoreState {
  score: number;
  /** Correct answers in a row (reset by a miss). */
  combo: number;
  bestCombo: number;
  correct: number;
  wrong: number;
  /** Points of the latest change (positive for a hit, negative for a penalty, 0 for a miss): drives the "+120" pop. */
  lastGain: number;
  /** Counts every change, so the UI can key its pop animation on it. */
  tick: number;
}

export const EMPTY_SCORE: ScoreState = { score: 0, combo: 0, bestCombo: 0, correct: 0, wrong: 0, lastGain: 0, tick: 0 };

/** Base points of one right answer. */
export const BASE_POINTS = 100;

/**
 * Multiplier for the current run of right answers (the answer just given included):
 * 1-2 in a row x1, 3-5 x2, 6-9 x3, 10 or more x4.
 */
export function comboMultiplier(combo: number): number {
  if (combo >= 10) return 4;
  if (combo >= 6) return 3;
  if (combo >= 3) return 2;
  return 1;
}

/** A right answer: the combo grows, then (base + bonus) is multiplied by the new combo's multiplier. */
export function scoreHit(state: ScoreState, base = BASE_POINTS, bonus = 0): ScoreState {
  const combo = state.combo + 1;
  const gain = Math.max(0, Math.round((Math.max(0, base) + Math.max(0, bonus)) * comboMultiplier(combo)));
  return {
    score: state.score + gain,
    combo,
    bestCombo: Math.max(state.bestCombo, combo),
    correct: state.correct + 1,
    wrong: state.wrong,
    lastGain: gain,
    tick: state.tick + 1,
  };
}

/** A wrong answer: the combo resets, no points are taken away. */
export function scoreMiss(state: ScoreState): ScoreState {
  return { ...state, combo: 0, wrong: state.wrong + 1, lastGain: 0, tick: state.tick + 1 };
}

/** A paid hint: points come off (never below zero); the combo is kept. */
export function scorePenalty(state: ScoreState, points: number): ScoreState {
  const cost = Math.min(state.score, Math.max(0, Math.round(points)));
  return { ...state, score: state.score - cost, lastGain: -cost, tick: state.tick + 1 };
}

/**
 * Bonus for a fast answer: `max` at or under `fast` ms, falling linearly to 0 at `slow` ms.
 * Invalid times give no bonus.
 */
export function speedBonus(ms: number, { fast = 2000, slow = 6000, max = 50 }: { fast?: number; slow?: number; max?: number } = {}): number {
  if (!Number.isFinite(ms) || ms < 0) return 0;
  if (ms <= fast) return max;
  if (ms >= slow || slow <= fast) return 0;
  return Math.round((max * (slow - ms)) / (slow - fast));
}

export type Stars = 0 | 1 | 2 | 3;

/** Stars from accuracy (0..1): 90% and up three, 70% two, 40% one. Nothing answered gives none. */
export function starsFor(accuracy: number): Stars {
  if (!Number.isFinite(accuracy) || accuracy <= 0) return 0;
  if (accuracy >= 0.9) return 3;
  if (accuracy >= 0.7) return 2;
  if (accuracy >= 0.4) return 1;
  return 0;
}

/** Accuracy as a fraction, safe for a zero total. */
export function accuracy(correct: number, total: number): number {
  if (!Number.isFinite(correct) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(1, correct / total));
}

/** A friendly headline for the end screen. */
export function verdict(stars: Stars): string {
  return ['Good warm-up', 'Nice work', 'Great round', 'Superb!'][stars] ?? 'Nice work';
}
