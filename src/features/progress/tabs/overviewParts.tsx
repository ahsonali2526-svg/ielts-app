/** Overview building blocks: level, streak, this week, headline counters and the first goals for a new learner. */
import { ArrowRight, BookOpenCheck, Check, CircleHelp, Clock, Mountain, PenLine, Snowflake, Trophy } from 'lucide-react';
import { LevelEmblem, Mascot, StreakFlame, XpGem } from '@/graphics/art';
import { LEVELS } from '@/lib/gamification';
import { useGame, useLevel, useStreak } from '@/store';
import { Button, Card, ProgressBar, Stat, cx } from '@/ui';
import { formatCount } from '../logic/format';
import type { FirstGoal, Headline, WeekStudy } from '../logic/overview';
import { Panel } from '../parts';

export function LevelCard() {
  const level = useLevel();
  const xp = useGame((s) => s.xp);
  const toNext = level.next === null ? 0 : Math.max(0, level.next - xp);
  const nextTitle = LEVELS.find((l) => l.level === level.level + 1)?.title ?? null;
  return (
    <Panel title="Level" aside={<span className="inline-flex items-center gap-1 text-sm font-semibold text-muted"><Mountain aria-hidden="true" className="size-4" />{formatCount(level.altitude)} m</span>} className="h-full">
      <div className="flex items-center gap-4">
        <LevelEmblem level={level.level} size={76} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl font-extrabold tracking-tight text-ink">Level {level.level}</p>
          <p className="truncate font-semibold text-muted">{level.title}</p>
        </div>
      </div>
      <div>
        <ProgressBar value={level.progress} max={1} tone="gold" glow aria-label={`Progress to level ${level.level + 1}`} />
        <p className="tabular mt-2 flex items-center justify-between gap-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1 font-semibold text-ink"><XpGem size={16} />{formatCount(xp)} XP</span>
          <span>{level.next === null ? 'Top level reached' : `${formatCount(toNext)} XP to level ${level.level + 1}`}</span>
        </p>
      </div>
      {nextTitle ? (
        <p className="mt-auto rounded-2xl bg-surface-2 px-3 py-2.5 text-sm text-muted">
          Next stop: <strong className="text-ink">{nextTitle}</strong>
        </p>
      ) : null}
    </Panel>
  );
}

