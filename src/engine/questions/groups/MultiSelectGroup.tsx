import { useId, useState } from 'react';
import type { QuestionGroup } from '@/content';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { normalizeChoice, sortedItems } from '../kinds';
import { ItemRow } from '../parts/ItemRow';
import { OptionCard, type OptionVerdict } from '../parts/OptionCard';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';

const COUNT_WORDS = ['none', 'one', 'two', 'three', 'four', 'five'];

/**
 * "Choose TWO letters": checkbox cards limited to the number of items. The chosen letters are written into the
 * group's item slots in ascending letter order, so `answers` stays one value per question number.
 */
export function MultiSelectGroup({ group }: { group: QuestionGroup }) {
  const { answers, setAnswer, locked, mode, result, offset, active } = useQuestions();
  const [hint, setHint] = useState(false);
  const name = useId();
  const promptId = useId();
  const items = sortedItems(group);
  const ns = items.map((it) => it.n);
  const options = group.options ?? [];
  const order = (letter: string) => {
    const i = options.findIndex((o) => normalizeChoice(o.key) === letter);
    return i < 0 ? 99 : i;
  };
  const chosen = [...new Set(items.map((it) => normalizeChoice(answers[it.n])).filter(Boolean))];
  const limit = items.length;
  const entries = mode === 'review' ? items.map((it) => result?.items[it.n]) : [];
  const review = entries.length > 0 && entries.every(Boolean);
  const credited = new Set(entries.flatMap((e) => (e?.ok ? [normalizeChoice(e.given)] : [])));
  const key = new Set(items.flatMap((it) => it.answer.map(normalizeChoice)));
  const first = items[0]?.n ?? 0;
  const label = `Questions ${first + offset}-${(items[items.length - 1]?.n ?? first) + offset}`;

  const toggle = (letter: string, on: boolean) => {
    const set = new Set(chosen);
    if (on) {
      if (set.size >= limit) {
        setHint(true);
        return;
      }
      set.add(letter);
    } else set.delete(letter);
    setHint(false);
    const next = [...set].sort((a, b) => order(a) - order(b) || a.localeCompare(b));
    items.forEach((it, i) => {
      const value = next[i] ?? '';
      if ((answers[it.n] ?? '') !== value) setAnswer(it.n, value);
    });
  };

  const describe = (letter: string) => {
    const option = options.find((o) => normalizeChoice(o.key) === normalizeChoice(letter));
    return option ? `${option.key}, ${option.text}` : letter;
  };

  return (
    <ItemRow n={first} ns={ns}>
      <div className="flex items-start gap-3">
        <span className="flex shrink-0 gap-1">
          {items.map((it) => {
            const entry = review ? result?.items[it.n] : undefined;
            const state = entry ? (entry.ok ? 'correct' : 'wrong') : active === it.n ? 'active' : answers[it.n] ? 'answered' : 'idle';
            return <QNumber key={it.n} n={it.n + offset} state={state} />;
          })}
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <p id={promptId} className="text-base font-medium leading-snug text-ink">
            {group.prompt ?? `Choose ${COUNT_WORDS[limit] ?? limit} answers.`}
          </p>
          {!review ? (
            <p className={cx('mt-1 text-sm font-semibold tabular', chosen.length === limit ? 'text-skill-ink' : 'text-muted')} aria-live="polite">
              {chosen.length} of {limit} chosen
            </p>
          ) : null}
        </div>
      </div>
      <div role="group" aria-labelledby={promptId} className="mt-3 grid gap-2 @md:pl-10">
        {options.map((option) => {
          const letter = normalizeChoice(option.key);
          const checked = chosen.includes(letter);
          let verdict: OptionVerdict = null;
          if (review) verdict = checked ? (credited.has(letter) ? 'correct' : 'wrong') : key.has(letter) ? 'missed' : null;
          return (
            <OptionCard
              key={option.key}
              type="checkbox"
              name={name}
              letter={option.key}
              text={option.text}
              checked={checked}
              locked={locked}
              dimmed={!review && chosen.length >= limit}
              verdict={verdict}
              label={label}
              onChange={(on) => toggle(letter, on)}
            />
          );
        })}
      </div>
      {hint && !review ? (
        <p role="status" className="mt-2.5 rounded-xl bg-warn-soft px-3 py-2 text-sm font-medium text-warn-ink @md:ml-10">
          You have chosen {COUNT_WORDS[limit] ?? limit}. Untick one to change your mind.
        </p>
      ) : null}
      {review ? (
        <div className="@md:ml-10">
          {items.map((it) => (
            <ReviewDetail key={it.n} item={it} describe={describe} numbered />
          ))}
        </div>
      ) : null}
    </ItemRow>
  );
}
