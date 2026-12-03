/**
 * Spot the error: tap the part of the sentence with the mistake, or "No error". After checking, the wrong part is
 * struck through and the correction appears beside it. Keys: arrows move, 1-8 pick a part, 0 picks "No error".
 */
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { CheckCheck, CircleCheck, CircleX } from 'lucide-react';
import type { Exercise } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { play } from '@/lib/sound';
import type { ExerciseState } from '../types';
import { digitOf, isTypingTarget, SHAKE } from './shared';

type Spot = Extract<Exercise, { kind: 'spot' }>;

export interface SpotViewProps {
  exercise: Spot;
  state: ExerciseState;
  /** Chosen segment, -1 for "No error", null for none yet. */
  value: number | null;
  onChange: (value: number) => void;
  keyboard: boolean;
}

export function SpotView({ exercise, state, value, onChange, keyboard }: SpotViewProps) {
  const reduce = useReducedMotion();
  const locked = state !== 'answering';
  const { segments, errorIndex, correction } = exercise;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Focus order: every segment, then "No error" (stored at index segments.length).
  const total = segments.length + 1;

  const choose = (v: number) => {
    if (locked) return;
    if (v !== value) play('tap');
    onChange(v);
  };

  useEffect(() => {
    if (!keyboard || locked) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const d = digitOf(e);
      if (d === null) return;
      if (d === 0) choose(-1);
      else if (d <= segments.length) choose(d - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onKeyNav = (e: ReactKeyboardEvent<HTMLButtonElement>, slot: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      e.preventDefault();
      const next = (slot + step + total) % total;
      choose(next === segments.length ? -1 : next);
      refs.current[next]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
    }
  };

  const focusSlot = value === null ? 0 : value < 0 ? segments.length : value;
  const noErrorChosen = value === -1;
  const noErrorIsAnswer = errorIndex === -1;

  return (
    <div className="flex flex-col gap-5">
      <motion.div
        role="radiogroup"
        aria-label="Parts of the sentence"
        animate={!reduce && state === 'wrong' ? SHAKE : undefined}
        className="rounded-3xl border border-line bg-surface-2 px-4 py-5 font-display text-xl font-bold leading-[2.9rem] text-ink sm:px-6 sm:text-[1.375rem]"
      >
        {segments.map((seg, i) => {
          const chosen = value === i;
          const isError = i === errorIndex;
          const reveal = locked && isError;
          const wrongPick = locked && chosen && !isError;
          return (
            <span key={i} className="inline">
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={chosen}
                aria-disabled={locked || undefined}
                tabIndex={i === focusSlot ? 0 : -1}
                data-enter-passthrough=""
                onClick={() => choose(i)}
                onKeyDown={(e) => onKeyNav(e, i)}
                className={cx(
                  'rounded-xl px-1.5 py-1 [box-decoration-break:clone] transition-[background-color,color,box-shadow] duration-150',
                  !locked && !chosen && 'underline decoration-line-strong decoration-dashed decoration-2 underline-offset-[6px] hover:bg-skill-soft hover:text-skill-ink',
                  !locked && chosen && 'bg-skill-soft text-skill-ink shadow-[inset_0_0_0_2px_var(--skill)]',
                  reveal && 'bg-bad-soft text-bad-ink line-through decoration-bad decoration-[3px]',
                  wrongPick && 'bg-surface-3 text-muted shadow-[inset_0_0_0_2px_var(--bad)]',
                  locked && !reveal && !wrongPick && 'text-ink',
                  locked && 'cursor-default',
                )}
              >
                {seg}
              </button>
              {reveal && correction ? (
                <span className="animate-pop mx-1 inline-flex items-center gap-1 rounded-xl bg-good-soft px-2 py-0.5 align-baseline text-good-ink shadow-[inset_0_0_0_2px_var(--good)]">
                  <span className="sr-only">should be </span>
                  {correction}
                </span>
              ) : null}{' '}
            </span>
          );
        })}
      </motion.div>

      <button
        ref={(el) => {
          refs.current[segments.length] = el;
        }}
        type="button"
        role="radio"
        aria-checked={noErrorChosen}
        aria-disabled={locked || undefined}
        tabIndex={focusSlot === segments.length ? 0 : -1}
        data-enter-passthrough=""
        onClick={() => choose(-1)}
        onKeyDown={(e) => onKeyNav(e, segments.length)}
        className={cx(
          'inline-flex min-h-12 items-center gap-2 self-start rounded-2xl border-2 px-4 text-base font-semibold transition-colors duration-150',
          !locked && !noErrorChosen && 'border-line bg-surface text-ink shadow-[0_3px_0_var(--line)] hover:border-skill/50',
          !locked && noErrorChosen && 'border-skill bg-skill-soft text-skill-ink',
          locked && noErrorIsAnswer && 'border-good bg-good-soft text-good-ink',
          locked && !noErrorIsAnswer && noErrorChosen && 'border-bad bg-bad-soft text-bad-ink',
          locked && !noErrorIsAnswer && !noErrorChosen && 'border-line bg-surface text-muted opacity-60',
          locked && 'cursor-default',
        )}
      >
        {locked && noErrorIsAnswer ? <CircleCheck aria-hidden="true" className="size-5" /> : locked && noErrorChosen ? <CircleX aria-hidden="true" className="size-5" /> : <CheckCheck aria-hidden="true" className="size-5" />}
        No error
      </button>
    </div>
  );
}
