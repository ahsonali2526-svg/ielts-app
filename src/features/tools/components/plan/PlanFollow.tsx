import { useEffect, useRef, useState } from 'react';
import { CalendarRange, Flag, PartyPopper, Sun } from 'lucide-react';
import type { StudyPlan } from '@/content';
import { Mascot } from '@/graphics/art';
import { addDays, formatDate, weekdayLabel } from '@/lib/dates';
import { celebrate } from '@/store';
import { Badge, Card, ProgressBar, ProgressRing, SectionTitle, Segmented, cx, toast } from '@/ui';
import { planPosition, planProgress, planUnit, tasksBehind, weekGroups, type PlanProgress } from '../../logic/plans';
import { TaskList } from './TaskList';

export interface PlanFollowProps {
  plan: StudyPlan;
  startDay: string;
  done: Readonly<Record<string, number>>;
}

type View = 'day' | 'week';

/** A running plan: today's checklist, progress over the whole plan and the schedule by day or by week. */
export function PlanFollow({ plan, startDay, done }: PlanFollowProps) {
  const pos = planPosition(plan, startDay);
  const progress = planProgress(plan, done);
  const unit = planUnit(plan);
  const [selected, setSelected] = useState(pos.unitIndex);
  const [view, setView] = useState<View>(unit === 'week' ? 'week' : 'day');
  const today = plan.schedule[pos.unitIndex];
  const todayProgress = progress.units[pos.unitIndex];
  const behind = tasksBehind(progress, pos.unitIndex);
  const shown = plan.schedule[selected];
  const allDone = progress.total > 0 && progress.done === progress.total;

  const onTicked = (unitDone: boolean) => {
    if (!unitDone) return;
    const whole = progress.done + 1 >= progress.total;
    if (whole) celebrate({ type: 'perfect', title: 'Plan complete', message: `You finished every task of the ${plan.title}.` });
    else toast.success(`${today?.label ?? 'Today'} done`, { description: 'Lovely work. Nimbus is proud of you.' });
  };

  const dateOf = (index: number) => addDays(startDay, unit === 'week' ? index * 7 : index);

  return (
    <div className="flex flex-col gap-8">
      <Card padding="lg" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:gap-5">
        <ProgressRing value={progress.pct * 100} size={96} label="Whole plan">
          <span className="font-display text-2xl font-extrabold tabular text-ink">{Math.round(progress.pct * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="skill" icon={CalendarRange}>
              {pos.finished ? 'Plan finished' : `Day ${pos.dayNumber} of ${plan.days}`}
            </Badge>
            <Badge tone="neutral">Ends {formatDate(pos.endDay, 'long')}</Badge>
          </div>
          <h2 className="mt-2 font-display text-xl font-extrabold tracking-tight text-ink">{plan.title}</h2>
          <ProgressBar className="mt-3" value={progress.done} max={Math.max(1, progress.total)} showValue={`${progress.done} of ${progress.total} tasks`} label="Tasks done" glow />
        </div>
      </Card>

      {allDone ? (
        <Card tone="skill" padding="lg" className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <Mascot mood="proud" size={112} animated />
          <div>
            <p className="flex items-center justify-center gap-2 font-display text-xl font-extrabold text-ink sm:justify-start">
              <PartyPopper aria-hidden="true" className="size-5 text-skill-ink" /> Every task done
            </p>
            <p className="mt-1 text-muted">You worked through the whole plan. Keep the habit with a little practice each day until the test.</p>
          </div>
        </Card>
      ) : today ? (
        <section aria-labelledby="plan-today">
          <SectionTitle
            icon={pos.finished ? Flag : Sun}
            title={<span id="plan-today">{pos.finished ? 'Last day of the plan' : unit === 'week' ? `This week: ${today.label}` : `Today: ${today.label}`}</span>}
            subtitle={todayProgress ? `${todayProgress.done} of ${todayProgress.total} done · about ${todayProgress.minutes} min` : undefined}
          />
          <p className="mb-4 max-w-3xl text-pretty text-[0.9375rem] leading-relaxed text-muted">{today.focus}</p>
          {behind > 0 ? (
            <p className="mb-4 rounded-2xl bg-warn-soft px-4 py-2.5 text-sm font-semibold text-warn-ink">
              {behind} {behind === 1 ? 'task' : 'tasks'} from earlier days still open. Catch up when you can, or carry on from here.
            </p>
          ) : null}
          <TaskList planId={plan.id} unit={today} done={done} onTicked={onTicked} />
        </section>
      ) : null}

      <section aria-labelledby="plan-schedule">
        <SectionTitle
          title={<span id="plan-schedule">The whole schedule</span>}
          action={
            unit === 'day' ? (
              <Segmented<View> size="sm" label="Show by" value={view} onChange={setView} options={[{ value: 'day', label: 'By day' }, { value: 'week', label: 'By week' }]} />
            ) : undefined
          }
        />
        {view === 'week' ? (
          <WeekGrid plan={plan} progress={progress} today={pos.unitIndex} selected={selected} onSelect={setSelected} dateOf={dateOf} />
        ) : (
          <DayStrip progress={progress} today={pos.unitIndex} selected={selected} onSelect={setSelected} dateOf={dateOf} />
        )}
        {shown && (allDone || selected !== pos.unitIndex) ? (
          <Card padding="lg" className="mt-4">
            <p className="text-sm font-semibold text-muted">{unit === 'day' ? `${weekdayLabel(dateOf(selected))} ${formatDate(dateOf(selected))}` : `From ${formatDate(dateOf(selected))}`}</p>
            <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{shown.label}</h3>
            <p className="mt-1 mb-4 text-pretty text-[0.9375rem] leading-relaxed text-muted">{shown.focus}</p>
            <TaskList planId={plan.id} unit={shown} done={done} />
          </Card>
        ) : (
          <p className="mt-3 text-sm text-muted">{unit === 'day' ? 'Pick a day to see its tasks.' : 'Pick a week to see its tasks.'} Today’s are at the top.</p>
        )}
      </section>
    </div>
  );
}

interface StripProps {
  progress: PlanProgress;
  today: number;
  selected: number;
  onSelect: (index: number) => void;
  dateOf: (index: number) => string;
}

function unitTone(done: number, total: number) {
  if (total > 0 && done === total) return 'border-good/40 bg-good-soft text-good-ink';
  if (done > 0) return 'border-skill/30 bg-skill-soft text-skill-ink';
  return 'border-line bg-surface text-ink';
}

/** Day chips: a horizontal strip on phones, a wrapping grid on desktop. */
function DayStrip({ progress, today, selected, onSelect, dateOf }: StripProps) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  // On phones the strip scrolls sideways: start with today in view, not Day 1 (scrolls the strip only, never the page).
  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>('[data-today]');
    if (!strip || !chip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = Math.max(0, chip.offsetLeft - strip.clientWidth / 2 + chip.offsetWidth / 2);
  }, [today]);
  return (
    <div ref={stripRef} role="group" aria-label="Choose a day" className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pt-2.5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
      {progress.units.map((u) => (
        <button
          key={u.index}
          type="button"
          aria-pressed={selected === u.index}
          data-today={u.index === today ? '' : undefined}
          aria-label={`${u.label}, ${u.done} of ${u.total} done${u.index === today ? ', today' : ''}`}
          onClick={() => onSelect(u.index)}
          className={cx(
            'relative flex w-16 shrink-0 flex-col items-center rounded-2xl border px-1 pt-2.5 pb-2 transition-all',
            unitTone(u.done, u.total),
            selected === u.index && 'ring-2 ring-skill ring-offset-2 ring-offset-bg',
          )}
        >
          <span className="text-xs font-semibold opacity-80">{weekdayLabel(dateOf(u.index))}</span>
          <span className="font-display text-xl font-extrabold tabular">{u.index + 1}</span>
          <span className="text-xs tabular opacity-80">{u.done}/{u.total}</span>
          {u.index === today ? <span aria-hidden="true" className="absolute -top-2.5 rounded-full bg-skill px-1.5 text-[0.6875rem] font-bold text-white">today</span> : null}
        </button>
      ))}
    </div>
  );
}

function WeekGrid({ plan, progress, today, selected, onSelect, dateOf }: StripProps & { plan: StudyPlan }) {
  const groups = weekGroups(plan);
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => {
        const units = g.units.map((i) => progress.units[i]).filter((u) => u !== undefined);
        const done = units.reduce((n, u) => n + u.done, 0);
        const total = units.reduce((n, u) => n + u.total, 0);
        const minutes = units.reduce((n, u) => n + u.minutes, 0);
        const first = g.units[0] ?? 0;
        const active = g.units.includes(selected);
        const current = g.units.includes(today);
        return (
          <li key={g.label}>
            <Card padding="md" onClick={() => onSelect(g.units.includes(today) ? today : first)} selected={active} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-extrabold text-ink">{g.label}</span>
                {current ? <Badge tone="skill" size="sm">Now</Badge> : <span className="text-xs text-muted">{formatDate(dateOf(first))}</span>}
              </div>
              <ProgressBar value={done} max={Math.max(1, total)} size="sm" aria-label={`${g.label}: ${done} of ${total} tasks`} tone={done === total && total > 0 ? 'good' : 'skill'} />
              <p className="text-sm text-muted tabular">
                {done} of {total} tasks · {Math.round(minutes / 60)} h
              </p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
