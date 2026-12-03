import { MousePointerClick } from 'lucide-react';
import type { QOption, QuestionGroup, QuestionItem } from '@/content';
import { MapDiagram } from '@/graphics/charts';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { isAnswered, normalizeChoice, sortedItems } from '../kinds';
import { ItemRow, useItemState } from '../parts/ItemRow';
import { Picker } from '../parts/Picker';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';
import { optionUsage } from '../parts/usage';

function PlaceRow({
  item,
  letters,
  current,
  usedBy,
  onPick,
}: {
  item: QuestionItem;
  letters: readonly QOption[];
  current: boolean;
  usedBy?: Record<string, number>;
  onPick: (key: string) => void;
}) {
  const { offset, mode, result } = useQuestions();
  const state = useItemState(item.n);
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  return (
    <ItemRow n={item.n} className="py-2.5">
      <div className="flex items-center gap-3">
        <QNumber n={item.n + offset} state={state} />
        <p className={cx('min-w-0 flex-1 text-base leading-snug text-ink', current && mode === 'answer' && 'font-semibold')}>{item.prompt}</p>
        <Picker item={item} options={letters} title="Map positions" prompt={item.prompt} variant="letter" usedBy={usedBy} onPick={onPick} />
      </div>
      {entry ? <ReviewDetail item={item} className="@md:ml-10" /> : null}
    </ItemRow>
  );
}

/**
 * Map labelling: the map with clickable letters, and a letter picker per named place. Tapping a letter on the map
 * gives it to the current place and moves on to the next place still to do.
 */
export function MapGroup({ group, letters }: { group: QuestionGroup; letters: readonly QOption[] }) {
  const { answers, setAnswer, active, activate, locked, mode, offset } = useQuestions();
  const items = sortedItems(group);
  const inGroup = items.some((it) => it.n === active);
  const current = inGroup ? active : (items.find((it) => !isAnswered(answers[it.n]))?.n ?? items[0]?.n);
  const currentItem = items.find((it) => it.n === current);
  const review = mode === 'review';
  // Each position names one place unless the group says otherwise, so giving a letter to a place takes it from another.
  const reuse = group.allowReuse === true;
  const usage = optionUsage(group, letters, answers, offset);
  const assign = (n: number, letter: string) => {
    if (!reuse && letter) for (const other of items) if (other.n !== n && normalizeChoice(answers[other.n]) === normalizeChoice(letter)) setAnswer(other.n, '');
    setAnswer(n, letter);
  };

  const onLetter = (letter: string) => {
    if (locked || current === undefined) return;
    assign(current, letter);
    const after = items.filter((it) => it.n > current).concat(items.filter((it) => it.n < current));
    const next = after.find((it) => !isAnswered(answers[it.n]) && it.n !== current);
    if (next) activate(next.n);
  };

  const reveal = review
    ? Object.fromEntries(items.flatMap((it) => (it.answer[0] && it.prompt ? [[normalizeChoice(it.answer[0]), it.prompt]] : [])))
    : undefined;

  return (
    <div className="space-y-3">
      {group.map ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface-2 p-2 sm:p-3">
          <MapDiagram
            spec={group.map}
            highlightLetter={current !== undefined ? normalizeChoice(answers[current]) || undefined : undefined}
            onLetterClick={locked ? undefined : onLetter}
            answers={reveal}
          />
          {!review && currentItem ? (
            <p className="flex items-center gap-2 px-2 pb-1 pt-2.5 text-sm text-muted" aria-live="polite">
              <MousePointerClick aria-hidden="true" className="size-4 shrink-0 text-skill-ink" />
              <span>
                Tap a letter for <strong className="font-semibold text-ink">{currentItem.prompt}</strong> (question {currentItem.n + offset})
              </span>
            </p>
          ) : null}
        </div>
      ) : null}
      <div>
        {items.map((item) => (
          <PlaceRow
            key={item.n}
            item={item}
            letters={letters}
            current={item.n === current}
            usedBy={reuse ? undefined : usage.othersFor(item.n)}
            onPick={(key) => assign(item.n, key)}
          />
        ))}
      </div>
    </div>
  );
}
