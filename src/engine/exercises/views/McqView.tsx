/** Multiple choice: big option cards (keys 1-5, arrows), with the chosen option filled into the sentence's gap. */
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { CircleCheck, CircleX } from 'lucide-react';
import type { Exercise } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { play } from '@/lib/sound';
import { GAP_RE } from '../mark';
import type { ExerciseState } from '../types';
import { digitOf, GapSentence, isTypingTarget, KeyHint, SayButton, SHAKE, type Tone } from './shared';

type Mcq = Extract<Exercise, { kind: 'mcq' }>;

export interface McqViewProps {
  exercise: Mcq;
  state: ExerciseState;
  value: number | null;
  onChange: (value: number) => void;
  keyboard: boolean;
  say?: string;
}

/** A prompt that is a single word or short phrase gets the big "word card" treatment. */
export function isWordPrompt(prompt: string): boolean {
  return !GAP_RE.test(prompt) && prompt.length <= 40 && prompt.trim().split(/\s+/).length <= 5 && !/[.?!]$/.test(prompt.trim());
}

export function McqView({ exercise, state, value, onChange, keyboard, say }: McqViewProps) {
  const reduce = useReducedMotion();
  const locked = state !== 'answering';
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = exercise.options.length;
  const wide = exercise.options.some((o) => o.length > 30);

  const choose = (i: number) => {
    if (locked || i < 0 || i >= count) return;
    if (i !== value) play('tap');
    onChange(i);
  };

  // Number keys pick an option from anywhere on the page (not while typing in a field).
  useEffect(() => {
    if (!keyboard || locked) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const d = digitOf(e);
      if (d !== null && d >= 1 && d <= count) {
        e.preventDefault();
        choose(d - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Radio-group keys: arrows move and select; Enter is left to the runner (it means "Check").
  const onOptionKey = (e: ReactKeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (step !== 0) {
      e.preventDefault();
      const next = (i + step + count) % count;
      choose(next);
      refs.current[next]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
    }
  };

  const fill = value !== null ? (exercise.options[value] ?? null) : null;
  const blankTone: Tone = state === 'answering' ? 'filled' : state === 'correct' ? 'good' : 'bad';
  const word = isWordPrompt(exercise.prompt);
  const focusIndex = value ?? 0;

  return (
    <div className="@container flex flex-col gap-5 sm:gap-6">
      {word ? (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-line bg-surface-2 px-5 py-7 sm:py-9">
          <p className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{exercise.prompt}</p>
          {say ? <SayButton text={say} /> : null}
        </div>
      ) : (
        <div className="flex items-start gap-3">
          {say ? <SayButton text={say} className="mt-0.5" /> : null}
          <GapSentence
            text={exercise.prompt}
            fill={fill}
            tone={blankTone}
            className="min-w-0 flex-1 font-display text-xl font-bold leading-relaxed text-ink sm:text-[1.375rem]"
          />
        </div>
      )}

      <div role="radiogroup" aria-label="Options" className={cx('grid gap-3', !wide && count > 2 && '@lg:grid-cols-2')}>
        {exercise.options.map((option, i) => {
          const chosen = value === i;
          const isAnswer = i === exercise.answer;
          const tone: Tone = !locked ? (chosen ? 'filled' : 'idle') : isAnswer ? 'good' : chosen ? 'bad' : 'idle';
          return (
            <motion.button
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={chosen}
              aria-disabled={locked || undefined}
              tabIndex={i === focusIndex ? 0 : -1}
              data-enter-passthrough=""
              onClick={() => choose(i)}
              onKeyDown={(e) => onOptionKey(e, i)}
              animate={!reduce && locked && chosen && !isAnswer ? SHAKE : undefined}
              className={cx(
                'group flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-base font-semibold leading-snug transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150',
                tone === 'idle' && !locked && 'border-line bg-surface text-ink shadow-[0_3px_0_var(--line)] hover:-translate-y-px hover:border-skill/50 hover:bg-skill-soft/40 active:translate-y-0.5 active:shadow-none',
                tone === 'filled' && 'border-skill bg-skill-soft text-skill-ink shadow-[0_3px_0_color-mix(in_oklab,var(--skill)_45%,transparent)]',
                tone === 'good' && 'border-good bg-good-soft text-good-ink shadow-[0_3px_0_color-mix(in_oklab,var(--good)_45%,transparent)]',
                tone === 'bad' && 'border-bad bg-bad-soft text-bad-ink shadow-[0_3px_0_color-mix(in_oklab,var(--bad)_45%,transparent)]',
                tone === 'idle' && locked && 'border-line bg-surface text-muted opacity-60',
                locked && 'cursor-default',
              )}
            >
              <KeyHint active={chosen} tone={tone === 'good' || tone === 'bad' ? tone : undefined}>
                {i + 1}
              </KeyHint>
              <span className="min-w-0 flex-1 break-words">{option}</span>
              {tone === 'good' ? <CircleCheck aria-hidden="true" className="size-5 shrink-0" /> : null}
              {tone === 'bad' ? <CircleX aria-hidden="true" className="size-5 shrink-0" /> : null}
              {locked && (tone === 'good' || tone === 'bad') ? <span className="sr-only">{tone === 'good' ? '(right answer)' : '(your answer)'}</span> : null}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
