/**
 * For a new learner: three small, numbered first steps with ticks as they get done, so the dashboard invites
 * rather than looking empty.
 */
import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { Mascot } from '@/graphics/art';
import { Card, SectionTitle, SkillScope, cx } from '@/ui';
import { skillOf } from '../logic/dashboard';
import type { PathStep } from '../logic/nextStep';

export function FirstSteps({ steps }: { steps: PathStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const nextId = steps.find((s) => !s.done)?.id;
  return (
    <Card as="section" aria-label="Your first steps" className="overflow-hidden">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <SectionTitle title="Your first steps" subtitle={done === 0 ? 'Three small steps, about 30 minutes in all.' : `${done} of ${steps.length} done. Nice going!`} />
        </div>
        <Mascot mood="wave" size={72} animated className="-mt-2 shrink-0 max-sm:hidden" />
      </div>
      <ol className="flex flex-col gap-2">
        {steps.map((step, i) => {
          const skill = skillOf(step.activity.kind);
          const isNext = step.id === nextId;
          return (
            <li key={step.id}>
              <SkillScope skill={skill}>
                <Link
                  to={step.activity.route}
                  className={cx(
                    'group flex items-center gap-3.5 rounded-2xl border p-3 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-px sm:p-3.5',
                    isNext ? 'border-skill/40 bg-skill-soft' : 'border-line bg-surface-2/60 hover:border-skill/40',
                  )}
                >
                  <span
                    className={cx(
                      'grid size-10 shrink-0 place-items-center rounded-full font-display text-base font-extrabold',
                      step.done ? 'bg-good text-white' : isNext ? 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_6px_14px_-6px_var(--skill)]' : 'bg-surface-3 text-muted',
                    )}
                  >
                    {step.done ? <Check aria-hidden="true" className="size-5 animate-pop" strokeWidth={3} /> : i + 1}
                    {step.done ? <span className="sr-only">Done:</span> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cx('block text-pretty font-semibold leading-snug', step.done ? 'text-muted line-through decoration-line-strong' : 'text-ink')}>{step.label}</span>
                    <span className="mt-0.5 block text-pretty text-sm leading-snug text-muted">{step.detail}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-skill transition-transform group-hover:translate-x-0.5" />
                </Link>
              </SkillScope>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
