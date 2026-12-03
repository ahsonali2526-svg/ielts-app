/** Step 8: "Your plan is ready". The climb from now to the target, days left and the daily goal (the flow fires the confetti). */
import { CalendarDays, Clock, Lightbulb, Target, TrendingUp } from 'lucide-react';
import { ClimbScene, bandToProgress } from '@/graphics/art';
import { formatBand } from '@/lib/scoring';
import { Badge, Button, Card, Stat } from '@/ui';
import { goalOption, planSummary } from '../logic';
import type { StepProps } from './types';

export function PlanStep({ draft, update }: StepProps) {
  const plan = planSummary(draft);
  const current = typeof draft.currentBand === 'number' ? draft.currentBand : null;
  const goal = draft.dailyGoalMin ?? plan.suggestedMin;
  const option = goalOption(goal);
  const climbLabel =
    current === null ? `Target band ${formatBand(draft.targetBand)}.` : `Now about band ${formatBand(current)}. Target band ${formatBand(draft.targetBand)}.`;
  return (
    <div className="relative space-y-4">
      <Card padding="none">
        <div className="grid grid-cols-3 divide-x divide-line">
          <Stat
            bare
            icon={TrendingUp}
            tone="brand"
            label="To climb"
            value={plan.gap === null ? '?' : plan.gap === 0 ? 'Done' : `+${formatBand(plan.gap)}`}
            hint={current === null ? 'Level not set' : `From ${formatBand(current)}`}
            className="p-4"
          />
          <Stat
            bare
            icon={CalendarDays}
            tone="flame"
            label="Days left"
            value={plan.daysLeft === null ? 'Open' : plan.daysLeft}
            hint={plan.daysLeft === null ? 'No date yet' : plan.daysLeft === 0 ? 'Test is today' : 'until test day'}
            className="p-4"
          />
          <Stat bare icon={Clock} tone="good" label="Each day" value={goal} unit="min" hint={option?.label ?? 'Your goal'} className="p-4" />
        </div>
      </Card>
      <Card tone="soft" padding="md" className="flex gap-3">
        <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-gold" />
        <div className="min-w-0 text-[0.9375rem] leading-relaxed text-muted">
          {plan.gap === 0 ? (
            <p>You are already at your target. Short daily sessions will keep every skill sharp for test day.</p>
          ) : plan.goalBelowSuggestion ? (
            <>
              <p>
                {plan.daysLeft !== null ? 'To be ready by your test date,' : 'For steady progress,'} we suggest about{' '}
                <strong className="font-semibold text-ink">{plan.suggestedMin} minutes</strong> a day.
              </p>
              <Button size="sm" variant="soft" className="mt-3" onClick={() => update({ dailyGoalMin: plan.suggestedMin })}>
                Use {plan.suggestedMin} min a day
              </Button>
            </>
          ) : (
            <p>
              {goal} minutes a day is a great pace.
              {plan.weeksAtGoal !== null ? ` A climb like this often takes around ${plan.weeksAtGoal} weeks of steady practice.` : ''} Every session counts towards your streak.
            </p>
          )}
        </div>
      </Card>
      <Card padding="none" className="overflow-hidden">
        <div className="relative">
          <ClimbScene progress={bandToProgress(current ?? Math.max(4, draft.targetBand - 1.5))} band={current ?? undefined} label={climbLabel} />
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            <Badge tone="brand" variant="solid" icon={Target}>
              Target {formatBand(draft.targetBand)}
            </Badge>
            <Badge tone="neutral">{draft.module === 'general' ? 'General Training' : 'Academic'}</Badge>
          </div>
        </div>
      </Card>
    </div>
  );
}
