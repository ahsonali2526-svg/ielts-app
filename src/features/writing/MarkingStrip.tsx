/** "How Writing is marked": the four criteria at a glance, with a link to the full guide. */
import { BookOpenText, Link2, SpellCheck, Target, type LucideIcon } from 'lucide-react';
import { Card, SectionTitle } from '@/ui';
import { markingGuideRoute } from './guides';

interface Criterion {
  code: string;
  name: string;
  plain: string;
  icon: LucideIcon;
}

const CRITERIA: readonly Criterion[] = [
  { code: 'TA / TR', name: 'Task Achievement or Response', plain: 'Did you do exactly what the task asks, with a clear overview or position?', icon: Target },
  { code: 'CC', name: 'Coherence and Cohesion', plain: 'Is it easy to follow: clear paragraphs, ideas in order, natural linking?', icon: Link2 },
  { code: 'LR', name: 'Lexical Resource', plain: 'Do you use a good range of precise words, spelt correctly?', icon: BookOpenText },
  { code: 'GRA', name: 'Grammatical Range and Accuracy', plain: 'Do you mix sentence types and keep errors rare?', icon: SpellCheck },
];

export function MarkingStrip({ className }: { className?: string }) {
  return (
    <section aria-label="How Writing is marked" className={className}>
      <SectionTitle
        title="How Writing is marked"
        subtitle="Four criteria, each worth a quarter of the task band. Task 2 counts twice as much as Task 1."
        action={{ label: 'Read the guide', to: markingGuideRoute() }}
      />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CRITERIA.map((c) => (
          <Card as="li" key={c.code} padding="none" className="flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-10 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
                <c.icon aria-hidden="true" className="size-5" />
              </span>
              <span className="tabular rounded-full bg-surface-3 px-2 py-0.5 text-xs font-bold text-muted">25%</span>
            </div>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-faint">{c.code}</p>
            <h3 className="font-display text-[0.9375rem] font-extrabold leading-snug text-ink">{c.name}</h3>
            <p className="text-sm leading-relaxed text-muted">{c.plain}</p>
          </Card>
        ))}
      </ul>
    </section>
  );
}
