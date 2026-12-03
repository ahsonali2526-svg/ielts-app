/** Building blocks of the article screen: key points, text size, contents, the end card and previous / next. */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, CircleCheck, Dumbbell, ListChecks } from 'lucide-react';
import type { ArticleEntry } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { Mascot, Sparkles, XpGem } from '@/graphics/art';
import { formatDate, dayKey } from '@/lib/dates';
import { safeStorage } from '@/lib/storage';
import { Button, Card, cx, Segmented, useReducedMotion } from '@/ui';
import type { PractiseTarget, TocEntry } from '../logic';

/* ------------------------------------------------------------------ key points */

export function KeyPoints({ points }: { points: readonly string[] }) {
  if (points.length === 0) return null;
  return (
    <Card tone="skill" padding="none" as="aside" aria-labelledby="key-points" className="p-5 sm:p-6">
      <h2 id="key-points" className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-skill-ink">
        <ListChecks aria-hidden="true" className="size-5" />
        Key points
      </h2>
      <ul className="mt-3 space-y-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-3 text-[0.9375rem] leading-relaxed text-ink">
            <span aria-hidden="true" className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-skill text-surface">
              <Check className="size-3" strokeWidth={3.5} />
            </span>
            <span className="min-w-0">{p}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ text size */

export type TextSize = 'sm' | 'md' | 'lg';
const SIZE_KEY = 'c9.guide.textSize';
const isSize = (v: unknown): v is TextSize => v === 'sm' || v === 'md' || v === 'lg';

/** The reader's preferred article text size, remembered in this browser (safe storage: never throws). */
export function useTextSize(): [TextSize, (size: TextSize) => void] {
  const [size, setSize] = useState<TextSize>(() => {
    const saved = safeStorage.getItem(SIZE_KEY);
    return isSize(saved) ? saved : 'md';
  });
  const update = (next: TextSize) => {
    setSize(next);
    safeStorage.setItem(SIZE_KEY, next);
  };
  return [size, update];
}

export function TextSizeControl({ value, onChange }: { value: TextSize; onChange: (size: TextSize) => void }) {
  return (
    <Segmented<TextSize>
      size="sm"
      label="Text size"
      value={value}
      onChange={onChange}
      options={[
        { value: 'sm', label: <SizeGlyph className="text-[0.8125rem]" name="Small text" /> },
        { value: 'md', label: <SizeGlyph className="text-[0.9375rem]" name="Medium text" /> },
        { value: 'lg', label: <SizeGlyph className="text-lg" name="Large text" /> },
      ]}
    />
  );
}

function SizeGlyph({ className, name }: { className: string; name: string }) {
  return (
    <>
      <span aria-hidden="true" className={cx('px-0.5 font-display font-extrabold', className)}>A</span>
      <span className="sr-only">{name}</span>
    </>
  );
}

/* ------------------------------------------------------------------ contents */

/** Id of the last heading that has scrolled past the top third of the screen. */
export function useActiveHeading(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join('|');
  useEffect(() => {
    if (ids.length === 0) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      let current: string | null = null;
      const line = window.innerHeight * 0.3;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // `key` stands for the ids list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

export function Contents({ toc, active }: { toc: readonly TocEntry[]; active: string | null }) {
  const reduce = useReducedMotion();
  if (toc.length < 2) return null;
  const go = (id: string) => {
    try {
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    } catch {
      /* scrolling is a nicety only */
    }
  };
  return (
    <nav aria-labelledby="toc-title">
      <h2 id="toc-title" className="mb-2 px-3 font-display text-xs font-extrabold tracking-wider text-muted uppercase">
        On this page
      </h2>
      <ol className="space-y-0.5 border-l-2 border-line">
        {toc.map((t) => {
          const on = t.id === active;
          return (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                aria-current={on ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(t.id);
                }}
                className={cx(
                  '-ml-0.5 block border-l-2 py-1.5 pr-2 pl-3 text-sm leading-snug transition-colors duration-150',
                  on ? 'border-skill font-semibold text-skill-ink' : 'border-transparent text-muted hover:border-line-strong hover:text-ink',
                )}
              >
                {t.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ------------------------------------------------------------------ practise */

export function PractiseButton({ target, full = false, variant = 'outline' }: { target: PractiseTarget; full?: boolean; variant?: 'outline' | 'soft' | 'skill' }) {
  const meta = QUESTION_TYPE_META[target.type];
  const unit = target.hub === 'reading' ? 'passage' : 'recording';
  return (
    <div className={cx('flex flex-col gap-1.5', full && 'w-full')}>
      <Button variant={variant} icon={Dumbbell} to={target.to} full={full}>
        Practise this question type
      </Button>
      <p className="text-center text-[0.8125rem] text-muted">
        {target.count > 0
          ? `${meta.label}: ${target.count} ${target.count === 1 ? unit : `${unit}s`} to try`
          : `Opens ${target.hub === 'reading' ? 'Reading' : 'Listening'} practice`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ end card */

export interface EndCardProps {
  readAt: number | undefined;
  /** True right after this visit marked it read: plays the little celebration. */
  celebrate: boolean;
  next?: ArticleEntry;
  practise: PractiseTarget | null;
  onMarkRead: () => void;
}

/** The end of the article: "Mark as read" (with its XP), then the next step once it is read. */
export function EndCard({ readAt, celebrate, next, practise, onMarkRead }: EndCardProps) {
  const reduce = useReducedMotion();
  const read = readAt !== undefined;
  return (
    <Card padding="none" className={cx('relative overflow-hidden p-5 sm:p-7', read && 'border-good/40')}>
      {read && celebrate ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <Sparkles size={44} className="absolute top-3 right-4 animate-pop" />
          <Sparkles size={28} className="absolute bottom-6 left-1/3 animate-pop [animation-delay:120ms]" />
        </div>
      ) : null}
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        <div className="relative shrink-0">
          <Mascot mood={read ? 'cheer' : 'read'} size={96} animated={celebrate} />
          {read ? (
            <motion.span
              aria-hidden="true"
              initial={celebrate && !reduce ? { scale: 0, rotate: -30 } : false}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 16, delay: 0.05 }}
              className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full bg-good text-white shadow-raised ring-4 ring-surface"
            >
              <Check className="size-5" strokeWidth={3.5} />
            </motion.span>
          ) : null}
        </div>
        <div className="min-w-0 flex-1" role="status" aria-live="polite">
          {read ? (
            <>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">{celebrate ? 'Nice work. Article read!' : 'You have read this one'}</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">
                {celebrate ? 'It counts towards your daily goal and your guide badges.' : `Marked as read ${formatReadDay(readAt)}.`}
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">You reached the end</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">Mark it as read to tick it off your guide and earn a little XP.</p>
            </>
          )}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
        {read ? (
          next ? (
            <Button size="lg" to={`/guide/article/${next.id}`} iconRight={ArrowRight} className="sm:flex-1">
              Next: {next.title}
            </Button>
          ) : (
            <Button size="lg" to="/guide" icon={BookOpenCheck} className="sm:flex-1">
              Back to the guide
            </Button>
          )
        ) : (
          <Button size="lg" icon={CircleCheck} onClick={onMarkRead} className="sm:flex-1">
            <span>Mark as read</span>
            <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-on-brand/20 px-2 py-0.5 text-sm">
              <XpGem size={14} />+5 XP
            </span>
          </Button>
        )}
        {practise ? (
          <div className="sm:min-w-64">
            <PractiseButton target={practise} full />
          </div>
        ) : null}
      </div>
    </Card>
  );
}

function formatReadDay(at: number | undefined): string {
  if (at === undefined) return '';
  const day = dayKey(at);
  return day === dayKey() ? 'today' : `on ${formatDate(day, 'long')}`;
}

/* ------------------------------------------------------------------ previous / next */

export function PrevNext({ prev, next, shelfLabel }: { prev?: ArticleEntry; next?: ArticleEntry; shelfLabel: string }) {
  if (!prev && !next) return null;
  return (
    <nav aria-label={`More in ${shelfLabel}`} className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      {prev ? (
        <Card to={`/guide/article/${prev.id}`} padding="sm" className="group flex items-center gap-3">
          <ArrowLeft aria-hidden="true" className="size-5 shrink-0 text-skill-ink transition-transform duration-200 group-hover:-translate-x-0.5" />
          <span className="min-w-0">
            <span className="block text-[0.8125rem] font-semibold text-muted">Previous</span>
            <span className="block truncate font-display font-bold text-ink">{prev.title}</span>
          </span>
        </Card>
      ) : (
        <span className="max-sm:hidden" />
      )}
      {next ? (
        <Card to={`/guide/article/${next.id}`} padding="sm" className="group flex items-center justify-end gap-3 text-right">
          <span className="min-w-0">
            <span className="block text-[0.8125rem] font-semibold text-muted">Next in {shelfLabel}</span>
            <span className="block truncate font-display font-bold text-ink">{next.title}</span>
          </span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-skill-ink transition-transform duration-200 group-hover:translate-x-0.5" />
        </Card>
      ) : null}
    </nav>
  );
}
