import type { HTMLAttributes, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/lib/cx';

/* ------------------------------------------------------------------ Dots */

export interface DotsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** How many steps there are. */
  count: number;
  /** Zero-based index of the current step. */
  current: number;
  /** Makes the dots clickable (carousels, flashcards). */
  onSelect?: (index: number) => void;
  /** What one step is called, for screen readers ("Card", "Question"). Default "Step". */
  noun?: string;
}

/** Compact position indicator: "you are on 3 of 7". */
export function Dots({ count, current, onSelect, noun = 'Step', className, ...rest }: DotsProps) {
  const total = Math.max(0, Math.floor(count));
  const dotClass = (index: number) =>
    cx(
      'h-2 rounded-full transition-[width,background-color] duration-300 ease-out',
      index === current ? 'w-6 bg-skill' : index < current ? 'w-2 bg-skill/45' : 'w-2 bg-line-strong',
    );
  if (!onSelect) {
    return (
      <div {...rest} role="img" aria-label={`${noun} ${Math.min(current + 1, total)} of ${total}`} className={cx('inline-flex items-center gap-1.5', className)}>
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={dotClass(index)} />
        ))}
      </div>
    );
  }
  return (
    <div {...rest} role="group" aria-label={`${noun}s`} className={cx('inline-flex items-center gap-1.5', className)}>
      {Array.from({ length: total }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-label={`${noun} ${index + 1} of ${total}`}
          aria-current={index === current ? 'step' : undefined}
          onClick={() => onSelect(index)}
          className="relative grid h-6 place-items-center before:absolute before:-inset-x-0.5 before:-inset-y-2.5 before:content-['']"
        >
          <span className={dotClass(index)} />
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Stepper */

export interface StepItem {
  label: ReactNode;
  description?: ReactNode;
}

export interface StepperProps extends Omit<HTMLAttributes<HTMLOListElement>, 'onSelect'> {
  steps: readonly (string | StepItem)[];
  /** Zero-based index of the current step. Earlier steps show as done. */
  current: number;
  /** Lets the learner jump back to a finished step. */
  onSelect?: (index: number) => void;
  /** Hide labels on phones except for the current step. Default true. */
  compact?: boolean;
}

/** Numbered progress through a short flow (onboarding, a mock test's four sections). */
export function Stepper({ steps, current, onSelect, compact = true, className, ...rest }: StepperProps) {
  return (
    <ol {...rest} className={cx('flex w-full items-start', className)}>
      {steps.map((step, index) => {
        const item: StepItem = typeof step === 'string' ? { label: step } : step;
        const done = index < current;
        const active = index === current;
        const clickable = onSelect !== undefined && done;
        const marker = (
          <span
            className={cx(
              'tabular grid size-9 shrink-0 place-items-center rounded-full border-2 font-display [word-spacing:0.06em] text-sm font-extrabold transition-colors duration-200',
              done && 'border-skill-ink bg-skill-ink text-surface',
              active && 'border-skill bg-skill-soft text-skill-ink shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_18%,transparent)]',
              !done && !active && 'border-line-strong bg-surface text-faint',
            )}
          >
            {done ? <Check aria-hidden="true" className="size-4" strokeWidth={3.5} /> : index + 1}
          </span>
        );
        const text = (
          <span className={cx('mt-2 block px-1 text-center', compact && !active && 'max-sm:sr-only')}>
            <span className={cx('block text-[0.8125rem] font-bold leading-tight', active ? 'text-ink' : done ? 'text-muted' : 'text-faint')}>{item.label}</span>
            {item.description !== undefined ? <span className="mt-0.5 block text-xs leading-tight text-muted max-sm:hidden">{item.description}</span> : null}
          </span>
        );
        return (
          <li key={index} aria-current={active ? 'step' : undefined} className="relative flex min-w-0 flex-1 flex-col items-center">
            {index > 0 ? (
              <span aria-hidden="true" className={cx('absolute right-1/2 top-[1.0625rem] mr-[1.375rem] h-0.5 w-[calc(100%-2.75rem)] rounded-full', index <= current ? 'bg-skill-ink' : 'bg-line-strong')} />
            ) : null}
            {clickable ? (
              <button type="button" onClick={() => onSelect(index)} className="flex flex-col items-center rounded-2xl">
                {marker}
                {text}
              </button>
            ) : (
              <>
                {marker}
                {text}
              </>
            )}
            <span className="sr-only">{done ? '(done)' : active ? '(current)' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}
