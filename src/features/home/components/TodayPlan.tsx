/**
 * Today's plan, inside the hero: the day's timed blocks with their minutes and why each is there, ticks for the
 * ones done, and one big button that opens the next unfinished block (or picks up a half-finished set first).
 */
import { ArrowRight, Check, Clock, Route, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Badge, Button, SKILL_META, SkillScope, cx } from '@/ui';
import { skillOf } from '../logic/dashboard';
import type { DailyPlan, PlanBlock } from '../logic/dailyPlan';
import type { NextStep } from '../logic/nextStep';

export function TodayPlan({ plan, step }: { plan: DailyPlan; step: NextStep }) {
  const resuming = step.reason === 'resume' || step.reason === 'draft';
  const nextId = step.reason === 'plan' ? step.blockId : undefined;
  const label = plan.complete ? 'Keep going' : step.cta;
  return (
    <section aria-label="Today's plan" className="flex min-w-0 flex-col">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{plan.complete ? 'Plan done for today' : "Today's plan"}</h2>
        <Badge tone={plan.complete ? 'good' : 'neutral'} icon={plan.complete ? Check : Clock}>
          {plan.complete ? `${plan.blocks.length} of ${plan.blocks.length} done` : `About ${plan.minutes} min`}
        </Badge>
      </div>
      <p className="mt-1 text-sm text-muted">
        {plan.note}
        {plan.over && plan.phase === 'normal' ? `. A little over, as one piece runs longer` : ''}
        {!plan.complete && plan.doneCount > 0 ? ` · ${plan.doneCount} of ${plan.blocks.length} done` : ''}
      </p>

      <ol className="mt-4 flex flex-col gap-1.5">
        {plan.blocks.map((block, i) => (
          <PlanRow key={block.id} block={block} index={i} next={block.id === nextId} />
        ))}
      </ol>

      {resuming ? (
        <p className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-sm text-ink">
          <span className="font-bold">{step.lead}:</span> {step.title}
        </p>
      ) : null}
      {plan.complete && !resuming ? (
        <p className="mt-4 inline-flex items-center gap-2 text-sm text-ink">
          <Sparkles aria-hidden="true" className="size-4 text-gold" />
          <span>
            Lovely work. Extra time? <span className="font-bold">{step.lead}</span>
          </span>
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 md:mt-auto md:pt-5">
        <Button size="lg" iconRight={ArrowRight} to={step.route} className="max-sm:w-full" aria-label={`${label}: ${step.title}`}>
          {label}
        </Button>
        <Button variant="ghost" size="sm" icon={Route} to="/path" className="max-sm:mx-auto">
          See your learning path
        </Button>
      </div>
    </section>
  );
}

function PlanRow({ block, index, next }: { block: PlanBlock; index: number; next: boolean }) {
  const skill = skillOf(block.activity.kind);
  const Icon = skill === 'brand' ? Sparkles : SKILL_META[skill].icon;
  return (
    <li>
      <SkillScope skill={skill}>
        <Link
          to={block.route}
          className={cx(
            'group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-[border-color,background-color] duration-200',
            next ? 'border-skill/40 bg-skill-soft' : 'border-transparent hover:border-line hover:bg-surface-2/70',
          )}
        >
          <span
            className={cx(
              'grid size-9 shrink-0 place-items-center rounded-full',
              block.done ? 'bg-good text-white' : next ? 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_6px_14px_-6px_var(--skill)]' : 'bg-skill-soft text-skill',
            )}
          >
            {block.done ? <Check aria-hidden="true" className="size-4.5 animate-pop" strokeWidth={3} /> : <Icon aria-hidden="true" className="size-4.5" strokeWidth={2.3} />}
            <span className="sr-only">{block.done ? 'Done: ' : `Step ${index + 1}: `}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx('block text-pretty text-[0.9375rem] font-semibold leading-snug', block.done ? 'text-muted line-through decoration-line-strong' : 'text-ink')}>
              {block.title}
            </span>
            <span className="mt-0.5 block text-pretty text-[0.8125rem] leading-snug text-muted">{block.why}</span>
          </span>
          <span className="tabular shrink-0 rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-muted ring-1 ring-line">{block.minutes} min</span>
        </Link>
      </SkillScope>
    </li>
  );
}
