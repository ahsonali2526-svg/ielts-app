/** Small pieces shared by the guide screens: shelf art, article card, highlight, facts note, mini illustrations. */
import { memo, type ReactNode } from 'react';
import { Check, Clock, ShieldCheck } from 'lucide-react';
import type { ArticleEntry } from '@/content';
import facts from '@/data/facts.json';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { SkillArt, StudyDeskScene } from '@/graphics/art';
import { formatDate, isDayKey } from '@/lib/dates';
import { Badge, Card, cx } from '@/ui';
import { highlightParts, type ShelfId } from './logic';

/* ------------------------------------------------------------------ art */

const SHELF_ART: Record<Exclude<ShelfId, 'study'>, Parameters<typeof SkillArt>[0]['skill']> = {
  overview: 'guide',
  listening: 'listening',
  reading: 'reading',
  writing: 'writing',
  speaking: 'speaking',
  'vocab-grammar': 'vocabulary',
  'test-day': 'mock',
};

/**
 * The illustration of a shelf: the skill emblem, or the study desk (cropped into the same disc) for Study.
 * The wrapper sets the size (`size-14`, `w-full` ...); the art fills it. (Art SVGs carry `display: block`, so
 * responsive show/hide classes belong on this wrapper, never on the SVG.)
 */
export const ShelfArt = memo(function ShelfArt({ shelf, className }: { shelf: ShelfId; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('relative block aspect-square shrink-0', className)}>
      {shelf === 'study' ? (
        <span className="absolute inset-[4%] overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_0_0_1px_var(--line)]">
          <span className="absolute top-1/2 left-1/2 block w-[190%] -translate-x-[46%] -translate-y-[52%]">
            <StudyDeskScene animated={false} />
          </span>
        </span>
      ) : (
        <SkillArt skill={SHELF_ART[shelf]} size={96} className="h-full w-full" />
      )}
    </span>
  );
});

/** Two tilted cards, "Myth" and "Truth": the Myths vs facts illustration. */
export function FlipCardsArt({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx('relative h-24 w-28', className)}>
      <div className="absolute top-2 left-1 flex h-[4.5rem] w-16 -rotate-12 flex-col justify-between rounded-xl border border-bad/30 bg-bad-soft p-2 shadow-card">
        <span className="font-display text-xs font-extrabold tracking-wide text-bad-ink uppercase">Myth</span>
        <span className="space-y-1">
          <span className="block h-1 w-full rounded-full bg-bad/30" />
          <span className="block h-1 w-2/3 rounded-full bg-bad/30" />
        </span>
      </div>
      <div className="absolute top-3 right-1 flex h-[4.5rem] w-16 rotate-6 flex-col justify-between rounded-xl border border-good/30 bg-good-soft p-2 shadow-raised">
        <span className="flex items-center justify-between font-display text-xs font-extrabold tracking-wide text-good-ink uppercase">
          Truth
          <Check className="size-3" strokeWidth={3} />
        </span>
        <span className="space-y-1">
          <span className="block h-1 w-full rounded-full bg-good/35" />
          <span className="block h-1 w-4/5 rounded-full bg-good/35" />
          <span className="block h-1 w-1/2 rounded-full bg-good/35" />
        </span>
      </div>
    </div>
  );
}

