import { useCallback, type KeyboardEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import type { QuestionItem } from '@/content';
import { fitsWordLimit, parseWordLimit } from '@/content/text';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { gapWidth } from '../text';
import { ReviewMark } from './QNumber';

export interface GapInputProps {
  item: QuestionItem;
  wordLimit?: string;
  /** id of the group's word-limit chip, read out with the input. */
  describedBy?: string;
  /** Block (full-width) instead of inline in running text: short-answer questions. */
  block?: boolean;
}

/** A typed gap: number badge inside, sized to the answer, Enter or Tab moves on to the next question. */
export function GapInput({ item, wordLimit, describedBy, block = false }: GapInputProps) {
  const { answers, setAnswer, locked, mode, result, offset, active, activate, register, focusStep } = useQuestions();
  const value = answers[item.n] ?? '';
  const display = item.n + offset;
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  const limit = parseWordLimit(wordLimit);
  const over = !entry && limit !== null && value.trim() !== '' && !fitsWordLimit(value, limit);
  const isActive = active === item.n;

  const ref = useCallback((el: HTMLElement | null) => (el ? register(item.n, el) : undefined), [register, item.n]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      focusStep(item.n, 1);
    } else if (event.key === 'Tab' && !locked && !event.altKey && !event.ctrlKey && !event.metaKey) {
      // Answer mode only: in review, Tab must reach the explanation and "Show in text" buttons in between.
      if (focusStep(item.n, event.shiftKey ? -1 : 1)) event.preventDefault();
    }
  };

  const tone = entry
    ? entry.ok
      ? 'border-good/70 bg-good-soft'
      : 'border-bad/70 bg-bad-soft'
    : over
      ? 'border-warn bg-warn-soft/60'
      : value
        ? 'border-skill/55 bg-surface'
        : 'border-line-strong bg-surface-2';

  return (
    <span className={cx(block ? 'flex flex-wrap items-center gap-x-2 gap-y-1.5' : 'inline')}>
      <span
        ref={ref}
        data-q={item.n}
        className={cx(
          'relative isolate mx-0.5 inline-flex h-[2.125rem] max-w-full items-center gap-1 rounded-xl border-2 pl-1.5 align-middle transition-[border-color,background-color,box-shadow] duration-150',
          'focus-within:border-skill focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_18%,transparent)]',
          isActive && !entry && 'border-skill/70',
          tone,
          entry ? 'pr-1.5' : 'pr-0.5',
          block && 'w-full max-w-md',
        )}
        onFocus={() => activate(item.n)}
      >
        <span aria-hidden="true" className={cx('inline-grid h-6 min-w-6 place-items-center rounded-md px-1 font-display text-xs font-extrabold tabular', entry ? (entry.ok ? 'bg-good-ink text-surface' : 'bg-bad-ink text-surface') : 'bg-surface-3 text-muted')}>
          {display}
        </span>
        <input
          type="text"
          data-focus-target=""
          value={value}
          readOnly={locked}
          aria-readonly={locked || undefined}
          aria-label={`Question ${display}`}
          aria-describedby={describedBy}
          aria-invalid={over || (entry ? !entry.ok : undefined) || undefined}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          onChange={(event) => setAnswer(item.n, event.target.value)}
          onKeyDown={onKeyDown}
          style={block ? undefined : { width: `${gapWidth(item.answer, value)}ch` }}
          className={cx(
            'h-full min-w-0 bg-transparent px-1 text-base font-medium text-ink outline-none placeholder:text-faint',
            block && 'flex-1',
            locked && 'cursor-default',
          )}
        />
        {over ? (
          <span title={`Over the limit: ${wordLimit ?? ''}`} className="inline-grid place-items-center pr-1 text-warn-ink">
            <TriangleAlert aria-hidden="true" className="size-4" />
            <span className="sr-only">This answer is over the word limit.</span>
          </span>
        ) : null}
        {entry ? <ReviewMark ok={entry.ok} size="sm" /> : null}
      </span>
      {entry && !entry.ok && entry.expected[0] ? (
        <span className="mx-1 inline-flex items-baseline gap-1 rounded-lg bg-good-soft px-1.5 py-0.5 align-middle text-[0.9375rem] font-semibold leading-snug text-good-ink">
          <span className="sr-only">Correct answer: </span>
          {entry.expected[0]}
        </span>
      ) : null}
    </span>
  );
}
