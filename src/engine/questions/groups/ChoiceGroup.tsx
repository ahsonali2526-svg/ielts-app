import { useId } from 'react';
import type { QuestionGroup, QuestionItem } from '@/content';
import { useQuestions } from '../context';
import { letterFor, normalizeChoice, sortedItems } from '../kinds';
import { ItemRow, useItemState } from '../parts/ItemRow';
import { OptionCard, type OptionVerdict } from '../parts/OptionCard';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';

function ChoiceItem({ item }: { item: QuestionItem }) {
  const { answers, setAnswer, locked, mode, result, offset } = useQuestions();
  const name = useId();
  const promptId = useId();
  const state = useItemState(item.n);
  const display = item.n + offset;
  const choices = item.choices?.length ? item.choices : ['', '', '', ''];
  const value = normalizeChoice(answers[item.n]);
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  const key = normalizeChoice(item.answer[0]);
  const describe = (letter: string) => {
    const index = letter.toUpperCase().charCodeAt(0) - 65;
    const text = choices[index];
    return text ? `${letter.toUpperCase()}, ${text}` : letter;
  };

  return (
    <ItemRow n={item.n}>
      <div className="flex items-start gap-3">
        <QNumber n={display} state={state} />
        <p id={promptId} className="min-w-0 flex-1 pt-0.5 text-base font-medium leading-snug text-ink">
          {item.prompt}
        </p>
      </div>
      <div role="radiogroup" aria-labelledby={promptId} className="mt-3 grid gap-2 @md:pl-10">
        {choices.map((text, index) => {
          const letter = letterFor(index);
          const checked = value === letter;
          let verdict: OptionVerdict = null;
          if (entry) verdict = checked ? (letter === key ? 'correct' : 'wrong') : letter === key ? 'missed' : null;
          return (
            <OptionCard
              key={letter}
              type="radio"
              name={name}
              letter={letter}
              text={text || `Option ${letter}`}
              checked={checked}
              locked={locked}
              verdict={verdict}
              label={`Question ${display}`}
              onChange={(on) => on && setAnswer(item.n, letter)}
            />
          );
        })}
      </div>
      {entry ? <ReviewDetail item={item} describe={describe} className="@md:ml-10" /> : null}
    </ItemRow>
  );
}

/** Multiple choice: one radio card per option, A-D. */
export function ChoiceGroup({ group }: { group: QuestionGroup }) {
  return (
    <div>
      {sortedItems(group).map((item) => (
        <ChoiceItem key={item.n} item={item} />
      ))}
    </div>
  );
}
