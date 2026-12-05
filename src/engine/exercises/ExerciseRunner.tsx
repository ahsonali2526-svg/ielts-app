/**
 * The practice loop: one exercise at a time, "Check" (Enter) -> feedback -> "Continue", a review round for wrong
 * answers, a streak counter, optional hearts and a summary. Fully keyboard operable; works from 360px.
 *
 *   <ExerciseRunner exercises={lesson.exercises} title={lesson.title} onFinish={save} onExit={() => navigate(-1)} />
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Exercise } from '@/content';
import { askConfirm, cx, EmptyState, skillScopeClass, useReducedMotion, type SkillScopeKey } from '@/ui';
import { Mascot } from '@/graphics/art';
import { useChrome } from '@/shell';
import { useBackHandler } from '@/lib/backStack';
import { haptic, play } from '@/lib/sound';
import { xpFor, type ActivityKind } from '@/lib/gamification';
import { shuffle as shuffleList, type Seed } from '@/lib/random';
import { ExerciseView, instructionFor } from './ExerciseView';
import { answerText, isComplete, markExercise, responseText } from './mark';
import { createSession, reviewCount, sessionProgress, sessionReducer, sessionResult } from './session';
import type { ExerciseResponse, RunnerResult } from './types';
import { feedbackTitle, isMilestone, reactionMood } from './runner/copy';
import { Dock } from './runner/Dock';
import { OutOfHearts, ReviewIntro } from './runner/Interlude';
import { Summary } from './runner/Summary';
import { TopBar } from './runner/TopBar';

export interface ExerciseRunnerProps {
  exercises: readonly Exercise[];
  /** Shown under the progress bar and on the summary. */
  title?: string;
  /** Shuffle the exercise order (seeded by `seed`, fresh for each "Practise again"). */
  shuffle?: boolean;
  seed?: Seed;
  /** Hearts. Running out offers a refill, never a dead end. Leave out for none. */
  lives?: number;
  /** Bring wrong answers back once at the end (default true). */
  review?: boolean;
  /** Colour scope (default: the surrounding Page's skill). */
  skill?: SkillScopeKey;
  /** Activity kind and mode for the summary's XP preview (default 'grammar'). The real award comes from recordAttempt. */
  xpKind?: ActivityKind;
  xpMode?: string;
  /** Hide the app's navigation (sidebar, top bar, tab bar) while the runner is mounted, like a focused lesson. Default true. */
  focus?: boolean;
  /** Called once per session, when the summary appears. */
  onFinish: (result: RunnerResult) => void;
  /** The close button (asks first when answers would be lost). Without it, no close button shows. */
  onExit?: () => void;
  /** The summary's "Done" button (default: `onExit`). */
  onDone?: () => void;
  className?: string;
}

export function ExerciseRunner(props: ExerciseRunnerProps) {
  const { exercises, shuffle = false, seed, focus = true, skill, className } = props;
  useChrome({ hidden: focus });
  const [round, setRound] = useState(0);
  // New exercises (or "Practise again") start a fresh session: the key below remounts it. Compared by id, so a
  // parent that builds the list inline on every render does not reset the session.
  const signature = exercises.map((e) => e.id).join('\u0001');
  const [seen, setSeen] = useState(signature);
  const [generation, setGeneration] = useState(0);
  if (seen !== signature) {
    setSeen(signature);
    setGeneration((g) => g + 1);
  }
  const ordered = useMemo(() => (shuffle ? shuffleList(exercises, `${String(seed ?? 'runner')}|${round}`) : [...exercises]), [exercises, shuffle, seed, round]);

  return (
    <div className={cx('mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 sm:px-6', skillScopeClass(skill), className)}>
      {exercises.length === 0 ? (
        <div className="py-12">
          <EmptyState art={<Mascot mood="think" size={120} />} title="No exercises here yet" body="New practice is on its way. Try another lesson for now." />
        </div>
      ) : (
        <RunnerSession key={`${generation}-${round}`} {...props} ordered={ordered} round={round} onAgain={() => setRound((r) => r + 1)} />
      )}
    </div>
  );
}

