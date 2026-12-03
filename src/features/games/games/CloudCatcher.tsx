/**
 * Cloud Catcher: guess the hidden word letter by letter from its meaning before Nimbus's six raindrops run out.
 * On-screen letters and the physical keyboard both work.
 */
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { Mascot, type MascotMood } from '@/graphics/art';
import { Badge, Button, Card, Feedback, cx, useReducedMotion } from '@/ui';
import { loadWordPool } from '../content';
import { guessLetter, guessWords, maskWord, startGuess, type GuessState, type GuessWord } from '../logic/rounds';
import type { GameProps, ReviewItem } from '../types';
import { GameHud, RoundPill } from '../ui/Hud';
import { LetterKeyboard, type KeyState } from '../ui/Keyboard';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const WORDS = 5;
const DROPS = 6;

export function CloudCatcher({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadWordPool(seed, 3), [seed]);
  const words = useMemo(() => guessWords(data ?? [], WORDS, seed), [data, seed]);
  if (loading) return <GameLoading tiles={3} />;
  if (error) return <GameError error={error} />;
  if (words.length < 2) return <GameEmpty what="vocabulary decks" />;
  return <Catcher api={api} active={active} words={words} />;
}

function moodFor(state: GuessState): MascotMood {
  if (state.status === 'won') return 'cheer';
  if (state.status === 'lost') return 'sad';
  if (state.misses >= 4) return 'wow';
  if (state.misses >= 1) return 'think';
  return 'happy';
}

/** Nimbus with the drops still held (top) and the ones that have fallen (puddle). */
function RainCloud({ state }: { state: GuessState }) {
  const reduce = useReducedMotion();
  const left = state.maxMisses - state.misses;
  return (
    <div className="relative mx-auto flex w-full max-w-xs flex-col items-center" aria-hidden="true">
      <Mascot mood={moodFor(state)} size={120} animated />
      <div className="mt-1 flex h-9 items-start gap-2">
        {Array.from({ length: state.maxMisses }, (_, i) => (
          <motion.svg
            key={i}
            viewBox="-8 -10 16 20"
            className="h-7 w-5"
            initial={false}
            animate={i < left ? { y: 0, opacity: 1 } : reduce ? { opacity: 0.15 } : { y: 40, opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeIn' }}
          >
            <path d="M0 -9 C 4 -3 7 0 7 4 A 7 7 0 0 1 -7 4 C -7 0 -4 -3 0 -9 Z" className="fill-info stroke-info-ink" strokeWidth={1.2} />
          </motion.svg>
        ))}
      </div>
    </div>
  );
}

function Catcher({ api, active, words }: Pick<GameProps, 'api' | 'active'> & { words: GuessWord[] }) {
  const [index, setIndex] = useState(0);
  const [state, setState] = useState<GuessState>(() => startGuess(words[0]?.word ?? '', DROPS));
  const tally = useRef({ correct: 0, review: [] as ReviewItem[] });
  const next = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const word = words[index];

  const onLetter = useCallback(
    (l: string) => {
      if (!active || !word) return;
      const r = guessLetter(state, l);
      if (r.outcome === 'ignored') return;
      setState(r.state);
      if (r.outcome === 'hit') api.hit(0, 20 * r.found);
      else api.miss();
      if (r.state.status === 'won') {
        tally.current.correct += 1;
        api.hit((r.state.maxMisses - r.state.misses) * 25, 100);
      }
      if (r.state.status === 'lost') {
        tally.current.review.push({ id: word.id, prompt: word.clue, answer: word.word, tag: 'vocabulary' });
      }
      if (r.state.status !== 'playing') window.setTimeout(() => next.current?.focus({ preventScroll: true }), 40);
    },
    [active, api, state, word],
  );

  const advance = () => {
    if (index + 1 >= words.length) {
      api.finish({ correct: tally.current.correct, total: words.length, review: tally.current.review });
      return;
    }
    const n = index + 1;
    setIndex(n);
    setState(startGuess(words[n]?.word ?? '', DROPS));
  };

  const stateOf = (l: string): KeyState => (!state.guessed.includes(l) ? 'unused' : state.word.includes(l) ? 'hit' : 'miss');
  const mask = maskWord(state);
  if (!word) return null;

  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={index / words.length}>
        <RoundPill current={index + 1} total={words.length} />
      </GameHud>
      <div className="flex flex-col gap-4">
        <div className="grid items-center gap-4 sm:grid-cols-[auto_1fr]">
          <RainCloud state={state} />
          <Card padding="md" className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-skill-ink">Meaning</span>
              <Badge size="sm">{word.pos}</Badge>
            </div>
            <p className="text-lg text-ink">{word.clue}</p>
            <p className="text-sm text-muted" aria-live="polite">
              {state.status === 'playing' ? `${state.maxMisses - state.misses} raindrops left` : null}
            </p>
          </Card>
        </div>

        <div className="flex w-full justify-center gap-1 sm:gap-2" role="img" aria-label={`Word: ${mask.map((c) => c ?? 'blank').join(' ')}`}>
          {mask.map((c, i) => (
            <span
              key={i}
              className={cx(
                'grid h-12 max-w-11 min-w-0 flex-1 place-items-center rounded-xl border-b-4 font-display text-2xl font-extrabold uppercase sm:h-14 sm:text-3xl',
                c ? (state.status === 'lost' && !state.guessed.includes(c) ? 'border-bad bg-bad-soft text-bad-ink' : 'border-skill bg-skill-soft text-skill-ink') : 'border-line-strong bg-surface-2',
              )}
            >
              <AnimatePresence>
                {c ? (
                  <motion.span initial={reduce ? false : { scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                    {c}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </span>
          ))}
        </div>

        {state.status === 'playing' ? (
          <LetterKeyboard stateOf={stateOf} onLetter={onLetter} disabled={!active} />
        ) : (
          <div className="flex flex-col gap-3">
            <Feedback state={state.status === 'won' ? 'correct' : 'wrong'} title={state.status === 'won' ? 'You caught it!' : 'The rain ran out'}>
              The word was <strong>{word.word}</strong>.
            </Feedback>
            <Button ref={next} size="lg" full variant="skill" iconRight={ArrowRight} onClick={advance}>
              {index + 1 >= words.length ? 'See my score' : 'Next word'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
