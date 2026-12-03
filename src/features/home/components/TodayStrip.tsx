/**
 * Today at a glance: the daily goal ring, the streak with this week's dots, and the level with XP to the next one.
 */
import { Check } from 'lucide-react';
import { LevelEmblem, StreakFlame, XpGem } from '@/graphics/art';
import { useGoal, useLevel, useStreak, useWeek, useGame } from '@/store';
import { Card, ProgressBar, ProgressRing, cx } from '@/ui';
import type { WeekDay } from '@/lib/gamification';

const CELL = 'flex min-w-0 flex-col items-center gap-2 px-1.5 py-4 text-center sm:flex-row sm:gap-4 sm:px-5 sm:py-5 sm:text-left';

export function TodayStrip() {
  const goal = useGoal();
  const streak = useStreak();
  const week = useWeek();
  const level = useLevel();
  const xp = useGame((s) => s.xp);

  const minutes = Math.floor(goal.seconds / 60);
  const target = Math.round(goal.target / 60);
  const toNext = level.next === null ? 0 : Math.max(0, level.next - xp);

  return (
    <Card padding="none" as="section" aria-label="Today" className="grid grid-cols-3 divide-x divide-line">
      <div className={CELL}>
        <ProgressRing value={goal.seconds} max={goal.target} size={60} thickness={7} tone={goal.done ? 'good' : 'brand'} label="Daily goal">
          <GoalCentre done={goal.done} minutes={minutes} />
        </ProgressRing>
        <div className="min-w-0">
          <p className="font-display text-[0.9375rem] font-extrabold text-ink sm:text-base">Daily goal</p>
          <p className="tabular text-[0.8125rem] text-muted sm:text-sm">{goal.done ? 'Done for today' : `${minutes} of ${target} min`}</p>
        </div>
      </div>

      <div className={CELL}>
        <StreakFlame days={streak.count} active={streak.doneToday} size={56} className="shrink-0" />
        <div className="min-w-0">
          <p className="font-display text-[0.9375rem] font-extrabold text-ink sm:text-base">
            {streak.count > 0 ? `${streak.count}-day streak` : 'Streak'}
          </p>
          <WeekDots week={week} />
        </div>
      </div>

      <div className={CELL}>
        <LevelEmblem level={level.level} size={56} className="shrink-0" />
        <div className="w-full min-w-0">
          <p className="font-display text-[0.9375rem] font-extrabold text-ink sm:text-base">
            Level {level.level}
            <span className="max-sm:hidden"> · {level.title}</span>
          </p>
          <ProgressBar value={level.progress} max={1} size="sm" tone="gold" glow aria-label={`Progress to level ${level.level + 1}`} className="mt-1.5" />
          <p className="tabular mt-1 inline-flex items-center gap-1 text-[0.8125rem] text-muted">
            <XpGem size={14} />
            {level.next === null ? `${xp.toLocaleString('en-GB')} XP` : `${toNext.toLocaleString('en-GB')} XP to go`}
          </p>
        </div>
      </div>
    </Card>
  );
}

function GoalCentre({ done, minutes }: { done: boolean; minutes: number }) {
  if (done) return <Check aria-hidden="true" className="size-7 text-good animate-pop" strokeWidth={3} />;
  return (
    <span className="flex flex-col items-center leading-none">
      <span className="tabular font-display text-xl font-extrabold text-ink">{minutes}</span>
      <span className="mt-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-muted">min</span>
    </span>
  );
}

/** Monday to Sunday: filled for days with practice, ringed for today, faint for days still to come. */
function WeekDots({ week }: { week: WeekDay[] }) {
  const active = week.filter((d) => d.active).length;
  return (
    <div className="mt-1.5">
      <ol className="flex justify-center gap-1 sm:justify-start sm:gap-1.5" aria-label={`Practised on ${active} of 7 days this week`}>
        {week.map((d) => (
          <li key={d.day} className="flex flex-col items-center gap-1">
            <span
              title={d.label}
              className={cx(
                'block size-2.5 rounded-full sm:size-3',
                d.active ? 'bg-linear-to-br from-gold to-flame' : d.isFuture ? 'bg-surface-3' : 'border-2 border-line-strong',
                d.isToday && 'ring-2 ring-brand/60 ring-offset-2 ring-offset-surface',
              )}
            />
            <span aria-hidden="true" className={cx('hidden text-[0.6875rem] font-bold sm:block', d.isToday ? 'text-brand-ink' : 'text-faint')}>
              {d.label.slice(0, 1)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
