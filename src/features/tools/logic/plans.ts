/**
 * Study-plan rules: which plan suits the days left, where the learner is in a running plan, and how much of it is
 * ticked off. Plan state lives in the progress store's `done` map (so backups carry it):
 *   plan/<planId>                    when the plan was started (the latest start is the active plan)
 *   plan/<planId>/<label>/<index>    a task ticked off ("plan/plan-7-day-crash/Day 1/0")
 */
import type { StudyPlan, StudyPlanEntry } from '@/content';
import { addDays, dayKey, daysBetween } from '@/lib/dates';

export type PlanUnit = 'day' | 'week';
type PlanShape = Pick<StudyPlan, 'days' | 'schedule'>;
type Done = Readonly<Record<string, number>>;

export const startKey = (planId: string) => `plan/${planId}`;
export const taskKey = (planId: string, label: string, index: number) => `plan/${planId}/${label}/${index}`;

/** Day plans list every day ("Day 1"); week plans list templates ("Week 3") to spread over seven days. */
export function planUnit(plan: PlanShape): PlanUnit {
  const first = plan.schedule[0]?.label ?? '';
  if (/^week\b/i.test(first)) return 'week';
  if (/^day\b/i.test(first)) return 'day';
  return plan.schedule.length >= plan.days ? 'day' : 'week';
}

/* ------------------------------------------------------------------ choosing a plan */

export type PlanFit = 'recommended' | 'fits' | 'too-long' | 'unknown';

export interface PlanAdvice {
  recommendedId: string | null;
  fit: Record<string, PlanFit>;
}

/**
 * The longest plan that still ends before the test is the pick (more time, more gain). When even the shortest is
 * too long, it is still the pick: the learner does as many of its days as they can. No date, no pick.
 */
export function recommendPlan(entries: readonly Pick<StudyPlanEntry, 'id' | 'days' | 'minutesPerDay'>[], daysLeft: number | null): PlanAdvice {
  const fit: Record<string, PlanFit> = {};
  if (daysLeft === null || !Number.isFinite(daysLeft) || entries.length === 0) {
    for (const e of entries) fit[e.id] = 'unknown';
    return { recommendedId: null, fit };
  }
  const fitting = entries.filter((e) => e.days <= daysLeft);
  const byLength = (a: Pick<StudyPlanEntry, 'days' | 'minutesPerDay'>, b: Pick<StudyPlanEntry, 'days' | 'minutesPerDay'>) =>
    b.days - a.days || b.minutesPerDay - a.minutesPerDay;
  const pick = fitting.length > 0 ? [...fitting].sort(byLength)[0] : [...entries].sort((a, b) => a.days - b.days)[0];
  for (const e of entries) fit[e.id] = e.id === pick?.id ? 'recommended' : e.days <= daysLeft ? 'fits' : 'too-long';
  return { recommendedId: pick?.id ?? null, fit };
}

/** Plans shortest first, then by minutes a day. */
export function sortPlans<T extends Pick<StudyPlanEntry, 'days' | 'minutesPerDay'>>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.days - b.days || a.minutesPerDay - b.minutesPerDay);
}

/** The plan started most recently (only plans that still exist count), with its start day. */
export function activePlan(done: Done, planIds: readonly string[]): { id: string; startedAt: number; startDay: string } | null {
  let best: { id: string; startedAt: number } | null = null;
  for (const id of planIds) {
    const at = done[startKey(id)];
    if (typeof at === 'number' && Number.isFinite(at) && (!best || at > best.startedAt)) best = { id, startedAt: at };
  }
  return best ? { ...best, startDay: dayKey(best.startedAt) } : null;
}

/* ------------------------------------------------------------------ where am I */

export interface PlanPosition {
  /** Days since the start (0 on the first day). Never negative. */
  dayIndex: number;
  /** Schedule entry for today (clamped to the last one). */
  unitIndex: number;
  /** 1-based day number shown to the learner, capped at the plan length. */
  dayNumber: number;
  /** The plan's last day has passed. */
  finished: boolean;
  endDay: string;
}

export function planPosition(plan: PlanShape, startDay: string, today: string = dayKey()): PlanPosition {
  const dayIndex = Math.max(0, daysBetween(startDay, today));
  const unit = planUnit(plan);
  const last = Math.max(0, plan.schedule.length - 1);
  const unitIndex = Math.min(last, unit === 'week' ? Math.floor(dayIndex / 7) : dayIndex);
  return {
    dayIndex,
    unitIndex,
    dayNumber: Math.min(plan.days, dayIndex + 1),
    finished: dayIndex >= plan.days,
    endDay: addDays(startDay, Math.max(0, plan.days - 1)),
  };
}

/* ------------------------------------------------------------------ progress */

export interface UnitProgress {
  index: number;
  label: string;
  done: number;
  total: number;
  minutes: number;
}

export interface PlanProgress {
  done: number;
  total: number;
  /** 0..1 */
  pct: number;
  units: UnitProgress[];
}

export function planProgress(plan: Pick<StudyPlan, 'id' | 'schedule'>, done: Done): PlanProgress {
  let doneCount = 0;
  let total = 0;
  const units = plan.schedule.map((unit, index) => {
    const ticked = unit.tasks.filter((_, i) => done[taskKey(plan.id, unit.label, i)] !== undefined).length;
    doneCount += ticked;
    total += unit.tasks.length;
    return { index, label: unit.label, done: ticked, total: unit.tasks.length, minutes: unit.tasks.reduce((sum, t) => sum + t.minutes, 0) };
  });
  return { done: doneCount, total, pct: total > 0 ? doneCount / total : 0, units };
}

/** Unticked tasks in schedule entries before `unitIndex` (for a gentle "catch up" note). */
export function tasksBehind(progress: PlanProgress, unitIndex: number): number {
  return progress.units.slice(0, Math.max(0, unitIndex)).reduce((sum, u) => sum + (u.total - u.done), 0);
}

export interface WeekGroup {
  label: string;
  /** Indexes into plan.schedule. */
  units: number[];
}

/** Day plans grouped into weeks of seven; week plans are already weeks. */
export function weekGroups(plan: PlanShape): WeekGroup[] {
  if (planUnit(plan) === 'week') return plan.schedule.map((unit, i) => ({ label: unit.label, units: [i] }));
  const groups: WeekGroup[] = [];
  plan.schedule.forEach((_, i) => {
    const w = Math.floor(i / 7);
    const group = groups[w] ?? (groups[w] = { label: `Week ${w + 1}`, units: [] });
    group.units.push(i);
  });
  return groups;
}

/** Total hours of the whole plan, rounded to a whole hour (at least 1). */
export function planHours(entry: Pick<StudyPlanEntry, 'days' | 'minutesPerDay'>): number {
  return Math.max(1, Math.round((entry.days * entry.minutesPerDay) / 60));
}
