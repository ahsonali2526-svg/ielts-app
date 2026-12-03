/** Error Hunt: two sentences, one with a common mistake. Tap the correct one. 60-second sprint. */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { Feedback, TimerPill, useCountdown, useReducedMotion } from '@/ui';
import { loadMistakeItems } from '../content';
import { errorRounds, type ErrorRound } from '../logic/rounds';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { Choice, useNumberKeys, type ChoiceState } from '../ui/Choice';
import { GameHud } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const SECONDS = 60;

export function ErrorHunt({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadMistakeItems(), []);
  const rounds = useMemo(() => errorRounds(data ?? [], 60, seed), [data, seed]);
  if (loading) return <GameLoading tiles={2} />;
  if (error) return <GameError error={error} />;
  if (rounds.length < 5) return <GameEmpty what="the common mistakes bank" />;
  return <Hunt api={api} active={active} rounds={rounds} />;
}

function Hunt({ api, active, rounds }: Pick<GameProps, 'api' | 'active'> & { rounds: ErrorRound[] }) {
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
  const round = rounds[index];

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
        api.hit(speedBonus(Date.now() - shownAt.current, { fast: 3000, slow: 9000, max: 60 }));
      } else {
        api.miss();
        t.review.push({ id: round.id, prompt: 'Which sentence is correct?', answer: round.options[round.answer], given: round.options[i], why: round.why, tag: round.category });
      }
      window.setTimeout(
        () => {
          if (index + 1 >= rounds.length) {
            end();
            return;
          }
          setPicked(null);
          setIndex((n) => n + 1);
          shownAt.current = Date.now();
        },
        ok ? 450 : 2200,
      );
    },
    [active, api, end, index, picked, round, rounds.length, timer.done],
  );
  useNumberKeys(2, active && picked === null, choose);

  if (!round) return null;
  const stateOf = (i: number): ChoiceState => (picked === null ? 'idle' : i === round.answer ? 'right' : i === picked ? 'wrong' : 'dim');

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit}>
        <TimerPill seconds={timer.seconds} total={SECONDS} warnAt={15} label="Time left" />
      </GameHud>
      <p className="mb-4 text-center font-display text-lg font-bold text-ink">Tap the correct sentence</p>
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="flex flex-col gap-3"
        >
          {round.options.map((s, i) => (
            <Choice key={s} index={i} state={stateOf(i)} onPick={() => choose(i)} disabled={picked !== null || !active} className="min-h-20 text-lg font-medium sm:text-xl">
              {s}
            </Choice>
          ))}
          {picked !== null && picked !== round.answer ? <Feedback state="info" title="Why">{round.why}</Feedback> : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
