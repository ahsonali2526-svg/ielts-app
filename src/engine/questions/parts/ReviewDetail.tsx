import { useId, useState } from 'react';
import { ChevronDown, TextSearch } from 'lucide-react';
import type { QuestionItem } from '@/content';
import { Button, cx } from '@/ui';
import { useQuestions } from '../context';
import { QNumber, ReviewMark } from './QNumber';

export interface ReviewDetailProps {
  item: QuestionItem;
  /** Turns a stored value into words for the learner ("B" -> "B: the comparison with rival firms"). */
  describe?: (value: string) => string;
  /** Typed answers list every accepted variant. */
  typed?: boolean;
  /** Show the question number (for body groups, whose gaps sit elsewhere). */
  numbered?: boolean;
  className?: string;
}

/** Review panel under a question: verdict, the learner's answer, the key, the explanation and "Show in text". */
export function ReviewDetail({ item, describe, typed = false, numbered = false, className }: ReviewDetailProps) {
  const { result, offset, onShowEvidence } = useQuestions();
  const entry = result?.items[item.n];
  const [open, setOpen] = useState(entry ? !entry.ok : false);
  const panelId = useId();
  if (!entry) return null;

  const show = (value: string) => (describe ? describe(value) : value);
  const [main, ...others] = entry.expected;
  const display = item.n + offset;

  return (
    <div
      className={cx(
        'mt-3 rounded-2xl border border-line bg-surface-2/80 p-3.5 text-[0.9375rem] sm:p-4',
        className,
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        {numbered ? <QNumber n={display} state={entry.ok ? 'correct' : 'wrong'} /> : null}
        <ReviewMark ok={entry.ok} />
        {/* basis-40 keeps "You: ... Answer: ..." beside the number and marker on a 390px phone. */}
        <dl className="flex min-w-0 flex-1 basis-40 flex-wrap gap-x-5 gap-y-1 pt-0.5 leading-snug">
          <div className="min-w-0">
            <dt className="sr-only">Your answer</dt>
            <dd className={cx('font-semibold', entry.ok ? 'text-good-ink' : 'text-bad-ink')}>
              {entry.given ? (
                <>
                  <span className="font-normal text-muted">You: </span>
                  {show(entry.given)}
                </>
              ) : (
                'No answer'
              )}
            </dd>
          </div>
          {!entry.ok && main !== undefined ? (
            <div className="min-w-0">
              <dt className="sr-only">Correct answer</dt>
              <dd className="font-semibold text-ink">
                <span className="font-normal text-muted">Answer: </span>
                {show(main)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
      {typed && others.length ? (
        <p className="mt-1.5 text-sm text-muted">
          Also accepted: <span className="text-ink">{others.join(', ')}</span>
        </p>
      ) : null}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Explanation for question ${display}`}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-ink transition-colors hover:bg-surface"
        >
          <ChevronDown aria-hidden="true" className={cx('size-4 transition-transform duration-200', open ? 'rotate-0' : '-rotate-90')} />
          Explanation
        </button>
        {item.evidence && onShowEvidence ? (
          <Button size="sm" variant="ghost" icon={TextSearch} onClick={() => item.evidence && onShowEvidence(item.evidence, item.n)}>
            Show in text
          </Button>
        ) : null}
      </div>
      <div id={panelId} hidden={!open}>
        <p className="mt-1.5 px-2 leading-relaxed text-ink">{item.explanation}</p>
      </div>
    </div>
  );
}
