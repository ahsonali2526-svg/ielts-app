/** History tab: filter attempts by skill and group them by local day, newest first. Pure. */
import { addDays, dayKey, formatDate, weekdayLabel } from '@/lib/dates';
import { ACTIVITY_KINDS, isActivityKind, type ActivityKind } from '@/lib/gamification';
import type { Attempt } from '@/store';

export type KindFilter = ActivityKind | 'all';

/** Read a `?skill=` value; anything unknown means every skill. */
export function parseKind(value: string | null | undefined): KindFilter {
  return isActivityKind(value) ? value : 'all';
}

export function filterAttempts(attempts: readonly Attempt[], kind: KindFilter): Attempt[] {
  return kind === 'all' ? [...attempts] : attempts.filter((a) => a.kind === kind);
}

/** Kinds that have attempts, in the app's usual skill order, with how many each has. */
export function kindCounts(attempts: readonly { kind: ActivityKind }[]): { kind: ActivityKind; count: number }[] {
  const counts = new Map<ActivityKind, number>();
  for (const a of attempts) counts.set(a.kind, (counts.get(a.kind) ?? 0) + 1);
  return ACTIVITY_KINDS.filter((kind) => (counts.get(kind) ?? 0) > 0).map((kind) => ({ kind, count: counts.get(kind) ?? 0 }));
}

export interface Totals {
  count: number;
  seconds: number;
  xp: number;
}

export function totals(attempts: readonly Attempt[]): Totals {
  let seconds = 0;
  let xp = 0;
  for (const a of attempts) {
    seconds += Number.isFinite(a.seconds) ? Math.max(0, a.seconds) : 0;
    xp += Number.isFinite(a.xp) ? Math.max(0, a.xp) : 0;
  }
  return { count: attempts.length, seconds, xp };
}

/** "Today", "Yesterday", "Mon 23 Nov", or "14 Mar 2025" for another year. */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  if (day.slice(0, 4) !== today.slice(0, 4)) return formatDate(day, 'long').replace(/ (\w{3})\w* /, ' $1 ');
  return `${weekdayLabel(day)} ${formatDate(day, 'short')}`;
}

export interface DayGroup extends Totals {
  day: string;
  label: string;
  attempts: Attempt[];
}

/** Consecutive attempts on the same local day become one group; the input order (newest first) is kept. */
export function groupByDay(attempts: readonly Attempt[], today: string = dayKey()): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const a of attempts) {
    const day = dayKey(a.at);
    let group = groups[groups.length - 1];
    if (!group || group.day !== day) {
      group = { day, label: dayLabel(day, today), attempts: [], count: 0, seconds: 0, xp: 0 };
      groups.push(group);
    }
    group.attempts.push(a);
  }
  return groups.map((g) => ({ ...g, ...totals(g.attempts) }));
}
