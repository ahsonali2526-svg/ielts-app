import type { ReactNode } from 'react';
import { CalendarCheck, ExternalLink, ShieldCheck } from 'lucide-react';
import { formatDate } from '@/lib/dates';
import { cx } from '@/ui';
import { lastVerified, linkHost, uniqueByHost } from '../logic/facts';

export interface SourceNoteProps {
  title?: ReactNode;
  children?: ReactNode;
  /** Official pages to check (non-web references are skipped; one link per site). */
  sources?: readonly string[];
  /** Hide the "last checked" date (when another note on the screen shows it). */
  hideDate?: boolean;
  className?: string;
}

/** "Check the official source" callout with the date the facts were last checked. */
export function SourceNote({ title = 'Check the official source', children, sources = [], hideDate = false, className }: SourceNoteProps) {
  const verified = lastVerified();
  const links = uniqueByHost(sources).slice(0, 4);
  return (
    <aside className={cx('flex gap-3.5 rounded-3xl border border-info/25 bg-info-soft/70 p-4 sm:p-5', className)}>
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-info text-white shadow-card">
        <ShieldCheck className="size-5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[0.9375rem] font-bold text-info-ink">{title}</p>
        {children ? <div className="mt-1 text-pretty text-[0.9375rem] leading-relaxed text-ink">{children}</div> : null}
        {(verified && !hideDate) || links.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            {verified && !hideDate ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-info-ink">
                <CalendarCheck aria-hidden="true" className="size-4" />
                Last checked {formatDate(verified, 'long')}
              </span>
            ) : null}
            {links.map((url) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 font-semibold text-info-ink underline decoration-info/40 underline-offset-4 hover:decoration-info"
              >
                {linkHost(url)}
                <ExternalLink aria-hidden="true" className="size-3.5" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
