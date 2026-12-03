/**
 * Word Scramble: tap (or type) the letters to spell the word; the meaning is the clue. A hint places the next
 * letter for 30 points. A full wrong guess shakes and clears; Skip shows the word.
 */
import { motion } from 'motion/react';
import { ArrowRight, Delete, Lightbulb, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { play } from '@/lib/sound';
import { Button, Card, Feedback, cx, useReducedMotion } from '@/ui';
import { loadWordPool } from '../content';
import { scrambleRounds, type ScrambleRound } from '../logic/rounds';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { GameHud, RoundPill } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const WORDS = 8;
const HINT_COST = 30;

export function WordScramble({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadWordPool(seed, 3), [seed]);
  const rounds = useMemo(() => scrambleRounds(data ?? [], WORDS, seed), [data, seed]);
  if (loading) return <GameLoading tiles={8} />;
  if (error) return <GameError error={error} />;
  if (rounds.length < 3) return <GameEmpty what="vocabulary decks" />;
  return <Scramble api={api} active={active} rounds={rounds} />;
}

function Scramble({ api, active, rounds }: Pick<GameProps, 'api' | 'active'> & { rounds: ScrambleRound[] }) {
  const [index, setIndex] = useState(0);
  /** Indexes into round.letters, in the order placed. */
  const [placed, setPlaced] = useState<number[]>([]);
  const [status, setStatus] = useState<'playing' | 'right' | 'skipped'>('playing');
  const [shake, setShake] = useState(0);
  const [hints, setHints] = useState(0);
  const hintsRef = useRef(0);
  useEffect(() => {
    hintsRef.current = hints;
  }, [hints]);
  const shownAt = useRef(Date.now());
  const tally = useRef({ correct: 0, review: [] as ReviewItem[], hints: 0 });
  const next = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const round = rounds[index];

  useEffect(() => {
    if (active) shownAt.current = Date.now();
  }, [active, index]);

  const built = round ? placed.map((i) => round.letters[i] ?? '').join('') : '';

  const evaluate = useCallback(
    (nextPlaced: number[]) => {
      if (!round) return;
      if (nextPlaced.length < round.word.length) return;
      const word = nextPlaced.map((i) => round.letters[i] ?? '').join('');
      if (word === round.word) {
        tally.current.correct += 1;
        setStatus('right');
        api.hit(hints === 0 ? speedBonus(Date.now() - shownAt.current, { fast: 5000, slow: 25000, max: 80 }) : 0);
        window.setTimeout(() => next.current?.focus({ preventScroll: true }), 40);
      } else {
        api.miss();
        setShake((n) => n + 1);
        // Keep the hinted (correct) prefix, clear the rest.
        // Only when the row is still the full wrong guess: a hint or undo in the meantime has already changed it.
        window.setTimeout(() => setPlaced((p) => (p.length >= round.word.length ? p.slice(0, hintsRef.current) : p)), 500);
      }
    },
    [api, hints, round],
  );

  const place = useCallback(
    (i: number) => {
      if (!active || status !== 'playing' || !round || placed.includes(i) || placed.length >= round.word.length) return;
      play('tap');
      const nextPlaced = [...placed, i];
      setPlaced(nextPlaced);
      evaluate(nextPlaced);
    },
    [active, evaluate, placed, round, status],
  );

  const unplace = (slot: number) => {
    if (status !== 'playing' || slot < hints) return;
    setPlaced((p) => p.slice(0, slot));
  };

  const hint = () => {
    if (!round || status !== 'playing' || hints >= round.word.length - 1) return;
    // Rebuild the correct prefix one letter longer, using unused tiles.
    const want = round.word.slice(0, hints + 1);
    const used = new Set<number>();
    const prefix: number[] = [];
    for (const ch of want) {
      const i = round.letters.findIndex((l, k) => l === ch && !used.has(k));
      if (i < 0) return;
      used.add(i);
      prefix.push(i);
    }
    api.penalty(HINT_COST);
    tally.current.hints += 1;
    setHints((h) => h + 1);
    setPlaced(prefix);
  };

  const skip = () => {
    if (!round || status !== 'playing') return;
    api.miss();
    tally.current.review.push({ id: round.id, prompt: round.clue, answer: round.word, tag: 'spelling' });
    setStatus('skipped');
    window.setTimeout(() => next.current?.focus({ preventScroll: true }), 40);
  };

  const advance = () => {
    if (index + 1 >= rounds.length) {
      api.finish({ correct: tally.current.correct, total: rounds.length, review: tally.current.review, detail: { hints: tally.current.hints } });
      return;
    }
    setIndex((n) => n + 1);
    setPlaced([]);
    setHints(0);
    setStatus('playing');
  };

  // Physical keys: a letter picks the first unused matching tile, Backspace removes the last letter.
  useEffect(() => {
    if (!active || status !== 'playing' || !round) return;
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Backspace') {
        e.preventDefault();
        setPlaced((p) => (p.length > hints ? p.slice(0, -1) : p));
        return;
      }
      if (/^[a-z]$/i.test(e.key)) {
        const i = round.letters.findIndex((l, k) => l === e.key.toLowerCase() && !placed.includes(k));
        if (i >= 0) {
          e.preventDefault();
          place(i);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, hints, place, placed, round, status]);

  if (!round) return null;
  const done = status !== 'playing';

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={index / rounds.length}>
        <RoundPill current={index + 1} total={rounds.length} />
      </GameHud>
      <Card padding="lg" className="flex flex-col items-center gap-6 text-center">
        <div className="flex max-w-prose flex-col gap-1">
          <p className="text-sm font-semibold text-skill-ink">Clue</p>
          <p className="text-lg text-ink">{round.clue}</p>
        </div>

        <motion.div
          key={shake}
          animate={shake && !reduce ? { x: [0, -8, 8, -5, 0] } : {}}
          transition={{ duration: 0.4 }}
          className="flex w-full justify-center gap-1 sm:gap-2"
          aria-label={`Your word: ${built || 'empty'}`}
          role="group"
        >
          {Array.from({ length: round.word.length }, (_, slot) => {
            const letter = status === 'skipped' ? round.word[slot] : placed[slot] !== undefined ? round.letters[placed[slot] ?? 0] : undefined;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => unplace(slot)}
                disabled={done || letter === undefined || slot < hints}
                aria-label={letter ? `Letter ${slot + 1}: ${letter}${slot < hints ? ' (hint)' : ', tap to remove'}` : `Letter ${slot + 1}: empty`}
                className={cx(
                  'grid h-12 max-w-12 min-w-0 flex-1 place-items-center rounded-xl border-b-4 font-display text-2xl font-extrabold uppercase transition-colors sm:h-14',
                  status === 'right' && 'border-good bg-good-soft text-good-ink',
                  status === 'skipped' && 'border-info bg-info-soft text-info-ink',
                  status === 'playing' && (letter ? (slot < hints ? 'border-warn bg-warn-soft text-warn-ink' : 'border-skill bg-skill-soft text-skill-ink') : 'border-line-strong bg-surface-2'),
                )}
              >
                {letter ?? ''}
              </button>
            );
          })}
        </motion.div>

        {!done ? (
          <>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Letters to use">
              {round.letters.map((l, i) => {
                const used = placed.includes(i);
                return (
                  <motion.button
                    key={`${index}-${i}`}
                    type="button"
                    onClick={() => place(i)}
                    disabled={used || !active}
                    initial={reduce ? false : { scale: 0.5, rotate: (i % 2 ? 1 : -1) * 12, opacity: 0 }}
                    animate={{ scale: used ? 0.85 : 1, rotate: used ? 0 : (i % 3) - 1, opacity: used ? 0.25 : 1 }}
                    transition={{ delay: reduce ? 0 : i * 0.03 }}
                    aria-label={`Letter ${l.toUpperCase()}`}
                    className="grid size-12 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to font-display text-2xl font-extrabold text-white uppercase shadow-raised active:scale-95 sm:size-14"
                  >
                    {l}
                  </motion.button>
                );
              })}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="soft" icon={Lightbulb} onClick={hint} disabled={hints >= round.word.length - 1}>
                Hint (−{HINT_COST})
              </Button>
              <Button variant="ghost" icon={Delete} onClick={() => setPlaced((p) => (p.length > hints ? p.slice(0, -1) : p))} disabled={placed.length <= hints}>
                Undo
              </Button>
              <Button variant="ghost" icon={SkipForward} onClick={skip}>Skip</Button>
            </div>
          </>
        ) : (
          <div className="flex w-full max-w-md flex-col gap-3">
            <Feedback state={status === 'right' ? 'correct' : 'info'} title={status === 'right' ? 'Unscrambled!' : 'Here it is'}>
              The word is <strong>{round.word}</strong>.
            </Feedback>
            <Button ref={next} size="lg" full variant="skill" iconRight={ArrowRight} onClick={advance}>
              {index + 1 >= rounds.length ? 'See my score' : 'Next word'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
