import { useId, useState } from 'react';
import { Lightbulb, PencilLine } from 'lucide-react';
import type { QuestionGroup } from '@/content';
import { Badge, cx } from '@/ui';
import { useQuestions } from '../context';
import { rangeLabel } from '../kinds';
import { QUESTION_TYPE_META } from '../meta';

/** "Questions 1-5", the type, the rubric, the word limit and an optional strategy tip. */
export function GroupHeader({ group, headingId, limitId }: { group: QuestionGroup; headingId: string; limitId: string }) {
  const { offset, tips, mode } = useQuestions();
  const [tipOpen, setTipOpen] = useState(false);
  const tipId = useId();
  const meta = QUESTION_TYPE_META[group.type];
  return (
    <header className="space-y-2.5">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 id={headingId} className="font-display text-lg font-extrabold tracking-tight text-ink">
            {rangeLabel(group, offset)}
          </h3>
          <Badge tone="skill" size="sm">
            {meta.label}
          </Badge>
        </div>
        {tips && mode === 'answer' ? (
          <button
            type="button"
            aria-expanded={tipOpen}
            aria-controls={tipId}
            onClick={() => setTipOpen((v) => !v)}
            className={cx(
              '-mr-2 -mt-1 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold transition-colors',
              tipOpen ? 'bg-info-soft text-info-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
            )}
          >
            <Lightbulb aria-hidden="true" className="size-4" />
            Tip
          </button>
        ) : null}
      </div>
      <p className="max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted">{group.instructions}</p>
      {group.wordLimit ? (
        <p id={limitId} className="inline-flex items-center gap-2 rounded-full border border-warn/40 bg-warn-soft px-3 py-1 text-[0.8125rem] font-bold tracking-wide text-warn-ink">
          <PencilLine aria-hidden="true" className="size-3.5" />
          <span className="sr-only">Word limit: </span>
          {group.wordLimit}
        </p>
      ) : null}
      <div id={tipId} hidden={!tipOpen}>
        <p className="flex gap-2.5 rounded-2xl bg-info-soft px-3.5 py-3 text-[0.9375rem] leading-relaxed text-ink">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-info-ink" />
          {meta.tip}
        </p>
      </div>
    </header>
  );
}
