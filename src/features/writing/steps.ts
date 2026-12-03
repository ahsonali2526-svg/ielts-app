/** Pure rules for the task screen's four steps (Plan, Write, Review, Model answer). */

export type TaskStep = 'plan' | 'write' | 'review' | 'model';
export const TASK_STEPS: readonly TaskStep[] = ['plan', 'write', 'review', 'model'];

export const isTaskStep = (value: string | null | undefined): value is TaskStep => TASK_STEPS.includes(value as TaskStep);

/**
 * Where a visit starts: a step named in the link wins; a saved draft goes straight back to writing; a fresh task
 * starts with the plan.
 */
export function initialStep(param: string | null | undefined, hasDraft: boolean): TaskStep {
  if (isTaskStep(param)) return param;
  return hasDraft ? 'write' : 'plan';
}

/** Idle gap after which we stop counting writing time (a learner reading the chart is still working, a lunch break is not). */
export const IDLE_MS = 90_000;

/** How many plan hints to show after one more "Need ideas?" tap (never past the end). */
export const revealOne = (shown: number, total: number): number => Math.max(0, Math.min(total, shown + 1));

/** "3 of 5 ideas shown" style progress for the hint reveal. */
export function hintProgress(shown: number, total: number): { shown: number; total: number; done: boolean; pct: number } {
  const s = Math.max(0, Math.min(total, shown));
  return { shown: s, total, done: total > 0 && s >= total, pct: total > 0 ? Math.round((s / total) * 100) : 0 };
}
