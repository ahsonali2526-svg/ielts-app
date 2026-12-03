import { Check, X } from 'lucide-react';
import { cx } from '@/ui';

export type QState = 'idle' | 'answered' | 'active' | 'correct' | 'wrong';

const LOOK: Record<QState, string> = {
  idle: 'bg-surface-3 text-ink',
  answered: 'bg-skill-soft text-skill-ink ring-1 ring-inset ring-skill/30',
  active: 'bg-skill-ink text-surface',
  correct: 'bg-good-soft text-good-ink ring-1 ring-inset ring-good/35',
  wrong: 'bg-bad-soft text-bad-ink ring-1 ring-inset ring-bad/35',
};

/** The question-number tile at the start of every question. */
export function QNumber({ n, state = 'idle', className }: { n: number; state?: QState; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-grid h-7 min-w-7 shrink-0 place-items-center rounded-lg px-1.5 font-display text-[0.8125rem] font-extrabold leading-none tabular transition-colors duration-150',
        LOOK[state],
        className,
      )}
    >
      {n}
    </span>
  );
}

/** Round correct / wrong marker with a spoken label (never colour alone). */
export function ReviewMark({ ok, size = 'md', className }: { ok: boolean; size?: 'sm' | 'md'; className?: string }) {
  const Icon = ok ? Check : X;
  return (
    <span className={cx('inline-grid shrink-0 place-items-center rounded-full text-surface', ok ? 'bg-good-ink' : 'bg-bad-ink', size === 'sm' ? 'size-5' : 'size-6', className)}>
      <Icon aria-hidden="true" className={size === 'sm' ? 'size-3.5' : 'size-4'} strokeWidth={3} />
      <span className="sr-only">{ok ? 'Correct' : 'Incorrect'}</span>
    </span>
  );
}
