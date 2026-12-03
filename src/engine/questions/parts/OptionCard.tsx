import type { ChangeEvent } from 'react';
import { cx } from '@/ui';
import { ReviewMark } from './QNumber';

/** correct: chosen and right; wrong: chosen and wrong; missed: the right answer the learner did not choose. */
export type OptionVerdict = 'correct' | 'wrong' | 'missed' | null;

export interface OptionCardProps {
  type: 'radio' | 'checkbox';
  name: string;
  letter: string;
  text: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  locked: boolean;
  /** Quieter look (the choose-two limit is reached); still clickable so the learner gets the hint. */
  dimmed?: boolean;
  verdict?: OptionVerdict;
  /** Accessible name prefix, e.g. "Question 3". */
  label: string;
}

/** An answer option: letter disc, text, a real radio or checkbox underneath, and a review verdict. */
export function OptionCard({ type, name, letter, text, checked, onChange, locked, dimmed = false, verdict = null, label }: OptionCardProps) {
  const review = verdict !== null;
  return (
    <label
      className={cx(
        'group relative flex items-start gap-3 rounded-2xl border-2 px-3.5 py-3 transition-[border-color,background-color,box-shadow,opacity] duration-150',
        locked ? 'cursor-default' : 'cursor-pointer active:scale-[0.995]',
        !review && 'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
        !review && (checked ? 'border-skill bg-skill-soft shadow-[0_10px_22px_-18px_var(--skill)]' : cx('border-line bg-surface', !locked && 'hover:border-skill/50')),
        !review && dimmed && !checked && 'bg-surface-2',
        verdict === 'correct' && 'border-good/70 bg-good-soft',
        verdict === 'wrong' && 'border-bad/70 bg-bad-soft',
        verdict === 'missed' && 'border-dashed border-good/70 bg-surface',
      )}
    >
      <input
        type={type}
        name={name}
        value={letter}
        checked={checked}
        disabled={locked}
        aria-label={`${label}, option ${letter}: ${text}`}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          'mt-px grid size-7 shrink-0 place-items-center border-2 font-display text-[0.8125rem] font-extrabold transition-colors duration-150',
          type === 'radio' ? 'rounded-full' : 'rounded-lg',
          checked && !review && 'border-skill-ink bg-skill-ink text-surface',
          !checked && !review && 'border-line-strong bg-surface text-ink group-hover:border-skill/60',
          !checked && !review && dimmed && 'opacity-50',
          verdict === 'correct' && 'border-good-ink bg-good-ink text-surface',
          verdict === 'wrong' && 'border-bad-ink bg-bad-ink text-surface',
          verdict === 'missed' && 'border-good-ink bg-surface text-good-ink',
        )}
      >
        {letter}
      </span>
      <span className="min-w-0 flex-1 pt-0.5 text-[0.9375rem] leading-snug text-ink">{text}</span>
      {verdict === 'correct' || verdict === 'wrong' ? <ReviewMark ok={verdict === 'correct'} size="sm" className="mt-1" /> : null}
      {verdict === 'missed' ? (
        <span className="mt-0.5 shrink-0 rounded-full bg-good-soft px-2 py-0.5 text-xs font-bold text-good-ink">Answer</span>
      ) : null}
    </label>
  );
}
