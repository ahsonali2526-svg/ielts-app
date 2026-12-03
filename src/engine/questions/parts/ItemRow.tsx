import { useCallback, type ReactNode } from 'react';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { isAnswered } from '../kinds';
import type { QState } from './QNumber';

/** Visual state of a question number: review verdict, else current, else answered. */
export function useItemState(n: number): QState {
  const { answers, active, mode, result } = useQuestions();
  const entry = mode === 'review' ? result?.items[n] : undefined;
  if (entry) return entry.ok ? 'correct' : 'wrong';
  if (active === n) return 'active';
  return isAnswered(answers[n]) ? 'answered' : 'idle';
}

/** One question's row: registers itself for keyboard and palette navigation and tints while it is the current one. */
export function ItemRow({
  n,
  ns,
  divider = true,
  children,
  className,
}: {
  n: number;
  /** Extra numbers this row stands for (multiple-select). */
  ns?: readonly number[];
  /** Hairline above every row but the first. It sits on a square wrapper so it never curves with the tinted row. */
  divider?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { register, activate, active, mode } = useQuestions();
  // A stable key, so a new `ns` array with the same numbers does not re-register the row on every render.
  const nsKey = ns?.join(',') ?? '';
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return undefined;
      const extra = nsKey ? nsKey.split(',').map(Number) : [];
      const undo = [n, ...extra.filter((x) => x !== n)].map((x) => register(x, el));
      return () => undo.forEach((fn) => fn());
    },
    [register, n, nsKey],
  );
  const current = active === n || (ns?.includes(active ?? -1) ?? false);
  return (
    <div className={cx(divider && 'border-t border-line/70 first:border-t-0')}>
      <div
        ref={ref}
        data-q={n}
        tabIndex={-1}
        onFocus={(event) => {
          // A focused control inside reports its own number (multiple-select reports the group's first).
          if (event.target === event.currentTarget || !ns) activate(n);
          else activate(ns.includes(active ?? -1) ? (active ?? n) : n);
        }}
        className={cx(
          '-mx-3 scroll-mt-24 rounded-2xl px-3 py-3.5 outline-none transition-colors duration-200 sm:-mx-4 sm:px-4',
          current && mode === 'answer' ? 'bg-skill-soft/55' : 'bg-transparent',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
