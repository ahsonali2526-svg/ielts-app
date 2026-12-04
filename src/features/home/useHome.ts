/**
 * Store wiring for the dashboard: gathers everything the pure logic needs into one memoised `HomeCtx`, plus the
 * resolved theme (the hero sky changes with it).
 */
import { useEffect, useMemo, useState } from 'react';
import { manifest } from '@/content';
import { dayKey } from '@/lib/dates';
import { bandTrend, estimateBands, takenPlacement, useBands, useProfile, useProgress, useQuests, useSrs, useSrsSummary, useToday } from '@/store';
import { buildDailyPlan, type DailyPlan } from './logic/dailyPlan';
import { dailyChallengeStatus, heroBand, type DailyChallengeStatus } from './logic/dashboard';
import { projectBand, type Projection } from './logic/projection';
import type { HomeCtx, SrsInfo } from './logic/types';

export type { DailyChallengeStatus };

export function useHomeCtx(): HomeCtx {
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const done = useProgress((s) => s.done);
  const drafts = useProgress((s) => s.drafts);
  const inProgress = useProgress((s) => s.inProgress);
  const module = useProfile((s) => s.profile.module);
  const targetBand = useProfile((s) => s.profile.targetBand);
  const cards = useSrs((s) => s.cards);
  const summary = useSrsSummary();
  const quests = useQuests();
  const bands = useBands();

  const decks = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(cards)) {
      const slash = key.indexOf('/');
      if (slash > 0) ids.add(key.slice(0, slash));
    }
    return ids;
  }, [cards]);

  const srs = useMemo<SrsInfo>(
    () => ({ total: summary.total, learned: summary.review + summary.mastered, due: summary.due, decks }),
    [summary, decks],
  );

  return useMemo(
    () => ({ bank: manifest, module, attempts, best, done, drafts, inProgress, srs, quests, bands, targetBand }),
    [module, attempts, best, done, drafts, inProgress, srs, quests, bands, targetBand],
  );
}

/** Today's plan, rebuilt when the learner's results, goal, test date or the day change. */
export function useDailyPlan(ctx: HomeCtx): DailyPlan {
  const today = useToday();
  const testDate = useProfile((s) => s.profile.testDate);
  const dailyGoalMin = useProfile((s) => s.profile.dailyGoalMin);
  const record = useProfile((s) => s.profile.placement);
  const mistakes = useProgress((s) => s.mistakes);
  return useMemo(
    () => buildDailyPlan({ ...ctx, today, testDate, dailyGoalMin, mistakes, placement: takenPlacement(record)?.bands ?? null }),
    [ctx, today, testDate, dailyGoalMin, mistakes, record],
  );
}

/**
 * The band projected for test day, or null without a date or enough results. Practice only: placement bands are
 * neither trend points nor part of the starting estimate.
 */
export function useProjection(ctx: HomeCtx): Projection | null {
  const today = useToday();
  const testDate = useProfile((s) => s.profile.testDate);
  return useMemo(() => {
    const series = (['listening', 'reading', 'writing', 'speaking'] as const).map((skill) => bandTrend(ctx.attempts, skill, ctx.module));
    const practice = estimateBands(ctx.attempts, ctx.module);
    return projectBand({ current: heroBand(practice).band, series, testDate, today });
  }, [ctx.attempts, ctx.module, testDate, today]);
}

/** Whether today's daily challenge is done (the first, scored go), and the run of days with one. */
export function useDailyChallenge(attempts: HomeCtx['attempts']): DailyChallengeStatus {
  const today = useToday();
  return useMemo(() => dailyChallengeStatus(attempts, today, dayKey), [attempts, today]);
}

function readDark(): boolean {
  try {
    return document.documentElement.dataset.theme === 'dark';
  } catch {
    return false;
  }
}

/** True while `<html data-theme="dark">` is set (the shell writes it from the theme setting). */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(readDark);
  useEffect(() => {
    setDark(readDark());
    if (typeof MutationObserver === 'undefined') return undefined;
    const observer = new MutationObserver(() => setDark(readDark()));
    try {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch {
      return undefined;
    }
    return () => observer.disconnect();
  }, []);
  return dark;
}
