/**
 * Saving a finished session: one `recordAttempt` (XP, streak, best score, celebrations) and the first-pass
 * mistakes into the mistakes log, following docs/ARCHITECTURE.md section 8.
 *
 *   onFinish={(r) => recordSession(r, { kind: 'grammar', refId: lesson.id, title: lesson.title })}
 */
import type { Exercise } from '@/content';
import { useProgress, type MistakeEntry } from '@/store';
import type { ActivityKind } from '@/lib/gamification';
import { promptText } from './mark';
import type { PracticeExercise, RunnerResult } from './types';

export interface SessionContext {
  kind: ActivityKind;
  refId: string;
  title: string;
  /** e.g. 'quiz' for a vocabulary quiz (marked like any other set). */
  mode?: string;
}

/** The mistakes-log key of one exercise in a session: `${kind}/${refId}#${exerciseId}`. */
export const mistakeKey = (ctx: SessionContext, exercise: Exercise): string => `${ctx.kind}/${ctx.refId}#${exercise.id}`;

/** The first-pass mistakes as mistakes-log entries (key `${kind}/${refId}#${exerciseId}`). */
export function mistakesFrom(result: RunnerResult, ctx: SessionContext): Omit<MistakeEntry, 'at' | 'resolved'>[] {
  return result.answers
    .filter((a) => a.round === 'main' && !a.correct)
    .map((a) => {
      const ex = a.exercise as PracticeExercise;
      return {
        key: mistakeKey(ctx, ex),
        kind: ctx.kind,
        refId: ctx.refId,
        title: ctx.title,
        tag: ex.extras?.tag ?? ex.kind,
        prompt: promptText(ex),
        given: a.skipped ? '(skipped)' : a.given,
        expected: a.expected,
        explanation: ex.explanation ?? '',
      };
    });
}

/** Keys of exercises answered right first time in this session (a logged mistake with one of these is now fixed). */
export function fixedKeys(result: RunnerResult, ctx: SessionContext): string[] {
  return result.answers.filter((a) => a.round === 'main' && a.correct).map((a) => mistakeKey(ctx, a.exercise));
}

/**
 * Record the attempt and its mistakes, and resolve logged mistakes that were answered right first time this
 * session (so /progress shows them as fixed). Safe to call once per finished session (the store ignores a quick
 * repeat).
 */
export function recordSession(result: RunnerResult, ctx: SessionContext): void {
  const progress = useProgress.getState();
  progress.recordAttempt({
    kind: ctx.kind,
    refId: ctx.refId,
    title: ctx.title,
    mode: ctx.mode,
    seconds: result.seconds,
    correct: result.correct,
    total: result.total,
    detail: { bestStreak: result.bestStreak, ...(result.endedEarly ? { endedEarly: true } : {}) },
  });
  const mistakes = mistakesFrom(result, ctx);
  if (mistakes.length > 0) progress.addMistakes(mistakes);
  const fixed = new Set(fixedKeys(result, ctx));
  if (fixed.size === 0) return;
  for (const m of useProgress.getState().mistakes) if (!m.resolved && fixed.has(m.key)) progress.resolveMistake(m.key);
}
