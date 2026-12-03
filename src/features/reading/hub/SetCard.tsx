import { FileText, ListChecks } from 'lucide-react';
import type { QuestionType, ReadingEntry } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { TopicArt } from '@/graphics/art';
import { Badge, Card, ProgressBar, ProgressRing, cx } from '@/ui';
import { DIFFICULTY_LABELS, partLabel, type SetStatus } from '../logic';

interface SetCardProps {
  entry: ReadingEntry;
  status: SetStatus;
  /** Best score so far, 0..1. */
  bestPct: number | null;
  /** Answers saved in a half-finished run. */
  answered: number;
  /** Show "Test 3 ·" in the eyebrow (flat lists, where cards are not grouped under a test heading). */
  showTest: boolean;
  /** The question type being practised: its chip is lit. */
  highlightType: QuestionType | null;
}

const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Difficulty({ level }: { level: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="flex items-end gap-0.5">
        {[1, 2, 3].map((step) => (
          <span key={step} className={cx('w-1 rounded-full', step <= level ? 'bg-skill' : 'bg-line-strong')} style={{ height: 4 + step * 3 }} />
        ))}
      </span>
      {DIFFICULTY_LABELS[level]}
    </span>
  );
}

/** One passage in the hub grid: topic tile, title, teaser, question types, size, level and the learner's best. */
export function SetCard({ entry, status, bestPct, answered, showTest, highlightType }: SetCardProps) {
  const best = bestPct === null ? null : Math.round(bestPct * 100);
  return (
    <li className="min-w-0">
      <Card to={`/reading/${entry.id}`} padding="none" className="flex h-full flex-col p-5">
        <div className="flex items-start gap-3.5">
          <TopicArt topic={entry.topic} size={46} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[0.8125rem] font-semibold text-skill-ink">
              {showTest ? `Test ${entry.test} · ` : ''}
              {partLabel(entry.module, entry.part)} · {titleCase(entry.topic)}
            </p>
            <h3 className="mt-0.5 line-clamp-2 font-display text-[1.0625rem] font-extrabold leading-snug tracking-tight text-ink">{entry.title}</h3>
          </div>
          {best !== null ? (
            <ProgressRing value={best} size={46} thickness={4} tone="good" label={`Best score ${best}%`} className="-mr-1 -mt-0.5 shrink-0">
              <span className="font-display text-xs font-extrabold tabular text-good-ink">{best}%</span>
            </ProgressRing>
          ) : null}
        </div>
        <p className="mt-3 line-clamp-3 text-[0.9375rem] leading-relaxed text-muted">{entry.blurb}</p>
        <ul className="mt-3.5 flex flex-wrap gap-1.5" aria-label="Question types">
          {entry.types.map((t) => (
            <li key={t}>
              <Badge size="sm" tone={t === highlightType ? 'skill' : 'neutral'} variant={t === highlightType ? 'solid' : 'soft'}>
                {QUESTION_TYPE_META[t].short}
              </Badge>
            </li>
          ))}
        </ul>
        {status === 'started' ? (
          <ProgressBar value={answered} max={entry.questions} size="sm" tone="warn" label="In progress" showValue={`${answered} of ${entry.questions} answered`} className="mt-4" />
        ) : null}
        <div aria-hidden="true" className="min-h-4 flex-1" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3.5 text-[0.8125rem] font-medium text-muted [&_svg]:size-4 [&_svg]:text-faint">
          <span className="inline-flex items-center gap-1.5 tabular">
            <FileText aria-hidden="true" />
            {entry.words.toLocaleString('en-GB')} words
          </span>
          <span className="inline-flex items-center gap-1.5 tabular">
            <ListChecks aria-hidden="true" />
            {entry.questions} questions
          </span>
          <Difficulty level={entry.difficulty} />
        </div>
      </Card>
    </li>
  );
}
