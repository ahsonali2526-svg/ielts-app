import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAll } from './backup';
import { celebrate, onCelebrate, useCelebration, type CelebrationEvent } from './celebrate';
import { useGame } from './game';
import { useBadgeShelf, useBands, useGoal, useHeatmap, useLevel, useNow, useQuests, useSrsSummary, useStreak, useToday, useWeek } from './hooks';
import { useProfile } from './profile';
import { useProgress } from './progress';
import { useSrs } from './srs';
import * as store from './index';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 10, 27, 10, 0));
  resetAll();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('celebration bus', () => {
  it('delivers events with an id and a time, and stops after unsubscribing', () => {
    const seen: CelebrationEvent[] = [];
    const stop = onCelebrate((e) => seen.push(e));
    const sent = celebrate({ type: 'perfect', title: 'Perfect score', custom: 42 });
    expect(seen).toEqual([sent]);
    expect(sent).toMatchObject({ type: 'perfect', title: 'Perfect score', custom: 42, at: new Date(2026, 10, 27, 10, 0).getTime() });
    const second = celebrate({ type: 'xp', amount: 10 });
    expect(second.id).not.toBe(sent.id);
    stop();
    celebrate({ type: 'goal' });
    expect(seen).toHaveLength(2);
  });

  it('keeps going when a listener throws', () => {
    const seen: string[] = [];
    const stopBad = onCelebrate(() => {
      throw new Error('overlay crashed');
    });
    const stopGood = onCelebrate((e) => seen.push(e.type));
    expect(() => celebrate({ type: 'level', level: 2 })).not.toThrow();
    expect(seen).toEqual(['level']);
    stopBad();
    stopGood();
  });

  it('subscribes a component for its lifetime and always calls the latest listener', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ listener }) => useCelebration(listener), { initialProps: { listener: first } });
    act(() => void celebrate({ type: 'xp', amount: 5 }));
    expect(first).toHaveBeenCalledTimes(1);
    rerender({ listener: second });
    act(() => void celebrate({ type: 'xp', amount: 6 }));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(expect.objectContaining({ amount: 6 }));
    unmount();
    celebrate({ type: 'xp', amount: 7 });
    expect(second).toHaveBeenCalledTimes(1);
  });
});

describe('derived hooks', () => {
  it('follow the stores', () => {
    useProfile.getState().updateProfile({ dailyGoalMin: 10 });
    const { result } = renderHook(() => ({ level: useLevel(), streak: useStreak(), goal: useGoal(), week: useWeek(), quests: useQuests(), bands: useBands(), srs: useSrsSummary(), today: useToday() }));
    expect(result.current.today).toBe('2026-11-27');
    expect(result.current.level).toMatchObject({ level: 1, title: 'Ground Crew', progress: 0 });
    expect(result.current.streak).toEqual({ count: 0, doneToday: false, atRisk: false, freezes: 1 });
    expect(result.current.goal).toEqual({ seconds: 0, target: 600, pct: 0, done: false });
    expect(result.current.week).toHaveLength(7);
    expect(result.current.week.some((d) => d.active)).toBe(false);
    expect(result.current.quests).toHaveLength(3);
    expect(result.current.bands.overall).toBeNull();
    expect(result.current.srs).toEqual({ total: 0, learning: 0, review: 0, mastered: 0, due: 0 });

    act(() => {
      useProgress.getState().recordAttempt({ kind: 'listening', refId: 't01-p1', title: 'Part 1', seconds: 660, correct: 9, total: 10 });
      useSrs.getState().grade('core/analyse', 'again');
    });
    expect(result.current.level.progress).toBeGreaterThan(0);
    expect(result.current.streak).toMatchObject({ count: 1, doneToday: true });
    expect(result.current.goal).toMatchObject({ seconds: 660, pct: 1, done: true });
    expect(result.current.week.filter((d) => d.active).map((d) => d.label)).toEqual(['Fri']);
    expect(result.current.bands.listening).toBe(8);
    expect(result.current.srs).toMatchObject({ total: 1, learning: 1 });
    expect(result.current.quests.map((q) => q.quest.id)).toEqual(store.questsToday(useGame.getState(), 'academic', '2026-11-27').map((q) => q.quest.id));
  });

  it('keeps the same result object while nothing changes', () => {
    const { result, rerender } = renderHook(() => ({ level: useLevel(), quests: useQuests(), goal: useGoal() }));
    const before = result.current;
    rerender();
    expect(result.current.level).toBe(before.level);
    expect(result.current.quests).toBe(before.quests);
    expect(result.current.goal).toBe(before.goal);
  });

  it('notices midnight', () => {
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe('2026-11-27');
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 28, 0, 0, 30));
      vi.advanceTimersByTime(61_000);
    });
    expect(result.current).toBe('2026-11-28');
  });

  it('notices when a flashcard in a 10 minute step comes due, without new objects in between', () => {
    act(() => void useSrs.getState().grade('core/analyse', 'hard')); // due in 10 minutes
    const { result } = renderHook(() => ({ srs: useSrsSummary(), now: useNow() }));
    const first = result.current.srs;
    expect(first.due).toBe(0);
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 27, 10, 4));
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current.now).toBe(new Date(2026, 10, 27, 10, 5).getTime());
    expect(result.current.srs).toBe(first); // same numbers: same object
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 27, 10, 10));
      vi.advanceTimersByTime(60_000);
    });
    expect(result.current.srs.due).toBe(1);
  });

  it('builds the heatmap and the badge shelf from the stores', () => {
    const { result } = renderHook(() => ({ heat: useHeatmap(4), shelf: useBadgeShelf() }));
    expect(result.current.heat).toHaveLength(4);
    expect(result.current.heat.flat().every((c) => c.level === 0)).toBe(true);
    expect(result.current.shelf.every((g) => g.earned === 0)).toBe(true);
    act(() => void useProgress.getState().recordAttempt({ kind: 'reading', refId: 'r1', title: 'R', seconds: 1300, correct: 3, total: 10 }));
    expect(result.current.heat[3]?.find((c) => c.isToday)?.level).toBe(4); // 1300 s is over twice the 10 minute goal
    expect(result.current.shelf.find((g) => g.group === 'start')?.earned).toBe(1);
  });

  it('shows a lost streak as 0 before the next activity resets it', () => {
    act(() => useGame.setState({ streak: { current: 9, best: 9, lastDay: '2026-11-20', freezes: 1 } }));
    const { result } = renderHook(() => useStreak());
    expect(result.current.count).toBe(0);
    expect(useGame.getState().streak.current).toBe(9);
  });
});

describe('barrel', () => {
  it('exports the contract', () => {
    for (const name of [
      'useProfile', 'useProgress', 'useGame', 'useSrs', 'celebrate', 'useCelebration', 'onCelebrate', 'exportAll', 'importAll', 'resetAll', 'skillStats',
      'estimateBands', 'recentAttempts', 'continueSuggestions', 'dueKeys', 'deckStats', 'questsToday', 'earnedBadges', 'useLevel', 'useQuests',
      'badgeShelf', 'closestBadges', 'findAttempt', 'mistakeSummary', 'skillGaps', 'focusSkill', 'writingTask', 'catalogueItem', 'itemTitle', 'useNow',
      'useHeatmap', 'useBadgeShelf',
    ] as const) {
      expect(typeof store[name]).toBe('function');
    }
  });
});
