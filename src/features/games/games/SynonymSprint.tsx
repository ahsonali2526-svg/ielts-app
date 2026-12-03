/** Synonym Sprint: 60 seconds; a word and four options; pick the synonym. Quick answers earn a speed bonus. */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { TimerPill, useCountdown, useReducedMotion } from '@/ui';
import { loadWordPool } from '../content';
import { synonymRounds, type SynonymRound } from '../logic/rounds';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { Choice, useNumberKeys, type ChoiceState } from '../ui/Choice';
import { GameHud } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const SECONDS = 60;

export function SynonymSprint({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadWordPool(seed, 5), [seed]);
  const rounds = useMemo(() => synonymRounds(data ?? [], 80, seed), [data, seed]);
  if (loading) return <GameLoading tiles={4} />;
  if (error) return <GameError error={error} />;
  if (rounds.length < 5) return <GameEmpty what="words with synonyms" />;
  return <Sprint api={api} active={active} rounds={rounds} />;
}

function Sprint({ api, active, rounds }: Pick<GameProps, 'api' | 'active'> & { rounds: SynonymRound[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const shownAt = useRef(Date.now());
  const tally = useRef({ correct: 0, total: 0, review: [] as ReviewItem[] });
  const reduce = useReducedMotion();
  const end = useCallback(() => {
    const t = tally.current;
    api.finish({ correct: t.correct, total: t.total, review: t.review });
  }, [api]);
  const timer = useCountdown(SECONDS, { onDone: end });
  const round = rounds[index % rounds.length];

  useEffect(() => {
    if (active) {
      timer.start();
      shownAt.current = Date.now();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const choose = useCallback(
    (i: number) => {
      if (!active || picked !== null || !round || timer.done) return;
      setPicked(i);
      const t = tally.current;
      t.total += 1;
      const ok = i === round.answer;
      if (ok) {
        t.correct += 1;
        api.hit(speedBonus(Date.now() - shownAt.current, { fast: 1500, slow: 5000, max: 60 }));
      } else {
        api.miss();
        t.review.push({ id: round.id, prompt: `A synonym of “${round.word}”`, answer: round.synonyms.join(', '), given: round.options[i], tag: 'synonym' });
      }
      window.setTimeout(() => {
        if (index + 1 >= rounds.length) {
          end();
          return;
        }
        setPicked(null);
        setIndex((n) => n + 1);
        shownAt.current = Date.now();
      }, ok ? 380 : 900);
    },
    [active, api, end, index, picked, round, rounds.length, timer.done],
  );
  useNumberKeys(4, active && picked === null, choose);

  if (!round) return null;
  const stateOf = (i: number): ChoiceState =>
    picked === null ? 'idle' : i === round.answer ? 'right' : i === picked ? 'wrong' : 'dim';

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit}>
        <TimerPill seconds={timer.seconds} total={SECONDS} warnAt={15} label="Time left" />
      </GameHud>
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-5"
        >
          <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-skill-from to-skill-to px-6 py-8 text-center text-white shadow-raised sm:py-10">
            <span className="absolute -top-8 -right-8 size-32 rounded-full bg-surface/10" aria-hidden="true" />
            <p className="text-sm font-semibold opacity-90">Which word means the same as</p>
            <p className="mt-1 font-display text-4xl font-extrabold tracking-tight break-words sm:text-5xl">{round.word}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {round.options.map((o, i) => (
              <Choice key={`${index}-${o}`} index={i} state={stateOf(i)} onPick={() => choose(i)} disabled={picked !== null || !active}>
                {o}
              </Choice>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
