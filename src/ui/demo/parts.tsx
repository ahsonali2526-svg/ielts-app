/* Building blocks for the kit gallery only (not exported from '@/ui'). */
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Card, SectionTitle, cx, type IconProp } from '@/ui';

/* ------------------------------------------------------------------ theme (reads and writes <html data-theme>) */

export type Theme = 'light' | 'dark';

function systemTheme(): Theme {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return value === 'dark' || value === 'light' ? value : systemTheme();
}

function subscribeTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The gallery's light/dark switch. It follows whatever the app shell set, and writes `<html data-theme>` itself. */
export function useGalleryTheme(): [Theme, (theme: Theme) => void] {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => 'light' as Theme);
  useEffect(() => {
    // Give the shell (if any) a moment to set the theme first; otherwise fall back to the system setting.
    const handle = setTimeout(() => {
      if (!document.documentElement.dataset.theme) document.documentElement.dataset.theme = systemTheme();
    }, 0);
    return () => clearTimeout(handle);
  }, []);
  return [
    theme,
    (next) => {
      document.documentElement.dataset.theme = next;
    },
  ];
}

/* ------------------------------------------------------------------ layout pieces */

export interface SectionProps {
  id: string;
  icon: IconProp;
  title: string;
  blurb: string;
  children: ReactNode;
  /** One column of full-width specimens instead of the two-column grid. */
  single?: boolean;
}

export function Section({ id, icon, title, blurb, children, single = false }: SectionProps) {
  return (
    <section id={`kit-${id}`} className="scroll-mt-28 pt-12 first:pt-2">
      <SectionTitle icon={icon} title={title} subtitle={blurb} />
      <div className={cx('grid gap-4 sm:gap-5', !single && 'lg:grid-cols-2')}>{children}</div>
    </section>
  );
}

export interface SpecimenProps {
  title: string;
  /** Short API reminder shown on the right, e.g. `variant="soft"`. */
  code?: string;
  /** Span both columns of the section grid. */
  wide?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

/** One labelled example in the gallery. */
export function Specimen({ title, code, wide = false, className, bodyClassName, children }: SpecimenProps) {
  return (
    <Card padding="none" className={cx('flex min-w-0 flex-col overflow-hidden', wide && 'lg:col-span-2', className)}>
      {/* The API hint moves under the title when the row is too narrow (phones), and only truncates as a last resort. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-line/70 bg-surface-2/60 px-5 py-2.5">
        <h3 className="shrink-0 whitespace-nowrap font-display [word-spacing:0.06em] text-sm font-extrabold text-ink">{title}</h3>
        {code ? <code className="min-w-0 max-w-full truncate rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-xs text-muted">{code}</code> : null}
      </div>
      <div className={cx('min-w-0 flex-1 p-5', bodyClassName)}>{children}</div>
    </Card>
  );
}

/** A row of examples that wraps. */
export function Row({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('flex flex-wrap items-center gap-3', className)}>{children}</div>;
}

/** Tiny caption above a group inside a specimen. */
export function Caption({ children }: { children: ReactNode }) {
  return <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-faint first:mt-0">{children}</p>;
}

/* ------------------------------------------------------------------ demo art (stand-in for @/graphics/art) */

/** A small dawn-sky cloud used to show the `art` slots. Real screens use illustrations from `@/graphics/art`. */
export function DemoCloud({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 150" className={cx('h-auto w-full', className)} role="img" aria-label="A smiling cloud in front of the rising sun">
      <defs>
        <linearGradient id="kit-demo-sun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--gold)' }} />
          <stop offset="1" style={{ stopColor: 'var(--flame)' }} />
        </linearGradient>
        <linearGradient id="kit-demo-cloud" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--surface)' }} />
          <stop offset="1" style={{ stopColor: 'var(--surface-3)' }} />
        </linearGradient>
      </defs>
      <circle cx="136" cy="52" r="34" fill="url(#kit-demo-sun)" />
      <circle cx="136" cy="52" r="46" fill="none" style={{ stroke: 'var(--gold)' }} strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" opacity="0.7" />
      <path
        d="M52 128c-18 0-32-13-32-29 0-15 11-27 26-29 4-18 20-31 39-31 17 0 31 10 37 25 3-1 6-1 9-1 19 0 34 14 34 32s-15 33-34 33H52z"
        fill="url(#kit-demo-cloud)"
        style={{ stroke: 'var(--line-strong)' }}
        strokeWidth="2"
      />
      <circle cx="78" cy="92" r="4.5" style={{ fill: 'var(--ink)' }} />
      <circle cx="112" cy="92" r="4.5" style={{ fill: 'var(--ink)' }} />
      <path d="M84 104c6 7 16 7 22 0" fill="none" style={{ stroke: 'var(--ink)' }} strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="66" cy="102" rx="7" ry="4.5" style={{ fill: 'var(--skill)' }} opacity="0.35" />
      <ellipse cx="124" cy="102" rx="7" ry="4.5" style={{ fill: 'var(--skill)' }} opacity="0.35" />
      <path d="M26 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" style={{ fill: 'var(--skill)' }} opacity="0.8" />
      <path d="M178 104l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" style={{ fill: 'var(--skill)' }} opacity="0.6" />
    </svg>
  );
}
