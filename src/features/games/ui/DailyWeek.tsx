/** Seven day ticks for the daily challenge: a check on played days, a ring on today. */
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { dayKey, formatDate, weekdayLabel } from '@/lib/dates';
import { useProgress } from '@/store';
import { cx } from '@/ui';
import { dailyDays, dailyStreak, weekTicks } from '../logic/daily';

/** Days played and the current daily streak, from the progress store. */
export function useDailyHistory(today: string) {
  const attempts = useProgress((s) => s.attempts);
  return useMemo(() => {
    const days = dailyDays(attempts, dayKey);
    return { days, streak: dailyStreak(days, today), ticks: weekTicks(days, today), doneToday: days.has(today) };
  }, [attempts, today]);
}

export function DailyWeek({ today, onGradient = false }: { today: string; onGradient?: boolean }) {
  const { ticks } = useDailyHistory(today);
  return (
    <ol className="flex items-center gap-1.5 sm:gap-2" aria-label="Daily challenge, last 7 days">
      {ticks.map((t) => (
        <li key={t.day} className="flex w-9 flex-col items-center gap-1 sm:w-10">
          <span
            className={cx(
              'grid size-8 place-items-center rounded-full border-2 text-xs font-bold transition-colors sm:size-9',
              t.done
                ? onGradient
                  ? 'border-transparent bg-surface text-skill'
                  : 'border-good bg-good text-white'
                : onGradient
                  ? 'border-current text-white/70'
                  : 'border-line-strong text-muted',
              t.today && !t.done && (onGradient ? 'border-dashed text-white' : 'border-skill border-dashed'),
            )}
          >
            {t.done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : weekdayLabel(t.day).slice(0, 1)}
            <span className="sr-only">
              {formatDate(t.day)}: {t.done ? 'played' : t.today ? 'not played yet' : 'missed'}
            </span>
          </span>
          <span className={cx('text-[12px] font-semibold', onGradient ? 'text-white/85' : 'text-muted', t.today && 'underline underline-offset-2')} aria-hidden="true">
            {t.today ? 'Today' : weekdayLabel(t.day)}
          </span>
        </li>
      ))}
    </ol>
  );
}
