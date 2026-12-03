/**
 * Sentence builder: tap (or drag) word tiles from the bank onto the sentence line, tap a placed tile to send it
 * back. Tiles fly between the two with shared layout animation; used tiles leave a ghost so the bank never jumps.
 * Keyboard: Enter or Space moves a tile, Backspace removes the last one, Alt + arrows move a placed tile.
 */
import { useId, useMemo, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { LayoutGroup, motion, type PanInfo } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import type { Exercise } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { play } from '@/lib/sound';
import type { Seed } from '@/lib/random';
import { tileOrder } from '../shuffle';
import type { ExerciseState } from '../types';
import { SHAKE } from './shared';

type Order = Extract<Exercise, { kind: 'order' }>;

export interface OrderViewProps {
  exercise: Order;
  state: ExerciseState;
  /** Indices into `tokens`, in the order placed on the line. */
  value: readonly number[];
  onChange: (placed: number[]) => void;
  seed?: Seed;
}

const TILE =
  'inline-flex h-11 shrink-0 select-none items-center whitespace-nowrap rounded-xl border-2 px-3.5 font-display text-[1.0625rem] font-bold leading-none touch-none';

/** Where a dropped tile should go on the line, from the pointer position and the placed tiles' boxes. */
function insertionIndex(line: HTMLElement, x: number, y: number, skip: number | null): number {
  const tiles = [...line.querySelectorAll<HTMLElement>('[data-line-index]')].filter((t) => Number(t.dataset.lineIndex) !== skip);
  for (const [k, tile] of tiles.entries()) {
    const r = tile.getBoundingClientRect();
    if (y < r.top) return k;
    if (y <= r.bottom && x < r.left + r.width / 2) return k;
  }
  return tiles.length;
}

export function OrderView({ exercise, state, value, onChange, seed }: OrderViewProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const lineRef = useRef<HTMLDivElement>(null);
  const bankRef = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const locked = state !== 'answering';
  const { tokens } = exercise;
  const bank = useMemo(() => tileOrder(tokens, seed ?? exercise.id), [tokens, seed, exercise.id]);
  const placed = value;
  const inLine = new Set(placed);

  const focusSoon = (pick: () => HTMLElement | null | undefined) => {
    requestAnimationFrame(() => pick()?.focus({ preventScroll: true }));
  };

  const add = (i: number, at = placed.length) => {
    if (locked || inLine.has(i)) return;
    const next = [...placed];
    next.splice(at, 0, i);
    play('tap');
    onChange(next);
  };
  const remove = (i: number) => {
    if (locked || !inLine.has(i)) return;
    play('tap');
    onChange(placed.filter((p) => p !== i));
  };
  const move = (i: number, at: number) => {
    const rest = placed.filter((p) => p !== i);
    rest.splice(Math.max(0, Math.min(at, rest.length)), 0, i);
    onChange(rest);
  };

  const tapBank = (i: number) => {
    if (dragged.current) return;
    add(i);
    const left = bank.filter((b) => b !== i && !inLine.has(b));
    focusSoon(() => (left.length > 0 ? bankRef.current?.querySelector<HTMLElement>('[data-bank-index]:not([disabled])') : lineRef.current));
  };
  const tapLine = (i: number) => {
    if (dragged.current) return;
    remove(i);
    focusSoon(() => lineRef.current?.querySelector<HTMLElement>('[data-line-index]') ?? bankRef.current?.querySelector<HTMLElement>(`[data-bank-index="${i}"]`));
  };

  const drop = (i: number, info: PanInfo, fromLine: boolean) => {
    const line = lineRef.current;
    if (!line || locked) return;
    const x = info.point.x - window.scrollX;
    const y = info.point.y - window.scrollY;
    const r = line.getBoundingClientRect();
    const inside = x >= r.left - 16 && x <= r.right + 16 && y >= r.top - 16 && y <= r.bottom + 16;
    if (inside) {
      const at = insertionIndex(line, x, y, fromLine ? i : null);
      if (fromLine) move(i, at);
      else add(i, at);
    } else if (fromLine) {
      remove(i);
    }
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (locked) return;
    if (e.key === 'Backspace' && placed.length > 0) {
      e.preventDefault();
      const last = placed[placed.length - 1];
      if (last !== undefined) remove(last);
    }
  };
  const onLineTileKey = (e: ReactKeyboardEvent<HTMLButtonElement>, i: number, k: number) => {
    if (locked || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    e.stopPropagation();
    move(i, k + (e.key === 'ArrowLeft' ? -1 : 1));
    focusSoon(() => lineRef.current?.querySelector<HTMLElement>(`[data-line-index="${i}"]`));
  };

  const dragProps = (i: number, fromLine: boolean) =>
    locked
      ? {}
      : {
          drag: true as const,
          dragSnapToOrigin: true,
          dragElastic: 0.9,
          whileDrag: { scale: 1.08, zIndex: 30, boxShadow: '0 18px 30px -12px rgb(0 0 0 / 0.35)' },
          onDragStart: () => {
            dragged.current = true;
          },
          onDragEnd: (_: unknown, info: PanInfo) => {
            drop(i, info, fromLine);
            // The click that ends a drag must not also move the tile.
            setTimeout(() => {
              dragged.current = false;
            }, 0);
          },
        };

  const lineTone = state === 'correct' ? 'good' : state === 'wrong' ? 'bad' : 'idle';
  // Once checked with every tile placed, the bank holds only ghosts: drop it so the answer sits close.
  const showBank = !(locked && placed.length === tokens.length);
  const sentence = placed.map((i) => tokens[i]).join(' ');

  return (
    <LayoutGroup id={uid}>
      <div className="flex flex-col gap-6" onKeyDown={onKey}>
        <motion.div
          ref={lineRef}
          role="group"
          tabIndex={-1}
          aria-label={sentence ? `Your sentence: ${sentence}` : 'Your sentence (empty)'}
          animate={!reduce && state === 'wrong' ? SHAKE : undefined}
          className={cx(
            'relative flex flex-wrap content-start gap-x-2 gap-y-3 rounded-2xl border-2 px-3 pt-1.5 pb-3 outline-none transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-skill/25',
            // Two ruled rows to drop tiles on while answering; once checked the line hugs the sentence.
            locked ? 'pt-3' : 'min-h-[7.75rem]',
            lineTone === 'idle' && 'border-transparent',
            lineTone === 'good' && 'border-good/60 bg-good-soft/50',
            lineTone === 'bad' && 'border-bad/60 bg-bad-soft/50',
          )}
          style={locked ? undefined : { backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 3.375rem, var(--line-strong) 3.375rem 3.5rem)', backgroundPositionY: '0.375rem' }}
        >
          {placed.map((i, k) => (
            <motion.button
              key={i}
              layoutId={reduce ? undefined : `${uid}-tile-${i}`}
              layout={!reduce}
              transition={{ type: 'spring', stiffness: 520, damping: 36 }}
              type="button"
              data-line-index={i}
              aria-label={`${tokens[i] ?? ''}, remove from sentence`}
              disabled={locked}
              onClick={() => tapLine(i)}
              onKeyDown={(e) => onLineTileKey(e, i, k)}
              {...dragProps(i, true)}
              className={cx(
                TILE,
                lineTone === 'idle' && 'cursor-grab border-skill/40 bg-surface text-ink shadow-[0_3px_0_color-mix(in_oklab,var(--skill)_35%,var(--line))] active:cursor-grabbing',
                lineTone === 'good' && 'border-good bg-surface text-good-ink shadow-[0_3px_0_color-mix(in_oklab,var(--good)_45%,transparent)]',
                lineTone === 'bad' && 'border-bad bg-surface text-bad-ink shadow-[0_3px_0_color-mix(in_oklab,var(--bad)_45%,transparent)]',
                'disabled:cursor-default',
              )}
            >
              {tokens[i]}
            </motion.button>
          ))}
          {placed.length === 0 ? (
            <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[1.15rem] text-center text-[0.9375rem] font-medium text-faint">
              Tap or drag the words here
            </p>
          ) : null}
        </motion.div>

        {showBank ? (
          <div ref={bankRef} role="group" aria-label="Word bank" className={cx('flex flex-wrap justify-center gap-x-2 gap-y-3 transition-opacity duration-300', locked && 'opacity-40')}>
            {bank.map((i) =>
              inLine.has(i) ? (
                <span key={i} aria-hidden="true" className={cx(TILE, 'border-transparent bg-surface-3 text-transparent')}>
                  {tokens[i]}
                </span>
              ) : (
                <motion.button
                  key={i}
                  layoutId={reduce ? undefined : `${uid}-tile-${i}`}
                  layout={!reduce}
                  transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                  type="button"
                  data-bank-index={i}
                  disabled={locked}
                  onClick={() => tapBank(i)}
                  {...dragProps(i, false)}
                  className={cx(
                    TILE,
                    'cursor-grab border-line bg-surface text-ink shadow-[0_3px_0_var(--line-strong)] hover:-translate-y-px hover:border-skill/50 active:cursor-grabbing disabled:cursor-default disabled:opacity-60',
                  )}
                >
                  {tokens[i]}
                </motion.button>
              ),
            )}
          </div>
        ) : null}

        {state === 'wrong' ? (
          <p className="animate-rise flex items-start gap-2 rounded-2xl bg-good-soft px-4 py-3 text-base font-semibold text-good-ink">
            <ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0" />
            <span>
              <span className="sr-only">Correct order: </span>
              {tokens.join(' ')}
            </span>
          </p>
        ) : null}
      </div>
    </LayoutGroup>
  );
}
