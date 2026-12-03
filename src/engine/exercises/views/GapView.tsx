/** Gap fill: the sentence with an inline input, a hint chip, and quick-pick chips when the hint lists the choices. */
import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CircleCheck, Lightbulb } from 'lucide-react';
import type { Exercise } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { GAP_RE } from '../mark';
import type { ExerciseState } from '../types';
import { SHAKE } from './shared';

type Gap = Extract<Exercise, { kind: 'gap' }>;

export interface GapViewProps {
  exercise: Gap;
  state: ExerciseState;
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  autoFocus: boolean;
  placeholder?: string;
}

/**
 * "a / an / the" or "by / until" are choices the learner can tap; "(not / eat)" (in brackets) and "(boil)" are
 * base words to change, shown as a plain hint.
 */
export function hintChoices(hint: string | undefined): string[] | null {
  if (!hint || /[()]/.test(hint)) return null;
  const parts = hint.split(/\s+\/\s+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 5 || parts.some((p) => p.split(/\s+/).length > 3)) return null;
  return parts;
}

const stripBrackets = (s: string) => s.trim().replace(/^\((.*)\)$/, '$1');

export function GapView({ exercise, state, value, onChange, onSubmit, autoFocus, placeholder }: GapViewProps) {
  const reduce = useReducedMotion();
  const input = useRef<HTMLInputElement>(null);
  const locked = state !== 'answering';
  const at = exercise.prompt.search(GAP_RE);
  const before = at >= 0 ? exercise.prompt.slice(0, at) : `${exercise.prompt} `;
  const after = at >= 0 ? exercise.prompt.slice(at).replace(GAP_RE, '') : '';
  const choices = hintChoices(exercise.hint);
  const expected = exercise.answers[0] ?? '';
  const width = Math.min(26, Math.max(5, expected.length + 1, value.length + 1, (placeholder ?? '').length + 1));

  useEffect(() => {
    if (autoFocus && !locked) input.current?.focus({ preventScroll: true });
  }, [autoFocus, locked]);

  return (
    <div className="flex flex-col gap-5">
      <p className="font-display text-xl font-bold leading-[2.6rem] text-ink sm:text-[1.375rem]">
        {before}
        <motion.span className="inline-flex max-w-full items-center gap-1.5 align-middle" animate={!reduce && state === 'wrong' ? SHAKE : undefined}>
          <input
            ref={input}
            type="text"
            value={value}
            readOnly={locked}
            aria-label="Your answer for the gap"
            aria-invalid={state === 'wrong' || undefined}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onSubmit?.();
              }
            }}
            style={{ width: `calc(${width}ch + 1.5rem)` }}
            className={cx(
              'h-11 max-w-full rounded-xl border-2 px-3 text-center font-display text-lg font-bold outline-none transition-[border-color,background-color,box-shadow] duration-150 placeholder:font-semibold placeholder:text-faint',
              state === 'answering' && 'border-skill/45 bg-surface text-skill-ink shadow-[inset_0_2px_0_var(--line)] focus:border-skill focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_18%,transparent)]',
              state === 'correct' && 'border-good bg-good-soft text-good-ink',
              state === 'wrong' && 'border-bad bg-bad-soft text-bad-ink line-through decoration-2',
            )}
          />
          {state === 'correct' ? <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-good" /> : null}
          {state === 'wrong' ? (
            <span className="animate-pop inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-good-soft px-3 py-1 text-lg text-good-ink ring-2 ring-good/40">
              <ArrowRight aria-hidden="true" className="size-4" />
              <span className="sr-only">Answer: </span>
              {expected}
            </span>
          ) : null}
        </motion.span>
        {after}
      </p>

      {choices ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choices">
          {choices.map((c) => {
            const picked = value.trim().toLowerCase() === c.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                disabled={locked}
                aria-pressed={picked}
                onClick={() => {
                  onChange(c);
                  input.current?.focus({ preventScroll: true });
                }}
                className={cx(
                  'min-h-11 rounded-full border-2 px-4 text-base font-semibold transition-colors duration-150 disabled:opacity-60',
                  picked ? 'border-skill bg-skill-soft text-skill-ink' : 'border-line bg-surface text-ink shadow-[0_2px_0_var(--line)] hover:border-skill/50',
                )}
              >
                {c}
              </button>
            );
          })}
        </div>
      ) : exercise.hint ? (
        <p className="inline-flex max-w-full items-start gap-2 self-start rounded-2xl bg-warn-soft px-3.5 py-2 text-[0.9375rem] font-medium leading-snug text-warn-ink">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            <span className="font-bold">Hint: </span>
            {stripBrackets(exercise.hint)}
          </span>
        </p>
      ) : null}
    </div>
  );
}
