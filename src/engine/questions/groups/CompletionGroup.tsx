import type { QOption, QuestionGroup, QuestionItem } from '@/content';
import { useQuestions } from '../context';
import { hasWordBank, normalizeChoice, sortedItems } from '../kinds';
import { GapInput } from '../parts/GapInput';
import { ItemRow, useItemState } from '../parts/ItemRow';
import { OptionsPanel } from '../parts/OptionsPanel';
import { Picker } from '../parts/Picker';
import { QNumber } from '../parts/QNumber';
import { ReviewDetail } from '../parts/ReviewDetail';
import { optionUsage } from '../parts/usage';
import { gapNumbers, splitSentence } from '../text';
import { BodyView, Rich, type RenderGap } from './BodyBlocks';

function bodyText(group: QuestionGroup): string {
  const body = group.body;
  if (!body) return '';
  if (body.kind === 'text') return body.text;
  if (body.kind === 'table') return [...body.headers, ...body.rows.flat()].join('\n');
  return body.steps.join('\n');
}

/** Sentence completion and short answer: one row per item with its gap in the sentence (or under the question). */
function PromptRow({ item, gap, short }: { item: QuestionItem; gap: RenderGap; short: boolean }) {
  const { offset } = useQuestions();
  const state = useItemState(item.n);
  const prompt = item.prompt ?? '';
  const { before, after } = splitSentence(prompt);
  return (
    <ItemRow n={item.n} divider={false}>
      <div className="flex items-start gap-3">
        <QNumber n={item.n + offset} state={state} className="mt-1" />
        {short ? (
          <div className="min-w-0 flex-1">
            <p className="pt-1 text-base font-medium leading-snug text-ink">{prompt}</p>
            <div className="mt-2.5">{gap(item.n)}</div>
          </div>
        ) : (
          <p className="min-w-0 flex-1 text-base leading-[2.25rem] text-ink">
            {/* The gap is the input; plain text either side keeps the sentence readable aloud. */}
            <Rich text={`${before}[[${item.n}]]${after}`} gap={gap} />
          </p>
        )}
      </div>
    </ItemRow>
  );
}

/**
 * Every completion type: summary, notes, table, flow chart, form, diagram labels, sentence completion and short
 * answer. Gaps are typed inputs, or inline pickers when the group has a word bank.
 */
export function CompletionGroup({ group, limitId }: { group: QuestionGroup; limitId: string }) {
  const { answers, setAnswer, mode, result, offset } = useQuestions();
  const items = sortedItems(group);
  const byN = new Map(items.map((it) => [it.n, it]));
  const bank: readonly QOption[] | null = hasWordBank(group) ? (group.options ?? []) : null;
  const reuse = group.allowReuse === true;
  const usage = bank ? optionUsage(group, bank, answers, offset) : null;
  const review = mode === 'review' && result !== undefined;
  const short = group.type === 'short-answer';

  const pickFor = (n: number) => (key: string) => {
    if (!reuse && key) for (const other of items) if (other.n !== n && normalizeChoice(answers[other.n]) === normalizeChoice(key)) setAnswer(other.n, '');
    setAnswer(n, key);
  };

  const gap: RenderGap = (n) => {
    const item = byN.get(n);
    if (!item) return <span className="text-muted">({n + offset})</span>;
    if (bank)
      return <Picker item={item} options={bank} title={group.optionsTitle ?? 'Word bank'} usedBy={reuse ? undefined : usage?.othersFor(n)} variant="inline" describedBy={group.wordLimit ? limitId : undefined} onPick={pickFor(n)} />;
    return <GapInput item={item} wordLimit={group.wordLimit} describedBy={group.wordLimit ? limitId : undefined} block={short} />;
  };

  const inBody = new Set(gapNumbers(bodyText(group)));
  const loose = items.filter((it) => !inBody.has(it.n));
  const variant = group.type === 'form-completion' ? 'form' : group.type === 'diagram-labelling' ? 'diagram' : 'plain';
  const describe = (value: string) => {
    if (!bank) return value;
    const option = bank.find((o) => normalizeChoice(o.key) === normalizeChoice(value));
    return option ? `${option.key}, ${option.text}` : value;
  };

  return (
    <div className="space-y-4">
      {bank && usage ? <OptionsPanel title={group.optionsTitle ?? 'Word bank'} options={bank} usedBy={usage.byKey} greyUsed={!reuse && !review} bank quiet={review} /> : null}
      {group.body && inBody.size ? <BodyView body={group.body} gap={gap} variant={variant} /> : null}
      {loose.length ? (
        <div className="divide-y divide-line/70">
          {loose.map((item) => (
            <div key={item.n}>
              <PromptRow item={item} gap={gap} short={short} />
              {review ? <ReviewDetail item={item} describe={describe} typed={!bank} className="mb-3 @md:ml-10" /> : null}
            </div>
          ))}
        </div>
      ) : null}
      {review && items.some((it) => inBody.has(it.n)) ? (
        <div>
          <h4 className="font-display text-sm font-extrabold uppercase tracking-[0.08em] text-muted">Answers</h4>
          {items
            .filter((it) => inBody.has(it.n))
            .map((item) => (
              <ReviewDetail key={item.n} item={item} describe={describe} typed={!bank} numbered />
            ))}
        </div>
      ) : null}
    </div>
  );
}
