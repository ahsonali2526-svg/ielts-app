/**
 * One exercise of any kind, with its instruction heading. Holds the learner's draft itself and reports it through
 * `onAnswer` (null while incomplete). `state` 'correct' | 'wrong' locks the view and reveals the answer.
 *
 *   <ExerciseView exercise={ex} state={state} onAnswer={setResponse} onSubmit={check} />
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Exercise } from '@/content';
import { cx } from '@/ui';
import type { Seed } from '@/lib/random';
import { isComplete } from './mark';
import type { ExerciseExtras, ExerciseResponse, ExerciseState, PracticeExercise } from './types';
import { GapView } from './views/GapView';
import { MatchView } from './views/MatchView';
import { McqView } from './views/McqView';
import { OrderView } from './views/OrderView';
import { SpotView } from './views/SpotView';

export interface ExerciseViewProps {
  exercise: Exercise;
  /** 'answering' (default) takes input; 'correct' / 'wrong' lock the view and show the answer. */
  state?: ExerciseState;
  /** Every change of the learner's response; null while it is incomplete (so "Check" stays disabled). */
  onAnswer?: (response: ExerciseResponse | null) => void;
  /** Enter pressed in a gap's text field. */
  onSubmit?: () => void;
  /** Start from this response (e.g. to show a reviewed answer). */
  defaultResponse?: ExerciseResponse;
  /** Seed for tile and column shuffles (default: the exercise id). */
  seed?: Seed;
  /** Number keys pick options (default true). Turn off when several views share a page. */
  keyboard?: boolean;
  /** Focus the text field of a gap on mount (default true). */
  autoFocus?: boolean;
  /** Hide the instruction heading (default false). */
  hideInstruction?: boolean;
  className?: string;
}

/** The heading shown above an exercise: the generator's own instruction, else one per kind. */
export function instructionFor(exercise: Exercise): string {
  const extras: ExerciseExtras | undefined = (exercise as PracticeExercise).extras;
  if (extras?.instruction) return extras.instruction;
  switch (exercise.kind) {
    case 'mcq':
      return /_{2,}/.test(exercise.prompt) ? 'Choose the best answer' : 'Choose the right answer';
    case 'gap':
      return 'Complete the sentence';
    case 'order':
      return 'Build the sentence';
    case 'spot':
      return 'Find the mistake';
    case 'match':
      return 'Match the pairs';
  }
}

/** The line under the heading, where the kind needs one. */
function subtitleFor(exercise: Exercise): string | null {
  switch (exercise.kind) {
    case 'order':
      return exercise.prompt ?? 'Put the words in the right order.';
    case 'spot':
      return 'Tap the part with the error, or choose No error.';
    case 'match':
      return exercise.prompt;
    default:
      return null;
  }
}

/** Turn a saved response back into each view's draft. */
function draftFrom(exercise: Exercise, response: ExerciseResponse | undefined): number | string | number[] | null {
  switch (exercise.kind) {
    case 'mcq':
    case 'spot':
      return typeof response === 'number' ? response : null;
    case 'gap':
      return typeof response === 'string' ? response : '';
    case 'order': {
      if (!Array.isArray(response)) return [];
      const used = new Set<number>();
      const out: number[] = [];
      for (const word of response) {
        const i = exercise.tokens.findIndex((t, k) => t === word && !used.has(k));
        if (i >= 0) {
          used.add(i);
          out.push(i);
        }
      }
      return out;
    }
    case 'match':
      return exercise.pairs.map((_, i) => {
        const r = Array.isArray(response) ? response[i] : undefined;
        return typeof r === 'number' ? r : -1;
      });
  }
}

/** The response a view's draft stands for. */
function responseFrom(exercise: Exercise, draft: number | string | number[] | null): ExerciseResponse | null {
  if (draft === null) return null;
  if (exercise.kind === 'order') return Array.isArray(draft) ? draft.map((i) => exercise.tokens[i] ?? '') : null;
  return draft as ExerciseResponse;
}

export function ExerciseView({
  exercise,
  state = 'answering',
  onAnswer,
  onSubmit,
  defaultResponse,
  seed,
  keyboard = true,
  autoFocus = true,
  hideInstruction = false,
  className,
}: ExerciseViewProps) {
  const [draft, setDraft] = useState(() => draftFrom(exercise, defaultResponse));
  const extras = (exercise as PracticeExercise).extras;
  const report = useRef(onAnswer);
  report.current = onAnswer;

  // A new exercise starts a fresh draft.
  const [shown, setShown] = useState(exercise);
  if (shown !== exercise) {
    setShown(exercise);
    setDraft(draftFrom(exercise, defaultResponse));
  }

  useEffect(() => {
    const response = responseFrom(exercise, draft);
    report.current?.(isComplete(exercise, response) ? response : null);
  }, [exercise, draft]);

  const update = useCallback((next: number | string | number[]) => {
    if (state === 'answering') setDraft(next);
  }, [state]);

  const subtitle = subtitleFor(exercise);
  return (
    <div className={cx('flex flex-col gap-5 sm:gap-6', className)}>
      {hideInstruction ? null : (
        <header className="flex flex-col gap-1.5">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[1.75rem]">{instructionFor(exercise)}</h2>
          {subtitle ? <p className="text-[0.9375rem] leading-relaxed text-muted sm:text-base">{subtitle}</p> : null}
        </header>
      )}
      {exercise.kind === 'mcq' ? (
        <McqView key={exercise.id} exercise={exercise} state={state} value={typeof draft === 'number' ? draft : null} onChange={update} keyboard={keyboard} say={extras?.say} />
      ) : exercise.kind === 'gap' ? (
        <GapView key={exercise.id} exercise={exercise} state={state} value={typeof draft === 'string' ? draft : ''} onChange={update} onSubmit={onSubmit} autoFocus={autoFocus} placeholder={extras?.placeholder} />
      ) : exercise.kind === 'order' ? (
        <OrderView key={exercise.id} exercise={exercise} state={state} value={Array.isArray(draft) ? draft : []} onChange={update} seed={seed} />
      ) : exercise.kind === 'spot' ? (
        <SpotView key={exercise.id} exercise={exercise} state={state} value={typeof draft === 'number' ? draft : null} onChange={update} keyboard={keyboard} />
      ) : (
        <MatchView key={exercise.id} exercise={exercise} state={state} value={Array.isArray(draft) ? draft : []} onChange={update} seed={seed} />
      )}
    </div>
  );
}
