/** List cards for the Writing hub and the band-sample list. */
import type { CSSProperties, ReactNode } from 'react';
import { ArrowRight, ChevronRight, CircleCheck, PenLine } from 'lucide-react';
import { Badge, BandBadge, Card, cx } from '@/ui';
import type { ItemStatus } from './hub';

/** Short entrance stagger for the first cards of a list (CSS animation, off under reduced motion). */
export function rise(index: number): { className: string; style: CSSProperties } {
  return { className: 'animate-rise', style: { animationDelay: `${Math.min(index, 8) * 35}ms` } };
}

function StatusLine({ status, newLabel }: { status: ItemStatus; newLabel: string }) {
  if (status.state === 'done') {
    return (
      <span className="flex min-w-0 items-center gap-2">
        <Badge tone="good" size="sm" icon={CircleCheck}>Done</Badge>
        {status.band !== undefined ? <BandBadge band={status.band} size="sm" /> : null}
      </span>
    );
  }
  if (status.state === 'draft') {
    return <Badge tone="warn" size="sm" icon={PenLine}>Draft · {status.words ?? 0} words</Badge>;
  }
  return <span className="truncate text-sm font-medium text-faint">{newLabel}</span>;
}

const ACTION: Record<ItemStatus['state'], string> = { new: 'Start', draft: 'Continue', done: 'Again' };

export interface TaskCardProps {
  to: string;
  preview: ReactNode;
  title: string;
  /** Type and topic chips shown above the title. */
  chips: ReactNode;
  /** A line or two of the question (Task 2). */
  snippet?: string;
  status: ItemStatus;
  newLabel?: string;
  index?: number;
}

export function TaskCard({ to, preview, title, chips, snippet, status, newLabel = 'Not started yet', index = 0 }: TaskCardProps) {
  const enter = rise(index);
  return (
    <li className={cx('min-w-0', enter.className)} style={enter.style}>
      <Card to={to} padding="none" className="group flex h-full flex-col p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          {preview}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">{chips}</div>
            <h3 className="mt-2 line-clamp-2 text-pretty font-display text-[1.0625rem] font-extrabold leading-snug tracking-tight text-ink">{title}</h3>
          </div>
        </div>
        {snippet ? <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted">{snippet}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <StatusLine status={status} newLabel={newLabel} />
          <span className="inline-flex shrink-0 items-center gap-1 font-display text-sm font-bold text-skill-ink">
            {ACTION[status.state]}
            <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.5} />
          </span>
        </div>
      </Card>
    </li>
  );
}

export interface SampleCardProps {
  to: string;
  preview: ReactNode;
  title: string;
  chips: ReactNode;
  bands: readonly number[];
  studied: boolean;
  index?: number;
}

/** A band-sample set: the three levels as a little ladder of band badges. */
export function SampleCard({ to, preview, title, chips, bands, studied, index = 0 }: SampleCardProps) {
  const enter = rise(index);
  return (
    <li className={cx('min-w-0', enter.className)} style={enter.style}>
      <Card to={to} padding="none" className="group flex h-full flex-col p-4 sm:p-5">
        <div className="flex items-start gap-3.5">
          {preview}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">{chips}</div>
            <h3 className="mt-2 line-clamp-2 text-pretty font-display text-[1.0625rem] font-extrabold leading-snug tracking-tight text-ink">{title}</h3>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-1 rounded-2xl bg-surface-2 px-3 py-2.5" aria-label={`Answers at band ${bands.join(', ')}`}>
          {bands.map((b, i) => (
            <span key={`${b}-${i}`} className="flex items-center gap-1">
              {i > 0 ? <ChevronRight aria-hidden="true" className="size-4 text-faint" strokeWidth={2.5} /> : null}
              <BandBadge band={b} size="sm" />
            </span>
          ))}
          <span className="ml-auto pl-2 text-xs font-semibold text-muted max-[360px]:hidden">{bands.length} levels</span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          {studied ? <Badge tone="good" size="sm" icon={CircleCheck}>Studied</Badge> : <span className="text-sm font-medium text-faint">See what moves it up</span>}
          <span className="inline-flex shrink-0 items-center gap-1 font-display text-sm font-bold text-skill-ink">
            {studied ? 'Read again' : 'Compare'}
            <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.5} />
          </span>
        </div>
      </Card>
    </li>
  );
}

/** Grid wrapper shared by every list (1 column on phones, 2 from sm, 3 from xl). */
export function CardGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
      {children}
    </ul>
  );
}
