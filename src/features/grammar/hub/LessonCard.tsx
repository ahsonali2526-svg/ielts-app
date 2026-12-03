/** One lesson on the hub: category, title, summary, exercises and minutes, and the best-score ring or a "New" tag. */
import { memo } from 'react';
import { BookOpenCheck, Clock, ListChecks, Sparkles } from 'lucide-react';
import type { GrammarEntry } from '@/content';
import { Badge, Card, ProgressRing, cx } from '@/ui';
import { categoryLabel, practiseMinutes, type LessonStatus } from '../logic';
import { categoryIcon } from '../meta';

export interface LessonCardProps {
  entry: GrammarEntry;
  status: LessonStatus;
  recommended?: boolean;
  className?: string;
}

export const LessonCard = memo(function LessonCard({ entry, status, recommended = false, className }: LessonCardProps) {
  const Icon = categoryIcon(entry.category);
  const pct = status.pct === null ? null : Math.round(status.pct * 100);
  return (
    <Card to={`/grammar/${entry.id}`} selected={recommended} className={cx('group flex h-full flex-col gap-3', className)} aria-label={`${entry.title}${pct !== null ? `, best ${pct}%` : status.state === 'read' ? ', read' : ', new'}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-skill-soft text-skill-ink ring-1 ring-skill/15 transition-transform duration-200 group-hover:-rotate-6">
          <Icon className="size-5" />
        </span>
        <p className="min-w-0 flex-1 truncate text-xs font-bold tracking-wide text-skill-ink uppercase">{categoryLabel(entry.category)}</p>
        <ScoreMark pct={pct} state={status.state} />
      </div>
      <h3 className="font-display text-[1.125rem] leading-snug font-extrabold tracking-tight text-ink">{entry.title}</h3>
      <p className="line-clamp-2 text-[0.9375rem] leading-relaxed text-muted">{entry.summary}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-sm font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <ListChecks aria-hidden="true" className="size-4 text-skill" />
          {entry.exercises} questions
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock aria-hidden="true" className="size-4 text-skill" />
          {practiseMinutes(entry.exercises)} min practice
        </span>
        {recommended ? (
          <Badge tone="skill" variant="solid" size="sm" icon={Sparkles} className="ml-auto">
            Up next
          </Badge>
        ) : null}
      </div>
    </Card>
  );
});

function ScoreMark({ pct, state }: { pct: number | null; state: LessonStatus['state'] }) {
  if (pct !== null) {
    const tone = pct >= 80 ? 'good' : pct >= 50 ? 'skill' : 'warn';
    return (
      <ProgressRing value={pct} size={48} thickness={5} tone={tone} label="Best score" className="shrink-0">
        <span className="font-display text-xs font-extrabold text-ink tabular">{pct}%</span>
      </ProgressRing>
    );
  }
  if (state === 'read')
    return (
      <Badge tone="info" size="sm" icon={BookOpenCheck} className="shrink-0">
        Read
      </Badge>
    );
  return (
    <Badge tone="gold" size="sm" className="shrink-0">
      New
    </Badge>
  );
}
