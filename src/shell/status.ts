/**
 * The learner's headline numbers for the navigation chrome (streak, level, XP), read narrowly from the stores.
 */
import { useGame, useLevel, useStreak } from '@/store';
import type { LevelInfo } from '@/lib/gamification';
import { formatCount } from './contentStats';

export interface ShellStatus {
  streak: number;
  practisedToday: boolean;
  xp: number;
  level: LevelInfo;
}

export function useShellStatus(): ShellStatus {
  const streak = useStreak();
  const level = useLevel();
  const xp = useGame((s) => s.xp);
  return { streak: streak.count, practisedToday: streak.doneToday, xp: Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0, level };
}

/** The small line in the sidebar status block: "12 days · 60 XP to go", or the XP alone with no streak. */
export function statusCaption(streak: number, toNext: number | null, level: number): string {
  const xp = toNext === null ? null : formatCount(toNext);
  if (streak <= 0) return xp === null ? 'Top level reached' : `${xp} XP to level ${level + 1}`;
  return `${streak} ${streak === 1 ? 'day' : 'days'} · ${xp === null ? 'top level' : `${xp} XP to go`}`;
}

/** XP still needed for the next level, or `null` at the top. */
export function xpToNext(level: LevelInfo, xp: number): number | null {
  return level.next === null ? null : Math.max(0, level.next - xp);
}
