import { useId, useRef, type KeyboardEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { QuestionGroup, QuestionItem } from '@/content';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { JUDGEMENT_VALUES, normalizeChoice, sortedItems, type JudgementType } from '../kinds';
import { ItemRow, useItemState } from '../parts/ItemRow';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';

const LABEL: Record<string, string> = { TRUE: 'True', FALSE: 'False', YES: 'Yes', NO: 'No', 'NOT GIVEN': 'Not given' };

function Statement({ item, values }: { item: QuestionItem; values: readonly string[] }) {
  const { answers, setAnswer, locked, mode, result, offset } = useQuestions();
  const promptId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const state = useItemState(item.n);
  const display = item.n + offset;
  const value = normalizeChoice(answers[item.n]);
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  const key = normalizeChoice(item.answer[0]);
  const selectedIndex = values.indexOf(value);
  const tabStop = selectedIndex >= 0 ? selectedIndex : 0;

  const choose = (index: number, focus: boolean) => {
    const v = values[index];
    if (v === undefined) return;
    if (focus) refs.current[index]?.focus();
    if (!locked && v !== value) setAnswer(item.n, v);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = refs.current.findIndex((el) => el === document.activeElement);
    const count = values.length;
    let to: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') to = (from + 1) % count;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') to = (from - 1 + count) % count;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = count - 1;
    if (to === null) return;
    event.preventDefault();
    choose(to, true);
  };

  return (
    <ItemRow n={item.n}>
      <div className="flex items-start gap-3">
        <QNumber n={display} state={state} />
        <p id={promptId} className="min-w-0 flex-1 pt-0.5 text-base leading-snug text-ink">
          {item.prompt}
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label={`Question ${display}`}
        aria-describedby={promptId}
        onKeyDown={onKeyDown}
        className="mt-3 flex w-full max-w-[27rem] gap-1 rounded-2xl border border-line bg-bg-2 p-1 shadow-[inset_0_1px_2px_rgb(23_26_46/0.08)] @md:ml-10"
      >
        {values.map((v, index) => {
          const selected = v === value;
          const right = entry !== undefined && v === key;
          const wrongPick = entry !== undefined && selected && v !== key;
          return (
            <button
              key={v}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={index === tabStop ? 0 : -1}
              aria-disabled={locked || undefined}
              onClick={() => choose(index, false)}
              className={cx(
                'relative inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 font-display text-sm font-bold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150',
                // A lifted, faintly tinted tile: near-white on the light track, a lit surface on the dark one.
                !entry && selected && 'bg-[color-mix(in_oklab,var(--skill)_9%,var(--surface))] text-skill-ink shadow-[0_1px_2px_rgb(23_26_46/0.12),0_4px_10px_-4px_rgb(23_26_46/0.18)] ring-2 ring-skill/60',
                !entry && !selected && 'text-muted hover:text-ink',
                right && (selected ? 'bg-good-ink text-surface' : 'bg-good-soft text-good-ink ring-2 ring-inset ring-good/60'),
                wrongPick && 'bg-bad-ink text-surface',
                entry && !right && !wrongPick && 'text-faint',
                locked && 'cursor-default',
              )}
            >
              {right ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : null}
              {wrongPick ? <X aria-hidden="true" className="size-4" strokeWidth={3} /> : null}
              {LABEL[v] ?? v}
              {right ? <span className="sr-only"> (correct answer)</span> : null}
            </button>
          );
        })}
      </div>
      {entry ? <ReviewDetail item={item} describe={(v) => LABEL[normalizeChoice(v)] ?? v} className="@md:ml-10" /> : null}
    </ItemRow>
  );
}

/** True / False / Not Given and Yes / No / Not Given: a three-way switch under each statement. */
export function JudgementGroup({ group }: { group: QuestionGroup & { type: JudgementType } }) {
  const values = JUDGEMENT_VALUES[group.type];
  return (
    <div>
      {sortedItems(group).map((item) => (
        <Statement key={item.n} item={item} values={values} />
      ))}
    </div>
  );
}
