import type { ReactNode } from 'react';
import { BookOpenText, Briefcase, CalendarClock, FileText, Mail, Map as MapIcon, Megaphone, Pin, ScrollText, Star, Wrench, type LucideIcon } from 'lucide-react';
import type { ReadingText } from '@/content';
import { cx } from '@/ui';

type Format = NonNullable<ReadingText['format']>;

interface FormatLook {
  label: string;
  icon: LucideIcon;
}

const FORMAT_LOOK: Record<Format, FormatLook> = {
  article: { label: 'Article', icon: BookOpenText },
  notice: { label: 'Notice', icon: Pin },
  advert: { label: 'Advert', icon: Megaphone },
  email: { label: 'Email', icon: Mail },
  leaflet: { label: 'Leaflet', icon: FileText },
  timetable: { label: 'Timetable', icon: CalendarClock },
  guide: { label: 'Guide', icon: MapIcon },
  'job-ad': { label: 'Job advert', icon: Briefcase },
  policy: { label: 'Policy', icon: ScrollText },
  letter: { label: 'Letter', icon: Mail },
  review: { label: 'Review', icon: Star },
  instructions: { label: 'Instructions', icon: Wrench },
};

/**
 * The frame an everyday document sits in, so General Training texts read like the real thing: a pinned notice, a
 * bold advert, an email with its subject line, a plain document card for the rest. Academic articles have no frame.
 */
export function DocumentFrame({ text, index, children }: { text: ReadingText; index: number; children: ReactNode }) {
  const format = text.format;
  if (!format || format === 'article') {
    return (
      <section aria-label={text.title ?? `Text ${index + 1}`}>
        {text.title ? <h2 className="mb-5 font-display text-[1.6em] font-extrabold leading-tight tracking-tight text-ink">{text.title}</h2> : null}
        {children}
      </section>
    );
  }
  const look = FORMAT_LOOK[format];
  const Icon = look.icon;
  const isMail = format === 'email' || format === 'letter';
  return (
    <section
      aria-label={text.title ?? look.label}
      className={cx(
        'relative rounded-3xl border bg-surface shadow-card',
        format === 'notice' ? 'border-2 border-warn/45' : format === 'advert' || format === 'job-ad' ? 'border-skill/35' : 'border-line',
      )}
    >
      {format === 'notice' ? (
        <span aria-hidden="true" className="absolute -top-3 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-warn text-[color-mix(in_oklab,var(--warn)_18%,black)] shadow-raised">
          <Pin className="size-3.5" strokeWidth={2.5} />
        </span>
      ) : null}
      <header
        className={cx(
          'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-t-3xl px-5 pb-3.5 pt-5 sm:px-7',
          format === 'advert' || format === 'job-ad' ? 'bg-skill-soft' : format === 'notice' ? 'bg-warn-soft/55' : 'bg-surface-2',
          'border-b border-line',
        )}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 font-sans text-xs font-bold uppercase tracking-wide text-muted shadow-[0_1px_2px_rgb(23_26_46/0.06)]">
          <Icon aria-hidden="true" className="size-3.5" />
          {look.label}
        </span>
        {text.title ? (
          <h2 className={cx('w-full font-display font-extrabold leading-snug tracking-tight text-ink', isMail ? 'text-[1.05em]' : 'text-[1.3em]', format === 'notice' && 'text-center')}>
            {isMail ? <span className="font-sans font-semibold text-muted">Subject: </span> : null}
            {text.title}
          </h2>
        ) : null}
      </header>
      <div className="px-5 py-5 sm:px-7">{children}</div>
    </section>
  );
}
