/**
 * Collocation Connect: join the two halves of natural word partners against a 90-second clock.
 * Tap a start, then its ending (either order works). Clear a board of four to get the next one.
 */
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { play } from '@/lib/sound';
import { shuffle } from '@/lib/random';
import { TimerPill, cx, useCountdown, useReducedMotion } from '@/ui';
import { loadCollocations } from '../content';
import { collocationRounds, toHalves, type Halves } from '../logic/builders';
import type { GameProps, ReviewItem } from '../types';
import { GameHud } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const SECONDS = 90;
const SIZE = 4;

export function CollocationConnect({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadCollocations(), []);
  const boards = useMemo(() => collocationRounds(toHalves(data ?? []), 30, SIZE, seed), [data, seed]);
  if (loading) return <GameLoading tiles={8} />;
  if (error) return <GameError error={error} />;
  if (boards.length < 1) return <GameEmpty what="collocation decks" />;
  return <Connect api={api} active={active} boards={boards} seed={seed} />;
}

type Side = 'left' | 'right';

function Connect({ api, active, boards, seed }: Pick<GameProps, 'api' | 'active' | 'seed'> & { boards: Halves[][] }) {
  const [boardIndex, setBoardIndex] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [sel, setSel] = useState<{ side: Side; id: string } | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const tally = useRef({ correct: 0, total: 0, review: [] as ReviewItem[], boards: 0 });
  const reduce = useReducedMotion();
  const board = boards[boardIndex] ?? [];
  const rights = useMemo(() => shuffle(board, `${seed}|${boardIndex}`), [board, seed, boardIndex]);

  const end = useCallback(() => {
    const t = tally.current;
    api.finish({ correct: t.correct, total: Math.max(t.total, 1), review: t.review, detail: { boards: t.boards } });
  }, [api]);
  const timer = useCountdown(SECONDS, { onDone: end });

  useEffect(() => {
    if (active) timer.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const tryPair = (leftId: string, rightId: string) => {
    const t = tally.current;
    t.total += 1;
    setSel(null);
    if (leftId === rightId) {
      t.correct += 1;
      api.hit();
      const nextDone = [...done, leftId];
      setDone(nextDone);
      if (nextDone.length >= board.length) {
        t.boards += 1;
        api.hit(50, 50); // board bonus
        window.setTimeout(() => {
          if (boardIndex + 1 >= boards.length) {
            end();
            return;
          }
          setBoardIndex((n) => n + 1);
          setDone([]);
        }, 450);
      }
    } else {
      api.miss();
      const h = board.find((b) => b.id === leftId);
      const given = board.find((b) => b.id === rightId);
      if (h && !t.review.some((r) => r.id === h.id)) {
        t.review.push({ id: h.id, prompt: `${h.left} …`, answer: h.whole, given: given ? `${h.left} ${given.right}` : undefined, why: h.definition, tag: 'collocation' });
      }
      setWrong([`left:${leftId}`, `right:${rightId}`]);
      window.setTimeout(() => setWrong([]), 500);
    }
  };

  const tap = (side: Side, id: string) => {
    if (!active || timer.done || done.includes(id)) return;
    if (!sel || sel.side === side) {
      play('tap');
      setSel(sel && sel.side === side && sel.id === id ? null : { side, id });
      return;
    }
    if (side === 'right') tryPair(sel.id, id);
    else tryPair(id, sel.id);
  };

  const item = (side: Side, h: Halves) => {
    const key = `${side}:${h.id}`;
    const isDone = done.includes(h.id);
    const selected = sel?.side === side && sel.id === h.id;
    const isWrong = wrong.includes(key);
    return (
      <motion.li key={key} layout={!reduce} className="list-none">
        <motion.button
          type="button"
          onClick={() => tap(side, h.id)}
          disabled={isDone || !active}
          aria-pressed={selected}
          aria-label={`${side === 'left' ? 'Start' : 'Ending'}: ${side === 'left' ? h.left : h.right}${isDone ? ', matched' : ''}`}
          animate={isWrong && !reduce ? { x: [0, -6, 6, -3, 0] } : isDone ? { scale: 0.96, opacity: 0.55 } : { scale: 1, opacity: 1 }}
          transition={{ duration: 0.3 }}
          className={cx(
            'flex min-h-14 w-full items-center rounded-2xl border-2 px-3 py-2 font-semibold shadow-card transition-colors sm:px-4',
            side === 'left' ? 'justify-end text-right' : 'justify-start text-left',
            isDone && 'border-good bg-good-soft text-good-ink',
            isWrong && 'border-bad bg-bad-soft text-bad-ink',
            !isDone && !isWrong && selected && 'border-transparent bg-linear-to-br from-skill-from to-skill-to text-white shadow-glow',
            !isDone && !isWrong && !selected && 'border-line bg-surface text-ink hover:border-skill',
          )}
        >
          {isDone && side === 'right' ? <Check className="mr-1.5 size-4 shrink-0" strokeWidth={3} aria-hidden="true" /> : null}
          {side === 'left' ? h.left : h.right}
          {isDone && side === 'left' ? <Check className="ml-1.5 size-4 shrink-0" strokeWidth={3} aria-hidden="true" /> : null}
        </motion.button>
      </motion.li>
    );
  };

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit}>
        <span className="hidden text-sm font-semibold text-muted sm:inline">Board {boardIndex + 1}</span>
        <TimerPill seconds={timer.seconds} total={SECONDS} warnAt={20} label="Time left" />
      </GameHud>
      <p className="mb-4 text-center text-sm text-muted">Tap a start, then the ending that goes with it.</p>
      <AnimatePresence mode="wait">
        <motion.div
          key={boardIndex}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -30 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-2 gap-3 sm:gap-6"
        >
          <ul className="flex flex-col gap-3" aria-label="Starts">{board.map((h) => item('left', h))}</ul>
          <ul className="flex flex-col gap-3" aria-label="Endings">{rights.map((h) => item('right', h))}</ul>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
