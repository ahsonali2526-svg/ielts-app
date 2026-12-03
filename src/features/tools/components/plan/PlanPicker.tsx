import { CalendarDays, Clock, Hourglass, Play, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import type { StudyPlanEntry } from '@/content';
import { formatDate } from '@/lib/dates';
import { Badge, Button, Card, cx, useReducedMotion } from '@/ui';
import { TestDateField } from '../TestDateField';
import { planHours, recommendPlan, sortPlans, type PlanFit } from '../../logic/plans';

export interface PlanPickerProps {
  entries: readonly StudyPlanEntry[];
  daysLeft: number | null;
  testDate: string | null;
  activeId: string | null;
  onStart: (entry: StudyPlanEntry) => void;
}

const FIT_TEXT: Record<PlanFit, string | null> = {
  recommended: 'Best fit',
  fits: 'Fits your date',
  'too-long': 'Longer than your time left',
  unknown: null,
};

/** Plan cards with days and minutes a day; the best fit for the test date is highlighted and listed first. */
export function PlanPicker({ entries, daysLeft, testDate, activeId, onStart }: PlanPickerProps) {
  const reduce = useReducedMotion();
  const advice = recommendPlan(entries, daysLeft !== null && daysLeft >= 0 ? daysLeft : null);
  const sorted = sortPlans(entries);
  const ordered = advice.recommendedId ? [...sorted.filter((e) => e.id === advice.recommendedId), ...sorted.filter((e) => e.id !== advice.recommendedId)] : sorted;

  return (
    <div className="flex flex-col gap-5">
      <Card tone="soft" padding="md" className="flex flex-col gap-3">
        {daysLeft !== null && daysLeft >= 0 && testDate ? (
          <p className="flex flex-wrap items-center gap-2 text-[0.9375rem] text-ink">
            <CalendarDays aria-hidden="true" className="size-5 text-skill-ink" />
            Your test is on <strong>{formatDate(testDate, 'long')}</strong>, in <strong className="tabular">{daysLeft}</strong> {daysLeft === 1 ? 'day' : 'days'}.
            {advice.recommendedId ? ' Nimbus has picked the plan that fits best.' : null}
          </p>
        ) : (
          <>
            <p className="text-[0.9375rem] text-ink">Add your test date and Nimbus will pick the plan that fits your time.</p>
            <TestDateField submitLabel="Save date" />
          </>
        )}
      </Card>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ordered.map((entry, i) => {
          const fit = advice.fit[entry.id] ?? 'unknown';
          const best = fit === 'recommended';
          const running = entry.id === activeId;
          return (
            <motion.li key={entry.id} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cx(best && 'md:col-span-2 xl:col-span-1')}>
              <Card padding="lg" selected={best} className="flex h-full flex-col gap-4">
                <div className="flex items-start gap-4">
                  <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
                    <span className="text-center leading-none">
                      <span className="block font-display text-2xl font-extrabold tabular">{entry.days}</span>
                      <span className="text-xs font-bold">days</span>
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {FIT_TEXT[fit] ? (
                        <Badge tone={best ? 'gold' : fit === 'fits' ? 'good' : 'neutral'} size="sm" icon={best ? Sparkles : undefined}>
                          {FIT_TEXT[fit]}
                        </Badge>
                      ) : null}
                      {running ? <Badge tone="skill" size="sm">Your plan</Badge> : null}
                    </div>
                    <h3 className="mt-1 font-display text-lg font-extrabold tracking-tight text-ink">{entry.title}</h3>
                  </div>
                </div>
                <p className="line-clamp-4 text-pretty text-[0.9375rem] leading-relaxed text-muted">{entry.summary}</p>
                <dl className="mt-auto grid grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2">
                    <Clock aria-hidden="true" className="size-4 text-skill-ink" />
                    <dt className="sr-only">Each day</dt>
                    <dd className="font-semibold text-ink">{entry.minutesPerDay} min a day</dd>
                  </div>
                  <div className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2">
                    <Hourglass aria-hidden="true" className="size-4 text-skill-ink" />
                    <dt className="sr-only">In total</dt>
                    <dd className="font-semibold text-ink">About {planHours(entry)} hours</dd>
                  </div>
                </dl>
                <Button variant={best ? 'primary' : 'outline'} full icon={Play} onClick={() => onStart(entry)}>
                  {running ? 'Start again' : 'Start this plan'}
                </Button>
              </Card>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
