/** A big answer button with a number-key hint and right / wrong states (icon + colour, never colour alone). */
import { motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { cx, useReducedMotion } from '@/ui';

export type ChoiceState = 'idle' | 'right' | 'wrong' | 'dim';

export interface ChoiceProps {
  index: number;
  state: ChoiceState;
  onPick: () => void;
  disabled?: boolean;
  children: ReactNode;
  /** Show the 1-4 key hint (hidden on touch-only layouts). */
  hint?: boolean;
  className?: string;
}

export function Choice({ index, state, onPick, disabled, children, hint = true, className }: ChoiceProps) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={onPick}
      disabled={disabled}
      animate={state === 'wrong' && !reduce ? { x: [0, -6, 6, -4, 0] } : state === 'right' && !reduce ? { scale: [1, 1.04, 1] } : {}}
      transition={{ duration: 0.35 }}
      className={cx(
        'group relative flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-semibold shadow-card transition-colors',
        'disabled:cursor-default',
        state === 'idle' && 'border-line bg-surface text-ink hover:border-skill hover:bg-skill-soft/60 active:scale-[0.99]',
        state === 'right' && 'border-good bg-good-soft text-good-ink',
        state === 'wrong' && 'border-bad bg-bad-soft text-bad-ink',
        state === 'dim' && 'border-line bg-surface text-muted opacity-60',
        className,
      )}
    >
      {hint ? (
        <span
          className={cx(
            'hidden size-7 shrink-0 place-items-center rounded-lg border text-xs font-bold sm:grid',
            state === 'idle' ? 'border-line-strong text-muted group-hover:border-skill group-hover:text-skill-ink' : 'border-transparent',
          )}
          aria-hidden="true"
        >
          {index + 1}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">{children}</span>
      {state === 'right' ? <Check className="size-5 shrink-0" strokeWidth={3} aria-label="Right" /> : null}
      {state === 'wrong' ? <X className="size-5 shrink-0" strokeWidth={3} aria-label="Wrong" /> : null}
    </motion.button>
  );
}

/** Number keys 1..n call `onKey(index)` while `enabled`. Ignored inside text fields. */
export function useNumberKeys(n: number, enabled: boolean, onKey: (index: number) => void) {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const i = Number.parseInt(e.key, 10) - 1;
      if (Number.isInteger(i) && i >= 0 && i < n) {
        e.preventDefault();
        onKey(i);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [n, enabled, onKey]);
}
