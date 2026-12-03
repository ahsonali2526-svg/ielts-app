/**
 * A Part 2 cue card drawn like the real task card: a paper card with a folded corner, the topic, "You should say:"
 * and the bullet points, the last ("and explain ...") set apart because it carries the talk's reflection.
 */
import { Badge, cx } from '@/ui';
import { categoryMeta } from '../logic/topics';
import '../speaking.css';

export interface CueCardSheetProps {
  title: string;
  bullets: readonly string[];
  category?: string;
  /** Smaller type for side panels. */
  compact?: boolean;
  className?: string;
}

export function CueCardSheet({ title, bullets, category, compact = false, className }: CueCardSheetProps) {
  const meta = category ? categoryMeta(category) : null;
  const last = bullets.length - 1;
  return (
    <article
      aria-label="Part 2 task card"
      className={cx('relative overflow-hidden rounded-3xl border border-line-strong bg-surface shadow-raised', compact ? 'p-5' : 'p-6 sm:p-8', className)}
    >
      <span aria-hidden="true" className="c9-sp-fold absolute top-0 right-0 size-9 rounded-bl-2xl" />
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-linear-to-b from-skill-from to-skill-to" />
      <div className="mb-3 flex flex-wrap items-center gap-2 pr-8">
        <span className="font-display text-xs font-extrabold tracking-[0.14em] text-skill-ink uppercase">Part 2 · Task card</span>
        {meta ? (
          <Badge size="sm" tone="neutral" icon={meta.icon}>
            {meta.label}
          </Badge>
        ) : null}
      </div>
      <h2 className={cx('text-balance font-display font-extrabold leading-snug tracking-tight text-ink', compact ? 'text-lg' : 'text-xl sm:text-2xl')}>{title}</h2>
      <div className="c9-sp-paper mt-3">
        <p className={cx('font-semibold text-muted', compact ? 'text-sm' : 'text-[0.9375rem]')}>You should say:</p>
        <ul className={cx('mt-1.5 flex flex-col', compact ? 'gap-1 text-[0.9375rem]' : 'gap-1.5 text-base sm:text-[1.0625rem]')}>
          {bullets.map((b, i) => (
            <li key={b} className={cx('flex items-baseline gap-2.5 leading-relaxed text-ink', i === last && last > 0 && 'mt-1 font-semibold')}>
              <span aria-hidden="true" className={cx('mt-[0.55em] size-1.5 shrink-0 rounded-full', i === last ? 'bg-skill' : 'bg-faint')} />
              {b}
            </li>
          ))}
        </ul>
      </div>
      {!compact ? <p className="mt-4 text-sm text-muted">You will have to talk about the topic for one to two minutes. You have one minute to think about what you are going to say.</p> : null}
    </article>
  );
}
