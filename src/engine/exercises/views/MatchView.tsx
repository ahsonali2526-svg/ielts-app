/**
 * Match pairs: tap an item on the left, then its partner on the right (either side first). Joined pairs lock
 * together in a shared colour with a numbered badge (so colour is never the only signal); tap a joined item to
 * undo it. After checking, right pairs turn green and wrong ones show their real partner.
 */
import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { CircleCheck, CircleX } from 'lucide-react';
import type { Exercise } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { play } from '@/lib/sound';
import type { Seed } from '@/lib/random';
import { wrongPairs } from '../mark';
import { columnOrder } from '../shuffle';
import type { ExerciseState } from '../types';
import { SHAKE } from './shared';

type Match = Extract<Exercise, { kind: 'match' }>;

export interface MatchViewProps {
  exercise: Match;
  state: ExerciseState;
  /** For each left item, the content index of its right partner, or -1. */
  value: readonly number[];
  onChange: (value: number[]) => void;
  seed?: Seed;
}

/** Pair colours borrow the skill scopes, so they follow both themes from the tokens. */
const PAIR_SCOPES = ['skill-vocabulary', 'skill-writing', 'skill-games', 'skill-guide', 'skill-listening', 'skill-speaking'] as const;

type Side = 'left' | 'right';

export function MatchView({ exercise, state, value, onChange, seed }: MatchViewProps) {
  const reduce = useReducedMotion();
  const locked = state !== 'answering';
  const { pairs } = exercise;
  const rightOrder = useMemo(() => columnOrder(pairs.map((p) => p[1]), seed ?? exercise.id), [pairs, seed, exercise.id]);
  const board = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ side: Side; index: number } | null>(null);
  // Colour slot per left index, in the order pairs were made (stable while other pairs change).
  const [slots, setSlots] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    let n = 0;
    value.forEach((r, l) => {
      if (r >= 0) init[l] = n++;
    });
    return init;
  });

  const wrong = useMemo(() => new Set(locked ? wrongPairs(exercise, value) : []), [locked, exercise, value]);
  const leftOf = (right: number) => value.findIndex((r) => r === right);

  const join = (left: number, right: number) => {
    const next = value.map((r) => (r === right ? -1 : r));
    next[left] = right;
    setSlots((prev) => {
      const kept: Record<number, number> = {};
      for (const [l, s] of Object.entries(prev)) {
        const li = Number(l);
        if (li !== left && (next[li] ?? -1) >= 0) kept[li] = s;
      }
      const used = new Set(Object.values(kept));
      let slot = 0;
      while (used.has(slot)) slot += 1;
      return { ...kept, [left]: slot };
    });
    setActive(null);
    play('flip');
    onChange(next);
    // With every pair joined, park focus on the board so Enter means "Check" rather than undoing a pair.
    if (next.every((r) => r >= 0)) requestAnimationFrame(() => board.current?.focus({ preventScroll: true }));
  };

  const unjoin = (left: number) => {
    onChange(value.map((r, l) => (l === left ? -1 : r)));
  };

  const tap = (side: Side, index: number) => {
    if (locked) return;
    const joinedLeft = side === 'left' ? ((value[index] ?? -1) >= 0 ? index : -1) : leftOf(index);
    if (joinedLeft >= 0) {
      // Undo the pair and keep the tapped item selected, ready to be joined again.
      unjoin(joinedLeft);
      setActive({ side, index });
      play('tap');
      return;
    }
    if (active && active.side !== side) {
      if (side === 'left') join(index, active.index);
      else join(active.index, index);
      return;
    }
    play('tap');
    setActive(active && active.side === side && active.index === index ? null : { side, index });
  };

  const item = (side: Side, index: number, text: string) => {
    const left = side === 'left' ? index : leftOf(index);
    const joined = left >= 0 && (value[left] ?? -1) >= 0;
    const slot = joined ? slots[left] : undefined;
    const isActive = active?.side === side && active.index === index;
    const bad = locked && joined && wrong.has(left);
    const good = locked && joined && !bad;
    // After checking, every left item that is not right shows its real partner, including ones left unjoined
    // (a skip): the feedback banner leaves long match answers out, so this is where the answer lives.
    const partner = side === 'left' && locked && !good ? pairs[index]?.[1] : undefined;
    return (
      <motion.button
        key={`${side}-${index}`}
        type="button"
        aria-pressed={isActive || joined}
        aria-disabled={locked || undefined}
        onClick={() => tap(side, index)}
        animate={!reduce && bad ? SHAKE : undefined}
        className={cx(
          'relative flex min-h-14 w-full items-start gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left text-[0.9375rem] font-semibold leading-snug transition-[background-color,border-color,color,box-shadow,transform] duration-150 sm:px-4 sm:py-3 sm:text-base',
          slot !== undefined && !locked && PAIR_SCOPES[slot % PAIR_SCOPES.length],
          !joined && !isActive && !locked && 'border-line bg-surface text-ink shadow-[0_3px_0_var(--line)] hover:-translate-y-px hover:border-skill/50',
          !joined && isActive && 'border-skill bg-skill-soft text-skill-ink shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_20%,transparent)]',
          joined && !locked && 'border-skill bg-skill-soft text-skill-ink shadow-[0_3px_0_color-mix(in_oklab,var(--skill)_40%,transparent)]',
          good && 'border-good bg-good-soft text-good-ink',
          bad && 'border-bad bg-bad-soft text-bad-ink',
          locked && !joined && 'border-line bg-surface text-muted',
          locked && 'cursor-default',
        )}
      >
        {joined && !locked && slot !== undefined ? (
          <span aria-hidden="true" className="animate-pop mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-skill-ink text-[0.6875rem] font-extrabold text-surface">
            {slot + 1}
          </span>
        ) : null}
        {good ? <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" /> : null}
        {bad ? <CircleX aria-hidden="true" className="mt-0.5 size-5 shrink-0" /> : null}
        <span className="min-w-0 flex-1">
          {text}
          {joined && !locked && slot !== undefined ? <span className="sr-only"> (pair {slot + 1})</span> : null}
          {partner ? (
            <span className="mt-1 block text-[0.8125rem] font-semibold text-good-ink">
              <span className="sr-only">Right partner: </span>→ {partner}
            </span>
          ) : null}
        </span>
      </motion.button>
    );
  };

  return (
    <div ref={board} role="group" tabIndex={-1} aria-label="Match the pairs" className="grid grid-cols-2 items-start gap-2.5 outline-none sm:gap-4">
      <div role="group" aria-label="Left column" className="flex flex-col gap-2.5 sm:gap-3">
        {pairs.map(([l], i) => item('left', i, l))}
      </div>
      <div role="group" aria-label="Right column" className="flex flex-col gap-2.5 sm:gap-3">
        {rightOrder.map((r) => item('right', r, pairs[r]?.[1] ?? ''))}
      </div>
    </div>
  );
}
