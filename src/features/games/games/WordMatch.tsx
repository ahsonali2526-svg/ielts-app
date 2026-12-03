/** Word Match: flip cards to pair each term with its meaning. 6 pairs on phones, 8 on wider screens. */
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { manifest, useContent } from '@/content';
import { shortDefinition } from '@/engine/exercises';
import { play } from '@/lib/sound';
import { cx, TimerPill, useMediaQuery, useReducedMotion, useStopwatch } from '@/ui';
import { loadDeckItems, loadWordPool } from '../content';
import { buildBoard, flip, isSolved, memoryAccuracy, settle, startMemory, type MemoryState } from '../logic/memory';
import { speedBonus } from '../logic/score';
import type { GameProps } from '../types';
import { GameHud } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

export function WordMatch({ api, seed, active, options }: GameProps) {
  const deckId = manifest.vocabDecks.some((d) => d.id === options.deckId) ? options.deckId : undefined;
  const { data, loading, error } = useContent(() => (deckId ? loadDeckItems(deckId) : loadWordPool(seed, 1)), [deckId, seed]);
  const wide = useMediaQuery('(min-width: 640px)');
  // Fixed for the round: turning a phone must not deal a new board mid-game.
  const [pairs] = useState(() => (wide ? 8 : 6));
  const board = useMemo(
    () => buildBoard((data ?? []).map((i) => ({ id: i.id, term: i.term, definition: shortDefinition(i.definition, 70) })), pairs, seed),
    [data, pairs, seed],
  );
  if (loading) return <GameLoading tiles={12} />;
  if (error) return <GameError error={error} />;
  if (board.length < 6) return <GameEmpty what="a deck with at least three words" />;
  return <Board api={api} active={active} board={board} />;
}

function Board({ api, active, board }: Pick<GameProps, 'api' | 'active'> & { board: ReturnType<typeof buildBoard> }) {
  const [state, setState] = useState<MemoryState>(() => startMemory(board));
  const clock = useStopwatch();
  const reduce = useReducedMotion();
  const timer = useRef<number | undefined>(undefined);
  const lastMatchAt = useRef(Date.now());
  const pairs = board.length / 2;

  useEffect(() => {
    if (active) {
      clock.start();
      lastMatchAt.current = Date.now();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onFlip = useCallback(
    (index: number) => {
      if (!active) return;
      const r = flip(state, index);
      if (r.outcome === 'ignored') return;
      window.clearTimeout(timer.current);
      setState(r.state);
      if (r.outcome === 'opened') play('flip');
      if (r.outcome === 'match') {
        api.hit(speedBonus(Date.now() - lastMatchAt.current, { fast: 3000, slow: 12000, max: 50 }));
        lastMatchAt.current = Date.now();
        if (isSolved(r.state)) {
          clock.pause();
          const acc = memoryAccuracy(pairs, r.state.moves);
          // Time bonus: up to 500 for a quick board.
          const timeBonus = Math.max(0, Math.round(500 - clock.seconds * 5));
          window.setTimeout(() => {
            if (timeBonus) api.hit(timeBonus, 0);
            api.finish({ correct: pairs, total: pairs, accuracy: acc, detail: { moves: r.state.moves, pairs } });
          }, 650);
        }
      }
      if (r.outcome === 'mismatch') {
        api.miss();
        timer.current = window.setTimeout(() => setState((s) => settle(s)), 950);
      }
    },
    [active, api, clock, pairs, state],
  );

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={state.matched.length / pairs}>
        <span className="hidden text-sm font-semibold text-muted sm:inline">{state.moves} flips</span>
        <TimerPill seconds={clock.seconds} label="Time" />
      </GameHud>
      <p className="mb-3 text-center text-sm text-muted">Match each word with its meaning.</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Cards">
        {state.cards.map((card, i) => {
          const matched = state.matched.includes(card.pairId);
          const open = matched || state.open.includes(i);
          const wrong = state.mismatch && state.open.includes(i);
          return (
            <li key={card.id} className="aspect-[3/4] [perspective:800px] sm:aspect-[5/4]">
              <motion.button
                type="button"
                onClick={() => onFlip(i)}
                disabled={matched}
                aria-label={open ? `${card.face === 'term' ? 'Word' : 'Meaning'}: ${card.text}` : `Card ${i + 1}, face down`}
                animate={wrong && !reduce ? { x: [0, -5, 5, -3, 0] } : { x: 0 }}
                transition={{ duration: 0.35 }}
                className="relative size-full rounded-2xl focus-visible:outline-offset-2"
              >
                <span
                  className={cx(
                    'absolute inset-0 transition-transform duration-300 [transform-style:preserve-3d]',
                    open && '[transform:rotateY(180deg)]',
                  )}
                >
                  {/* back */}
                  <span className="absolute inset-0 grid place-items-center overflow-hidden rounded-2xl bg-linear-to-br from-skill-from to-skill-to shadow-card [backface-visibility:hidden]">
                    <span className="absolute -top-4 -right-4 size-16 rounded-full bg-surface/15" aria-hidden="true" />
                    <span className="absolute -bottom-6 -left-3 size-20 rounded-full bg-surface/10" aria-hidden="true" />
                    <span className="font-display text-3xl font-extrabold text-white/90" aria-hidden="true">?</span>
                  </span>
                  {/* face */}
                  <span
                    className={cx(
                      'absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center shadow-card [backface-visibility:hidden] [transform:rotateY(180deg)]',
                      matched ? 'border-good bg-good-soft' : wrong ? 'border-bad bg-bad-soft' : 'border-skill bg-surface',
                    )}
                  >
                    <span className={cx('text-xs font-bold tracking-wide uppercase', matched ? 'text-good-ink' : 'text-skill-ink')}>
                      {card.face === 'term' ? 'Word' : 'Meaning'}
                    </span>
                    <span
                      className={cx(
                        'text-ink',
                        card.face === 'term' ? 'font-display text-[15px] font-extrabold break-words sm:text-lg' : 'line-clamp-5 text-[12px] leading-snug sm:text-[13px]',
                      )}
                    >
                      {card.text}
                    </span>
                  </span>
                </span>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
