/**
 * Recording a quick-fire round of the mistakes bank (ARCHITECTURE.md section 8): one `recordAttempt` with the usual
 * XP plus the speed bonus, the first-pass slips into the mistakes log, and earlier slips answered right marked fixed.
 * Lessons use the engine's `recordSession` as is.
 */
import { mistakesFrom, type RunnerResult } from '@/engine/exercises';
import { xpFor } from '@/lib/gamification';
import { useProgress } from '@/store';
import { fixedKeys, MISTAKES_REF, speedBonus } from './logic';

export interface QuickFireOutcome {
  correct: number;
  total: number;
  seconds: number;
  bonus: number;
  xp: number;
  logged: number;
}

export const QUICK_FIRE_TITLE = 'Common mistakes: quick-fire';

export function recordQuickFire(result: RunnerResult, opts: { limit: number; category?: string | null }): QuickFireOutcome {
  const ctx = { kind: 'grammar' as const, refId: MISTAKES_REF, title: QUICK_FIRE_TITLE };
  const bonus = result.endedEarly ? 0 : speedBonus(result, opts.limit);
  const base = { kind: ctx.kind, refId: ctx.refId, title: ctx.title, mode: 'quick-fire', seconds: result.seconds, correct: result.correct, total: result.total };
  const xp = xpFor(base) + bonus;
  const progress = useProgress.getState();
  progress.recordAttempt({ ...base, xp, detail: { bonus, limit: opts.limit, bestStreak: result.bestStreak, ...(opts.category ? { category: opts.category } : {}) } });
  const slips = mistakesFrom(result, ctx);
  if (slips.length > 0) progress.addMistakes(slips);
  for (const key of fixedKeys(result.answers, ctx, useProgress.getState().mistakes)) progress.resolveMistake(key);
  return { correct: result.correct, total: result.total, seconds: result.seconds, bonus, xp, logged: slips.length };
}
