/** Overview tab: the week strip, headline counters, calendar values, time per skill and first goals. Pure. */
import { lifetimeTotals, type ActivityKind, type DayStat, type WeekDay } from '@/lib/gamification';
import type { BandEstimates, SkillStat } from '@/store';
import { CORE_SKILLS, type CoreSkill } from './skills';

export interface WeekBar {
  day: string;
  label: string;
  minutes: number;
  /** Bar height, 0..1, where 1 is twice the daily goal (so the goal line sits half way up). */
  height: number;
  met: boolean;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface WeekStudy {
  bars: WeekBar[];
  minutes: number;
  /** Weekly goal in minutes: seven daily goals. */
  goal: number;
  /** 0..1, capped. */
  pct: number;
  activeDays: number;
  goalDays: number;
}

const minutesOf = (seconds: number) => Math.round(Math.max(0, Number.isFinite(seconds) ? seconds : 0) / 60);

export function weekStudy(week: readonly WeekDay[], dailyGoalMin: number): WeekStudy {
  const daily = Math.max(1, Number.isFinite(dailyGoalMin) ? dailyGoalMin : 10);
  const bars = week.map((d): WeekBar => {
    const minutes = minutesOf(d.seconds);
    return {
      day: d.day, label: d.label, minutes, height: Math.min(1, minutes / (daily * 2)), met: d.seconds >= daily * 60,
      active: d.active, isToday: d.isToday, isFuture: d.isFuture,
    };
  });
  const minutes = bars.reduce((sum, b) => sum + b.minutes, 0);
  const goal = daily * 7;
  return { bars, minutes, goal, pct: Math.min(1, minutes / goal), activeDays: bars.filter((b) => b.active).length, goalDays: bars.filter((b) => b.met).length };
}

export interface Headline {
  answers: number;
  correct: number;
  /** 0..1, or null before any marked answer. */
  accuracy: number | null;
  wordsLearned: number;
  essays: number;
  wordsWritten: number;
  minutes: number;
  activeDays: number;
}

const pos = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0);

/** All-time figures from the game counters, with study time from the day log (which also counts flashcards). */
export function headline(counters: Readonly<Record<string, number>>, days: Readonly<Record<string, DayStat>>): Headline {
  const life = lifetimeTotals({ ...days });
  const answers = pos(counters.answers);
  const correct = Math.min(answers, pos(counters.correct));
  return {
    answers,
    correct,
    accuracy: answers > 0 ? correct / answers : null,
    wordsLearned: pos(counters['vocab.learned']),
    essays: pos(counters['writing.sets']),
    wordsWritten: pos(counters['writing.words']),
    minutes: minutesOf(Math.max(life.seconds, pos(counters.seconds))),
    activeDays: life.activeDays,
  };
}

/** Minutes per day for the calendar. A day with practice but under a minute (a few flashcards) still shows as 1. */
export function heatDays(days: Readonly<Record<string, DayStat>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [day, stat] of Object.entries(days)) {
    const minutes = minutesOf(stat.seconds);
    if (minutes > 0) out[day] = minutes;
    else if (pos(stat.activities) > 0 || pos(stat.xp) > 0) out[day] = 1;
  }
  return out;
}

/** Minutes per activity kind, most first, kinds with no time left out. */
export function timeBySkill(stats: Readonly<Record<ActivityKind, SkillStat>>): { kind: ActivityKind; minutes: number }[] {
  return (Object.entries(stats) as [ActivityKind, SkillStat][])
    .map(([kind, s]) => ({ kind, minutes: pos(s.minutes) }))
    .filter((row) => row.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

export type GoalId = 'first' | 'goal' | 'skills' | 'streak';

export interface FirstGoal {
  id: GoalId;
  title: string;
  hint: string;
  value: number;
  target: number;
  done: boolean;
  to: string;
}

export interface GoalInput {
  activities: number;
  todayMinutes: number;
  dailyGoalMin: number;
  bands: BandEstimates;
  /** The four skills the learner has finished at least one set in. */
  tried: readonly CoreSkill[];
  bestStreak: number;
  /** Route of the first skill still to try. */
  nextSkillRoute: string;
}

/** Four friendly first goals for a new learner. The list is complete once all four are done. */
export function firstGoals(input: GoalInput): FirstGoal[] {
  const goalMin = Math.max(1, input.dailyGoalMin);
  const tried = CORE_SKILLS.filter((s) => input.tried.includes(s) || input.bands[s] !== null).length;
  const goal = (id: GoalId, title: string, hint: string, value: number, target: number, to: string): FirstGoal => ({
    id, title, hint, value: Math.min(value, target), target, done: value >= target, to,
  });
  return [
    goal('first', 'Finish your first activity', 'Any set, quiz or lesson counts.', pos(input.activities), 1, '/path'),
    goal('goal', `Practise for ${goalMin} minutes in one day`, 'Your daily goal. Change it in Settings.', Math.floor(pos(input.todayMinutes)), goalMin, '/path'),
    goal('skills', 'Try all four skills', 'Each one adds a corner to your skill profile.', tried, 4, input.nextSkillRoute),
    goal('streak', 'Practise 3 days in a row', 'Little and often beats one long session.', pos(input.bestStreak), 3, '/path'),
  ];
}

export interface HeatStats {
  /** Mean minutes over the days with any practice, rounded. */
  avgMinutes: number;
  /** The day with the most minutes (latest wins a tie), or null with no practice. */
  best: { day: string; minutes: number } | null;
  /** Active days in the last 30 days ending `today` (inclusive). */
  last30: number;
}

/** Three small facts shown under the practice calendar. `heat` is `heatDays()` output; `today` a local day key. */
export function heatStats(heat: Readonly<Record<string, number>>, today: string): HeatStats {
  const entries = Object.entries(heat).filter(([, m]) => Number.isFinite(m) && m > 0);
  let best: HeatStats['best'] = null;
  let sum = 0;
  let last30 = 0;
  const t = Date.parse(`${today}T12:00:00Z`);
  for (const [day, minutes] of entries) {
    sum += minutes;
    if (!best || minutes > best.minutes || (minutes === best.minutes && day > best.day)) best = { day, minutes };
    const diff = Math.round((t - Date.parse(`${day}T12:00:00Z`)) / 86_400_000);
    if (diff >= 0 && diff < 30) last30 += 1;
  }
  return { avgMinutes: entries.length ? Math.round(sum / entries.length) : 0, best, last30 };
}