/** A question bubble and an answer bubble: the FAQ illustration. */
export function BubblesArt({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx('relative h-24 w-28', className)}>
      <div className="absolute top-1 left-0 grid h-12 w-16 place-items-center rounded-2xl rounded-bl-md bg-linear-to-br from-skill-from to-skill-to font-display text-2xl font-extrabold text-white shadow-raised">
        ?
      </div>
      <div className="absolute right-0 bottom-1 w-[4.75rem] space-y-1.5 rounded-2xl rounded-br-md border border-line bg-surface p-2.5 shadow-card">
        <span className="block h-1.5 w-full rounded-full bg-skill/35" />
        <span className="block h-1.5 w-4/5 rounded-full bg-line-strong" />
        <span className="block h-1.5 w-3/5 rounded-full bg-line-strong" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ highlight */

/** Text with the typed search words marked. */
export function Highlight({ text, query }: { text: string; query: string }) {
  const parts = highlightParts(text, query);
  if (parts.length === 1 && !parts[0]?.hit) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-[0.3em] bg-skill-soft px-0.5 text-skill-ink [box-decoration-break:clone]">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/* ------------------------------------------------------------------ article card */

export interface ArticleCardProps {
  article: ArticleEntry;
  /** 1-based position on its shelf (shelves). */
  number?: number;
  /** Small label shown instead of the number (search results show the shelf name). */
  eyebrow?: string;
  read: boolean;
  query?: string;
  /** Heading level of the title (h4 under a shelf heading). */
  headingLevel?: 'h3' | 'h4';
  className?: string;
}

/** One article on a shelf or in search results: number, title, summary, minutes, question type and a read tick. */
export function ArticleCard({ article, number, eyebrow, read, query = '', headingLevel: Heading = 'h3', className }: ArticleCardProps) {
  const type = article.questionType ? QUESTION_TYPE_META[article.questionType] : undefined;
  return (
    <Card to={`/guide/article/${article.id}`} padding="none" className={cx('group flex h-full flex-col p-4 sm:p-5', className)}>
      <div className="flex min-h-8 items-center gap-2">
        {number !== undefined ? (
          <span
            className={cx(
              'tabular grid size-8 shrink-0 place-items-center rounded-xl font-display text-sm font-extrabold transition-transform duration-200 group-hover:scale-105',
              read ? 'bg-good-soft text-good-ink' : 'bg-skill-soft text-skill-ink',
            )}
          >
            {read ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : number}
          </span>
        ) : null}
        {eyebrow ? (
          <span className="inline-flex items-center gap-1.5 font-display text-[0.8125rem] font-bold text-skill-ink">
            <span aria-hidden="true" className="size-2 rounded-full bg-skill" />
            {eyebrow}
          </span>
        ) : null}
        {type ? (
          <Badge tone="skill" size="sm" className="min-w-0 truncate">
            {type.short}
          </Badge>
        ) : null}
      </div>
      <Heading className="mt-3 line-clamp-2 font-display text-[1.0625rem] leading-snug font-bold text-ink [word-spacing:0.04em]">
        <Highlight text={article.title} query={query} />
      </Heading>
      <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-muted">
        <Highlight text={article.summary} query={query} />
      </p>
      <div className="mt-auto flex items-center gap-3 pt-4 text-[0.8125rem] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Clock aria-hidden="true" className="size-3.5" />
          {article.minutes} min read
        </span>
        {read ? (
          <span className="ml-auto inline-flex items-center gap-1 text-good-ink">
            <Check aria-hidden="true" className="size-3.5" strokeWidth={3} />
            Read
          </span>
        ) : null}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ facts note */

/** The day the canonical facts were last checked, or null when facts.json does not say. */
export function factsCheckedDay(source: unknown = facts): string | null {
  if (typeof source !== 'object' || source === null || !('lastVerified' in source)) return null;
  const day = (source as { lastVerified: unknown }).lastVerified;
  return isDayKey(day) ? day : null;
}

/** "Facts last checked ..." line for screens that state rules about the test. */
export function FactsNote({ className, children }: { className?: string; children?: ReactNode }) {
  const day = factsCheckedDay();
  if (!day) return null;
  return (
    <p className={cx('flex items-start gap-2 text-[0.8125rem] leading-relaxed text-muted', className)}>
      <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-good" />
      <span>
        Facts last checked on <strong className="font-semibold text-ink">{formatDate(day, 'long')}</strong> against official IELTS
        sources. Rules can change, so confirm the details with your test centre. {children}
      </span>
    </p>
  );
}