interface SessionProps extends ExerciseRunnerProps {
  ordered: Exercise[];
  round: number;
  onAgain: () => void;
}

const isInteractive = (el: Element) => el.closest('button, a, input, textarea, select, summary, [role="button"], [contenteditable="true"]') !== null;

/**
 * The current exercise as a focusable, labelled group. It focuses itself when it mounts: with AnimatePresence in
 * "wait" mode the new exercise only mounts after the old one has slid out, so focusing from the runner's own
 * effect would land on the leaving element and drop focus to <body>. Gap views focus their field instead.
 */
function Stage({ label, takeFocus, children }: { label: string; takeFocus: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (takeFocus) ref.current?.focus({ preventScroll: true });
  }, [takeFocus]);
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={label} className="outline-none">
      {children}
    </div>
  );
}

function RunnerSession({ ordered, round, onAgain, title, seed, lives, review = true, xpKind = 'grammar', xpMode, onFinish, onExit, onDone }: SessionProps) {
  const reduce = useReducedMotion();
  const [state, dispatch] = useReducer(sessionReducer, ordered, (list) => createSession(list, { lives, review }));
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const [last, setLast] = useState({ correct: false, expected: '', n: round * 3 });
  const [result, setResult] = useState<RunnerResult | null>(null);
  const startedAt = useRef(Date.now());
  const reported = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLElement>(null);
  // The answer count at the last check: a double click (or Enter plus a click) in one frame marks only once.
  const checkedAt = useRef(-1);
  const asking = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const item = state.items[state.index];
  const progress = sessionProgress(state);
  const ready = item !== undefined && isComplete(item.exercise, response);

  const check = useCallback(
    (skipped = false) => {
      if (!item || state.phase !== 'answering' || (!skipped && !ready)) return;
      if (checkedAt.current === state.answers.length) return;
      checkedAt.current = state.answers.length;
      const correct = !skipped && markExercise(item.exercise, response);
      const expected = answerText(item.exercise);
      play(correct ? 'correct' : 'wrong');
      haptic(correct ? 'success' : 'error');
      setLast((l) => ({ correct, expected, n: l.n + 1 }));
      dispatch({ type: 'check', correct, skipped, given: skipped ? '' : responseText(item.exercise, response), expected });
    },
    [item, state.phase, state.answers.length, ready, response],
  );

  const next = useCallback(() => {
    setResponse(null);
    dispatch({ type: 'continue' });
  }, []);

  const requestExit = useCallback(async () => {
    if (!onExit || asking.current) return;
    if (state.answers.length > 0 && state.phase !== 'done') {
      asking.current = true;
      const leave = await askConfirm({
        title: 'Leave this practice?',
        message: 'Your answers in this session will not be saved.',
        confirmLabel: 'Leave',
        cancelLabel: 'Keep going',
        tone: 'danger',
      });
      asking.current = false;
      if (!leave || !mounted.current) return;
    }
    onExit();
  }, [onExit, state.answers.length, state.phase]);

  // The phone's Back button asks the same "Leave this practice?" question once there are answers to lose; before
  // that (or after the summary) it simply goes back like anywhere else.
  useBackHandler(() => {
    if (state.answers.length === 0 || state.phase === 'done') return false;
    void requestExit();
    return true;
  }, Boolean(onExit));

  // Enter: the primary action of the moment, unless a control handles it natively (buttons, links, fields).
  // Escape: the close button. Keys from outside the runner (a dialog, the page around it) are left alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const inside = target === null || target === document.body || rootRef.current?.contains(target) === true;
      if (e.key === 'Escape') {
        if (!inside || e.defaultPrevented || e.repeat || !onExit) return;
        e.preventDefault();
        void requestExit();
        return;
      }
      if (e.key !== 'Enter' || e.repeat || !inside) return;
      const passthrough = target?.closest('[data-enter-passthrough]') != null;
      if (!passthrough && (e.defaultPrevented || (target !== null && isInteractive(target)))) return;
      if (state.phase === 'answering') check();
      else if (state.phase === 'checked') next();
      else if (state.phase === 'review-intro') dispatch({ type: 'start-review' });
      else if (state.phase === 'out-of-lives') dispatch({ type: 'refill' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.phase, check, next, onExit, requestExit]);

  // Focus follows the flow: Continue after a check; each new exercise focuses itself (see Stage).
  useEffect(() => {
    if (state.phase === 'checked') continueRef.current?.focus({ preventScroll: true });
  }, [state.phase]);
  useEffect(() => {
    if (state.phase !== 'answering') return;
    const root = rootRef.current;
    if (root && root.getBoundingClientRect().top < -8) root.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, [state.index, state.phase, reduce]);

  // The end: build the result once, play the fanfare and report it.
  useEffect(() => {
    if (state.phase !== 'done' || reported.current) return;
    reported.current = true;
    const r = sessionResult(state, (Date.now() - startedAt.current) / 1000);
    setResult(r);
    play('complete');
    onFinish(r);
  }, [state, onFinish]);

  if (result) {
    const xp = xpFor({ kind: xpKind, mode: xpMode, correct: result.correct, total: result.total });
    return <Summary result={result} xp={xp} title={title} onAgain={onAgain} onDone={onDone ?? onExit} />;
  }

  const stepKey = `${state.index}-${state.phase === 'review-intro' || state.phase === 'out-of-lives' ? state.phase : 'exercise'}`;
  const slide = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, x: 36 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -36 } };
  const viewState = state.phase === 'checked' ? (last.correct ? 'correct' : 'wrong') : 'answering';

  return (
    <div ref={rootRef} className="flex flex-1 flex-col">
      <TopBar
        done={progress.done}
        total={progress.total}
        streak={state.streak}
        lives={state.lives}
        maxLives={state.maxLives}
        onClose={onExit ? () => void requestExit() : undefined}
        title={title}
        review={item?.round === 'review' && state.phase !== 'review-intro'}
      />
      <main className="flex flex-1 flex-col pt-6 pb-10 sm:pt-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={stepKey} {...slide} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
            {state.phase === 'review-intro' ? (
              <ReviewIntro count={reviewCount(state)} onStart={() => dispatch({ type: 'start-review' })} />
            ) : state.phase === 'out-of-lives' ? (
              <OutOfHearts onRefill={() => dispatch({ type: 'refill' })} onFinish={() => dispatch({ type: 'finish' })} />
            ) : item ? (
              <Stage label={`Question ${Math.min(progress.total, state.index + 1)} of ${progress.total}: ${instructionFor(item.exercise)}`} takeFocus={item.exercise.kind !== 'gap'}>
                <ExerciseView
                  exercise={item.exercise}
                  state={viewState}
                  onAnswer={setResponse}
                  onSubmit={() => (state.phase === 'answering' ? check() : next())}
                  seed={`${String(seed ?? '')}|${item.exercise.id}|${round}|${item.round}`}
                />
              </Stage>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>
      {item && (state.phase === 'answering' || state.phase === 'checked') ? (
        <Dock
          phase={state.phase}
          ready={ready}
          onCheck={() => check()}
          onSkip={() => check(true)}
          onContinue={next}
          correct={last.correct}
          title={feedbackTitle(last.correct, state.streak, last.n)}
          mood={reactionMood(last.correct, state.streak, last.n)}
          milestone={last.correct && isMilestone(state.streak)}
          expected={last.expected}
          explanation={item.exercise.explanation}
          continueRef={continueRef}
          last={state.index + 1 >= state.items.length}
        />
      ) : null}
    </div>
  );
}
