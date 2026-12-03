import type { QOption, QuestionGroup, QuestionItem } from '@/content';
import { cx } from '@/ui';
import { useQuestions } from '../context';
import { normalizeChoice, sortedItems } from '../kinds';
import { ItemRow, useItemState } from '../parts/ItemRow';
import { OptionsPanel } from '../parts/OptionsPanel';
import { Picker } from '../parts/Picker';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';
import { optionUsage } from '../parts/usage';

const DEFAULT_TITLE: Partial<Record<QuestionGroup['type'], string>> = {
  'matching-headings': 'List of Headings',
  'matching-information': 'Paragraphs',
  'matching-features': 'List of options',
  'matching-sentence-endings': 'List of Endings',
  matching: 'List of options',
};

const PLACEHOLDER: Partial<Record<QuestionGroup['type'], string>> = {
  'matching-headings': 'Choose a heading',
  'matching-information': 'Choose a paragraph',
  'matching-sentence-endings': 'Choose an ending',
};

interface RowProps {
  item: QuestionItem;
  group: QuestionGroup;
  options: readonly QOption[];
  title: string;
  usedBy: Record<string, number> | undefined;
  inline: boolean;
  onPick: (key: string) => void;
}

function MatchRow({ item, group, options, title, usedBy, inline, onPick }: RowProps) {
  const { offset, mode, result } = useQuestions();
  const state = useItemState(item.n);
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  const describe = (key: string) => {
    const option = options.find((o) => normalizeChoice(o.key) === normalizeChoice(key));
    return option?.text ? `${option.key}, ${option.text}` : key;
  };
  return (
    <ItemRow n={item.n}>
      <div className={cx('flex gap-3', inline ? 'flex-wrap items-center @md:flex-nowrap' : 'items-start')}>
        <QNumber n={item.n + offset} state={state} />
        <p className={cx('min-w-0 text-base leading-snug text-ink', inline ? 'flex-1 font-semibold @md:w-36 @md:flex-none' : 'flex-1 pt-0.5')}>{item.prompt ?? `Question ${item.n + offset}`}</p>
        {inline ? (
          <div className="w-full min-w-0 pl-10 @md:flex-1 @md:pl-0">
            <Picker item={item} options={options} title={title} prompt={item.prompt} usedBy={usedBy} variant="block" placeholder={PLACEHOLDER[group.type]} onPick={onPick} />
          </div>
        ) : null}
      </div>
      {!inline ? (
        <div className="mt-2.5 @md:pl-10">
          <Picker item={item} options={options} title={title} prompt={item.prompt} usedBy={usedBy} variant="block" placeholder={PLACEHOLDER[group.type]} onPick={onPick} />
        </div>
      ) : null}
      {entry ? <ReviewDetail item={item} describe={describe} className="@md:ml-10" /> : null}
    </ItemRow>
  );
}

/**
 * Matching headings / information / features / sentence endings / listening matching: the option list once, then a
 * compact picker per item. When options may be used only once, taken options are greyed and picking one moves it.
 */
export function MatchingGroup({ group, options }: { group: QuestionGroup; options: readonly QOption[] }) {
  const { answers, setAnswer, offset, mode } = useQuestions();
  const items = sortedItems(group);
  const reuse = group.allowReuse === true;
  const usage = optionUsage(group, options, answers, offset);
  const title = group.optionsTitle ?? DEFAULT_TITLE[group.type] ?? 'Options';
  // Short labels ("Paragraph B") sit beside their picker; statements and sentence beginnings go above it.
  const inline = items.every((it) => (it.prompt ?? '').length <= 22);

  const pickFor = (n: number) => (key: string) => {
    if (!reuse && key) {
      for (const other of items) if (other.n !== n && normalizeChoice(answers[other.n]) === normalizeChoice(key)) setAnswer(other.n, '');
    }
    setAnswer(n, key);
  };

  return (
    <div className="@container space-y-3">
      <OptionsPanel
        title={title}
        options={options}
        usedBy={usage.byKey}
        greyUsed={!reuse && mode === 'answer'}
        reuseNote={reuse ? 'You may use any option more than once.' : undefined}
        quiet={mode === 'review'}
      />
      <div>
        {items.map((item) => (
          <MatchRow key={item.n} item={item} group={group} options={options} title={title} usedBy={reuse ? undefined : usage.othersFor(item.n)} inline={inline} onPick={pickFor(item.n)} />
        ))}
      </div>
    </div>
  );
}
