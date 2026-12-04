/**
 * Ready-made hooks for the numbers most screens show. Each one selects raw state and derives with `useMemo`, so
 * components re-render only when the underlying data changes (never return a fresh object straight from a Zustand
 * selector: it re-renders forever).
 */
import { useEffect, useMemo, useState } from 'react';
import { dayKey } from '@/lib/dates';
import {
  activityHeatmap, goalToday, levelFor, streakStatus, weekActivity, type GoalStatus, type HeatCell, type LevelInfo, type StreakStatus, type WeekDay,
} from '@/lib/gamification';
import { badgeContext, badgeShelf, questsToday, useGame, type BadgeShelfGroup, type QuestToday } from './game';
import { useProfile } from './profile';
import { badgeBand, estimateBands, useProgress, type BandEstimates } from './progress';
import { srsSummary, useSrs, type SrsSummary } from './srs';

/** Today's day key, kept fresh across midnight and when the tab comes back into view. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    const check = () => setToday((current) => (current === dayKey() ? current : dayKey()));
    const timer = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}

/** Level, title and progress towards the next level. */
export function useLevel(): LevelInfo {
  const xp = useGame((s) => s.xp);
  return useMemo(() => levelFor(xp), [xp]);
}

/** The streak as it should be displayed today (0 once it is lost). */
export function useStreak(): StreakStatus {
  const streak = useGame((s) => s.streak);
  const today = useToday();
  return useMemo(() => streakStatus(streak, today), [streak, today]);
}

/** Progress towards today's practice goal. */
export function useGoal(): GoalStatus {
  const days = useGame((s) => s.days);
  const minutes = useProfile((s) => s.profile.dailyGoalMin);
  const today = useToday();
  return useMemo(() => goalToday(days, minutes, today), [days, minutes, today]);
}

/** This week, Monday to Sunday. */
export function useWeek(): WeekDay[] {
  const days = useGame((s) => s.days);
  const today = useToday();
  return useMemo(() => weekActivity(days, today), [days, today]);
}

/** Today's three quests with live progress. */
export function useQuests(): QuestToday[] {
  const tally = useGame((s) => s.today);
  const module = useProfile((s) => s.profile.module);
  const today = useToday();
  return useMemo(() => questsToday({ today: tally }, module, today), [tally, module, today]);
}

/** Estimated bands from recent practice, with the placement test filling skills not practised yet (see `fromPlacement`). */
export function useBands(): BandEstimates {
  const attempts = useProgress((s) => s.attempts);
  const module = useProfile((s) => s.profile.module);
  const placement = useProfile((s) => s.profile.placement.bands);
  return useMemo(() => estimateBands(attempts, module, placement), [attempts, module, placement]);
}

/** The current time, refreshed every `intervalMs` (a minute by default) and when the tab comes back into view. */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, Math.max(1000, intervalMs));
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [intervalMs]);
  return now;
}

/** Flashcard totals across all decks, including how many are due now (re-checked every minute). */
export function useSrsSummary(): SrsSummary {
  const cards = useSrs((s) => s.cards);
  const now = useNow();
  const { total, learning, review, mastered, due } = useMemo(() => srsSummary(cards, now), [cards, now]);
  // Keyed on the numbers, so the minute tick hands out the same object (and memoised children stay put) until one changes.
  return useMemo(() => ({ total, learning, review, mastered, due }), [total, learning, review, mastered, due]);
}

/** A practice calendar of the last `weeks` weeks for a heatmap (see `activityHeatmap`). */
export function useHeatmap(weeks = 12): HeatCell[][] {
  const days = useGame((s) => s.days);
  const minutes = useProfile((s) => s.profile.dailyGoalMin);
  const today = useToday();
  return useMemo(() => activityHeatmap(days, weeks, today, minutes), [days, weeks, today, minutes]);
}

/** Every badge, grouped, with earned dates and progress, for the achievements screen. */
export function useBadgeShelf(): BadgeShelfGroup[] {
  const game = useGame((s) => s);
  const attempts = useProgress((s) => s.attempts);
  const module = useProfile((s) => s.profile.module);
  const today = useToday();
  return useMemo(() => badgeShelf(game.badges, badgeContext(game, { band: badgeBand(attempts, module), today })), [game, attempts, module, today]);
}
