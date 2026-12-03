/** Band-sample viewer pieces: examiner comments per criterion and the takeaways between levels. */
import { BookOpenText, GraduationCap, Link2, SpellCheck, Target, TrendingUp, type LucideIcon } from 'lucide-react';
import { BandBadge, Button, Card, SectionTitle } from '@/ui';
import { commentRows, splitTakeaway, type CommentKey } from '../samples';

const ICONS: Record<CommentKey, LucideIcon> = { task: Target, coherence: Link2, lexical: BookOpenText, grammar: SpellCheck };

export interface ExaminerCommentsProps {
  comments: Record<CommentKey, string>;
  task: 'task2' | 'letter';
  band: number;
}

export function ExaminerComments({ comments, task, band }: ExaminerCommentsProps) {
  return (
    <section aria-labelledby="sample-comments">
      <SectionTitle
        id="sample-comments"
        icon={GraduationCap}
        title="Examiner comments"
        subtitle={<>What holds this answer at <BandBadge band={band} size="sm" className="align-middle" />, criterion by criterion.</>}
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {commentRows(task).map((row) => {
          const Icon = ICONS[row.key];
          return (
            <Card as="li" key={row.key} padding="none" className="flex flex-col gap-2 p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-faint">{row.code}</p>
                  <h3 className="font-display text-[0.9375rem] font-extrabold leading-snug text-ink">{row.label}</h3>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-muted">{comments[row.key]}</p>
            </Card>
          );
        })}
      </ul>
    </section>
  );
}

export function Takeaways({ items, practiseTo }: { items: readonly string[]; practiseTo: string }) {
  if (!items.length) return null;
  return (
    <Card tone="skill" padding="none" className="p-5 sm:p-6">
      <SectionTitle as="h2" icon={TrendingUp} title="What moves an answer up" subtitle="The lessons from comparing the three levels." />
      <ol className="space-y-3">
        {items.map((line, i) => {
          const { step, text } = splitTakeaway(line);
          return (
            <li key={line} className="flex gap-3 rounded-2xl bg-surface/85 p-3.5 sm:p-4">
              <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to font-display text-sm font-extrabold text-white">{i + 1}</span>
              <div className="min-w-0 flex-1">
                {step ? <p className="tabular mb-0.5 text-xs font-bold uppercase tracking-wide text-skill-ink">Band {step}</p> : null}
                <p className="text-[0.9375rem] leading-relaxed text-ink">{text}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex justify-end">
        <Button variant="outline" to={practiseTo}>Practise one yourself</Button>
      </div>
    </Card>
  );
}
