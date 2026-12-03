/** Steps 3, 6 and 7: which test, the test date and the daily goal. */
import { Briefcase, CalendarCheck, CalendarClock, Coffee, Flame, GraduationCap, HelpCircle, Rocket, Sprout, Zap } from 'lucide-react';
import { dayKey, daysUntil, formatDate } from '@/lib/dates';
import { play } from '@/lib/sound';
import { Badge, Card, Input, RadioCard, RadioCardGroup, cx } from '@/ui';
import { GOAL_OPTIONS, planSummary } from '../logic';
import type { StepProps } from './types';

const tap = () => {
  try {
    play('tap');
  } catch {
    /* sound is optional */
  }
};

export function ModuleStep({ draft, update }: StepProps) {
  return (
    <div className="space-y-4">
      <RadioCardGroup
        label="Which test?"
        columns={2}
        value={draft.module}
        onChange={(module) => {
          tap();
          update({ module });
        }}
      >
        <RadioCard value="academic" icon={GraduationCap} title="Academic" description="For university study and professional registration, such as nursing or medicine." className="sm:min-h-32" />
        <RadioCard value="general" icon={Briefcase} title="General Training" description="For work, training and moving to the UK, Canada, Australia or New Zealand." className="sm:min-h-32" />
      </RadioCardGroup>
      <Card tone="soft" padding="sm" className="flex gap-3">
        <HelpCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-brand" />
        <p className="text-[0.9375rem] leading-relaxed text-muted">
          <strong className="font-semibold text-ink">Not sure?</strong> Check the course or visa page you are applying to. Most universities ask for Academic, and most
          migration routes accept General Training. You can change this later in Settings.
        </p>
      </Card>
    </div>
  );
}

export function DateStep({ draft, update }: StepProps) {
  const today = dayKey();
  const left = draft.testDate ? daysUntil(draft.testDate, today) : null;
  const past = left !== null && left < 0;
  const weeks = left !== null && left >= 14 ? Math.floor(left / 7) : null;
  return (
    <div className="space-y-4">
      <Input
        type="date"
        label="Test date"
        size="lg"
        icon={CalendarClock}
        min={today}
        value={draft.notBooked ? '' : (draft.testDate ?? '')}
        disabled={draft.notBooked}
        error={!draft.notBooked && past ? 'That date has passed. Pick one from today onwards.' : undefined}
        hint={
          !draft.notBooked && left !== null && !past
            ? `${formatDate(draft.testDate ?? today, 'long')}: ${left === 0 ? 'today' : `in ${left} ${left === 1 ? 'day' : 'days'}`}${weeks ? `, about ${weeks} weeks` : ''}.`
            : 'We use it to pace your plan and your word reviews.'
        }
        onValueChange={(value) => update({ testDate: value || null, notBooked: false })}
      />
      <RadioCard
        value="not-booked"
        icon={CalendarCheck}
        title="I haven't booked yet"
        description="No problem. Add the date in Settings whenever you book."
        checked={draft.notBooked}
        onChange={() => {
          tap();
          update({ notBooked: !draft.notBooked });
        }}
        onClick={(e) => {
          // A radio cannot be unticked by a second click, so toggle here for this standalone card.
          if (draft.notBooked) {
            e.preventDefault();
            update({ notBooked: false });
          }
        }}
      />
    </div>
  );
}

const GOAL_ICONS = { 10: Coffee, 20: Sprout, 30: Flame, 45: Zap, 60: Rocket } as const;

export function GoalStep({ draft, update }: StepProps) {
  const suggested = planSummary({ ...draft, dailyGoalMin: null }).suggestedMin;
  return (
    <RadioCardGroup
      label="Daily goal"
      value={draft.dailyGoalMin === null ? null : String(draft.dailyGoalMin)}
      onChange={(value) => {
        tap();
        update({ dailyGoalMin: Number(value) });
      }}
      className="gap-2.5"
    >
      {GOAL_OPTIONS.map((g) => (
        <RadioCard
          key={g.minutes}
          value={String(g.minutes)}
          icon={GOAL_ICONS[g.minutes as keyof typeof GOAL_ICONS] ?? Coffee}
          title={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {g.label}
              {g.minutes === suggested ? (
                <Badge tone="gold" size="sm">
                  Suggested
                </Badge>
              ) : null}
            </span>
          }
          description={g.blurb}
          trailing={
            <span className={cx('font-display text-lg font-extrabold tabular whitespace-nowrap text-ink')}>
              {g.minutes}
              <span className="ml-0.5 text-sm font-bold text-muted"> min</span>
            </span>
          }
        />
      ))}
    </RadioCardGroup>
  );
}