export function StreakCard() {
  const streak = useStreak();
  const best = useGame((s) => s.streak.best);
  const message = streak.doneToday ? 'Done for today. See you tomorrow!' : streak.atRisk ? 'Practise today to keep it alive.' : streak.count === 0 ? 'One activity today starts a new streak.' : 'Keep going!';
  return (
    <Panel title="Streak" className="h-full">
      <div className="flex items-center gap-4">
        <StreakFlame days={streak.count} active={streak.doneToday} size={76} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl font-extrabold tracking-tight text-ink">{streak.count === 1 ? '1 day' : `${formatCount(streak.count)} days`}</p>
          <p className={cx('font-semibold', streak.atRisk ? 'text-warn-ink' : 'text-muted')}>{message}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-muted"><Trophy aria-hidden="true" className="size-4 text-gold" />Best</dt>
          <dd className="tabular font-display text-lg font-extrabold text-ink">{best === 1 ? '1 day' : `${formatCount(best)} days`}</dd>
        </div>
        <div className="rounded-2xl bg-surface-2 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-muted"><Snowflake aria-hidden="true" className="size-4 text-info" />Freezes</dt>
          <dd className="flex items-center gap-1 font-display text-lg font-extrabold text-ink">
            <span className="tabular">{streak.freezes}</span>
            <span className="sr-only">of 2</span>
            <span aria-hidden="true" className="ml-1 flex gap-0.5">
              {[0, 1].map((i) => <Snowflake key={i} className={cx('size-4', i < streak.freezes ? 'text-info' : 'text-faint opacity-50')} />)}
            </span>
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

export function WeekCard({ study, dailyGoalMin }: { study: WeekStudy; dailyGoalMin: number }) {
  return (
    <Panel title="This week" aside={<span className="tabular text-sm font-semibold text-muted">{formatCount(study.minutes)} of {formatCount(study.goal)} min</span>} className="h-full">
      <div className="relative h-32" role="img" aria-label={`${study.minutes} minutes this week out of a goal of ${study.goal}. Goal met on ${study.goalDays} days.`}>
        <div aria-hidden="true" className="absolute inset-x-0 top-[calc(50%-0.75rem)] border-t-2 border-dashed border-gold/70" />
        <ol aria-hidden="true" className="absolute inset-0 grid grid-cols-7 gap-1.5">
          {study.bars.map((b, i) => (
            <li key={b.day} className="flex flex-col items-center justify-end gap-1">
              <div className="flex h-[calc(100%-1.5rem)] w-full max-w-9 items-end">
                <div
                  className={cx(
                    'w-full origin-bottom animate-rise rounded-t-lg rounded-b-sm',
                    b.met ? 'bg-linear-to-t from-brand to-gold' : b.active ? 'bg-brand/70' : b.isFuture ? 'bg-surface-3/60' : 'bg-surface-3',
                  )}
                  style={{ height: `${Math.max(b.active ? 8 : 4, b.height * 100)}%`, animationDelay: `${i * 40}ms` }}
                  title={`${b.label}: ${b.minutes} min`}
                />
              </div>
              <span className={cx('text-xs font-bold', b.isToday ? 'text-brand-ink' : 'text-faint')}>{b.label.slice(0, 2)}</span>
            </li>
          ))}
        </ol>
      </div>
      <ProgressBar value={study.pct} max={1} tone={study.pct >= 1 ? 'good' : 'brand'} size="sm" aria-label="Weekly goal" />
      <p className="text-sm text-muted">
        {study.goalDays > 0 ? `Daily goal of ${dailyGoalMin} min (dashed line) met on ${study.goalDays} of 7 days.` : `Bars past the dashed line hit your ${dailyGoalMin} minute daily goal.`}
      </p>
    </Panel>
  );
}

export function Counters({ head }: { head: Headline }) {
  return (
    <section aria-label="All-time totals" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat icon={CircleHelp} tone="brand" label="Questions answered" value={formatCount(head.answers)} hint={head.accuracy === null ? 'Every answer counts' : `${Math.round(head.accuracy * 100)}% right`} />
      <Stat icon={BookOpenCheck} tone="info" label="Words learned" value={formatCount(head.wordsLearned)} hint="From flashcard decks" />
      <Stat icon={PenLine} tone="flame" label="Essays written" value={formatCount(head.essays)} hint={head.wordsWritten > 0 ? `${formatCount(head.wordsWritten)} words` : 'Task 1, Task 2, letters'} />
      <Stat icon={Clock} tone="good" label="Minutes studied" value={formatCount(head.minutes)} hint={head.activeDays === 1 ? 'Over 1 day' : `Over ${formatCount(head.activeDays)} days`} />
    </section>
  );
}

export function FirstGoals({ goals, fresh }: { goals: FirstGoal[]; fresh: boolean }) {
  const done = goals.filter((g) => g.done).length;
  const next = goals.find((g) => !g.done);
  return (
    <Card tone="soft" padding="lg" as="section" aria-labelledby="first-goals" className="relative overflow-hidden">
      <div className="flex flex-col gap-5 md:flex-row md:items-center">
        <div className="flex items-center gap-4 md:w-64 md:shrink-0 md:flex-col md:items-start">
          <Mascot mood={fresh ? 'wave' : 'cheer'} size={96} animated className="shrink-0" />
          <div>
            <h2 id="first-goals" className="font-display text-xl font-extrabold tracking-tight text-ink">{fresh ? 'Hello! Here are your first goals' : 'Your first goals'}</h2>
            <p className="tabular mt-1 text-sm font-semibold text-muted">{done} of {goals.length} done</p>
          </div>
        </div>
        <ol className="grid min-w-0 flex-1 gap-2.5 sm:grid-cols-2">
          {goals.map((g) => (
            <li key={g.id} className={cx('flex items-start gap-3 rounded-2xl border p-3.5', g.done ? 'border-good/40 bg-good-soft' : 'border-line bg-surface')}>
              <span aria-hidden="true" className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full', g.done ? 'animate-pop bg-good text-white' : 'border-2 border-line-strong text-faint')}>
                {g.done ? <Check className="size-4" strokeWidth={3} /> : null}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cx('font-bold', g.done ? 'text-good-ink' : 'text-ink')}>
                  {g.title}
                  <span className="sr-only">{g.done ? ', done' : `, ${g.value} of ${g.target}`}</span>
                </p>
                <p className="text-sm text-muted">{g.hint}</p>
                {!g.done && g.target > 1 ? <ProgressBar value={g.value} max={g.target} size="sm" tone="brand" className="mt-2" showValue={`${g.value} of ${g.target}`} aria-label={g.title} /> : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
      {next ? (
        <div className="mt-5 flex justify-end">
          <Button to={next.to} iconRight={ArrowRight} size="lg" className="max-sm:w-full">{fresh ? 'Start my first activity' : 'Keep going'}</Button>
        </div>
      ) : null}
    </Card>
  );
}
