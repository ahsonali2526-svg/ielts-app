/**
 * A Learn or Review flashcard session: top bar, the card, the rating buttons and, at the end, the summary.
 * Every rating is scheduled at once with `useSrs.grade` (so leaving early loses nothing); the attempt is recorded
 * once when the session ends.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { RotateCcw, X } from 'lucide-react';
import { haptic, play } from '@/lib/sound';
import { daysUntil } from '@/lib/dates';
import { maxIntervalFor, previewIntervals, type Rating } from '@/lib/srs';
import { useChrome } from '@/shell';
import { useProfile, useProgress, useSrs, type Attempt } from '@/store';
import { Badge, Button, IconButton, ProgressBar, useMediaQuery, useReducedMotion } from '@/ui';
import { cardsFinished, createFlashSession, flashReducer, flashSummary, type StudyCard } from '../logic/session';
import { Flashcard } from './Flashcard';
import { RatingBar } from './RatingBar';
import { SessionEnd } from './SessionEnd';

export interface FlashSessionProps {
  cards: readonly StudyCard[];
  mode: 'learn' | 'review';
  /** Attempt refId: the deck id for Learn, the deck id or "all" for Review. */
  refId: string;
  title: string;
  /** Where the close button and "Done" go. */
  backTo: string;
  /** Learn: the deck the "Quiz these words" button quizzes. */
  quizDeckId?: string;
}

export function FlashSession({ cards, mode, refId, title, backTo, quizDeckId }: FlashSessionProps) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const hover = useMediaQuery('(hover: hover) and (pointer: fine)');
  const [state, dispatch] = useReducer(flashReducer, cards, createFlashSession);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const started = useRef(Date.now());
  const srsCards = useSrs((s) => s.cards);
  const testDate = useProfile((s) => s.profile.testDate);
  const finished = state.done || ended;
  useChrome({ hidden: !finished });

  const current = state.queue[0];
  const intervals = current
    ? previewIntervals(srsCards[current.key], Date.now(), { maxIntervalDays: maxIntervalFor(daysUntil(testDate)) })
    : null;

  const flip = useCallback(() => {
    play('flip');
    dispatch({ type: 'flip' });
  }, []);

  // Guards against grading one card twice (a double tap or a held key landing before the next render).
  const gradedAt = useRef(-1);
  const rate = useCallback(
    (rating: Rating) => {
      if (!current || !state.flipped || gradedAt.current === state.ratings) return;
      gradedAt.current = state.ratings;
      useSrs.getState().grade(current.key, rating);
      play(rating === 'again' ? 'wrong' : 'tap');
      haptic(rating === 'again' ? 'error' : 'tap');
      dispatch({ type: 'rate', rating });
    },
    [current, state.flipped, state.ratings],
  );

  // Record once, when the session ends (naturally or with "Finish here").
  useEffect(() => {
    if (!finished || attempt || state.ratings === 0) return;
    const summary = flashSummary(state);
    play('complete');
    const saved = useProgress.getState().recordAttempt({
      kind: 'vocabulary',
      refId,
      title,
      mode,
      seconds: Math.max(1, Math.round((Date.now() - started.current) / 1000)),
      total: summary.seen,
      correct: summary.known,
      detail: { again: summary.counts.again, hard: summary.counts.hard, good: summary.counts.good, easy: summary.counts.easy },
    });
    setAttempt(saved);
  }, [finished, attempt, state, refId, title, mode]);

  // Keyboard: Space / Enter flip, 1-4 rate.
  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      // Buttons and links handle their own Space / Enter.
      const control = target?.closest('button, a[href], [role="button"]');
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') {
        if (control) return;
        e.preventDefault();
        flip();
      } else if (state.flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const rating = (['again', 'hard', 'good', 'easy'] as const)[Number(e.key) - 1];
        if (rating) rate(rating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, flip, rate, state.flipped]);

  if (finished) {
    if (state.ratings === 0) {
      return <SessionEnd empty mode={mode} title={title} backTo={backTo} state={state} attempt={null} studied={cards} />;
    }
    return <SessionEnd mode={mode} title={title} backTo={backTo} state={state} attempt={attempt} quizDeckId={quizDeckId} studied={cards} />;
  }

  const done = cardsFinished(state);
  const againLeft = state.queue.filter((c) => (state.returns[c.key] ?? 0) > 0).length;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-6 pt-3 sm:px-6 sm:pt-6">
      <header className="flex items-center gap-3">
        <IconButton
          label={state.ratings > 0 ? 'Finish here' : 'Close'}
          icon={X}
          variant="ghost"
          onClick={() => (state.ratings > 0 ? setEnded(true) : navigate(backTo))}
        />
        <ProgressBar value={done} max={Math.max(1, state.total)} size="md" glow className="flex-1" aria-label={`${done} of ${state.total} cards done`} />
        <span className="font-display text-[0.9375rem] font-bold text-muted tabular">
          {Math.min(done + 1, state.total)}/{state.total}
        </span>
      </header>
      <div className="mt-3 flex min-h-7 items-center justify-between gap-2">
        <p className="truncate text-[0.875rem] font-semibold text-muted">
          {title}
          {mode === 'review' && refId === 'all' && current ? <span className="font-normal text-faint"> · {current.deckTitle}</span> : null}
        </p>
        {againLeft > 0 ? (
          <Badge tone="warn" size="sm" icon={RotateCcw}>
            {againLeft} coming back
          </Badge>
        ) : null}
      </div>

      <main className="flex flex-1 flex-col justify-center py-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {current ? (
            <motion.div
              key={`${current.key}-${state.ratings}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60, scale: 0.95 }}
              transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Flashcard card={current} flipped={state.flipped} onFlip={flip} keyHints={hover} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      <footer className="sticky bottom-0 -mx-4 bg-linear-to-t from-bg from-75% to-transparent px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-6 sm:-mx-6 sm:px-6">
        {state.flipped && intervals ? (
          <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            <p className="mb-2 hidden text-center text-[0.875rem] font-semibold text-muted sm:block">How well did you know it?</p>
            <RatingBar intervals={intervals} onRate={rate} keyHints={hover} />
          </motion.div>
        ) : (
          <Button size="lg" full variant="skill" onClick={flip}>
            Show the answer
          </Button>
        )}
      </footer>
    </div>
  );
}
