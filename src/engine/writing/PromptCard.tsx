/**
 * The task rubric as the candidate sees it: Task 1 with its chart(s), a General Training letter with its three
 * bullet points, or a Task 2 question. Line breaks in prompts are meaningful and kept.
 */
import type { ReactNode } from 'react';
import { Clock, Mail, PenLine } from 'lucide-react';
import type { ChartSpec } from '@/content';
import { ChartView } from '@/graphics/charts';
import { Badge, Card, cx } from '@/ui';
import { MIN_WORDS, TASK_MINUTES } from './analyze';
import type { LetterTone, WritingTaskKind } from './types';

interface Task1Like {
  title?: string;
  prompt: string;
  visuals: readonly ChartSpec[];
}
interface LetterLike {
  title?: string;
  situation: string;
  task: string;
  bullets: readonly string[];
  salutation: string;
  tone?: LetterTone;
}
interface Task2Like {
  title?: string;
  prompt: string;
  essayType?: string;
}

interface Common {
  /** Shows the title above the rubric. Default true when the item has one. */
  showTitle?: boolean;
  /** Override the minutes and minimum words in the rubric line. */
  minutes?: number;
  minWords?: number;
  /** Strict exam look: no chart hover read-outs, no tags. */
  examMode?: boolean;
  /** Extra content under the rubric (a start button, tips ...). */
  footer?: ReactNode;
  className?: string;
}

export type PromptCardProps = Common &
  (
    | { task: 'task1'; item: Task1Like }
    | { task: 'letter'; item: LetterLike }
    | { task: 'task2'; item: Task2Like }
    /** A plain prompt string (band samples): lines starting with "- " become bullets. */
    | { task: WritingTaskKind; prompt: string; title?: string }
  );

const TASK_LABEL: Record<WritingTaskKind, string> = { task1: 'Writing Task 1', letter: 'Writing Task 1 · Letter', task2: 'Writing Task 2' };
const ESSAY_LABEL: Record<string, string> = {
  opinion: 'Opinion', discussion: 'Discussion', 'advantages-disadvantages': 'Advantages and disadvantages', 'problem-solution': 'Problem and solution',
  'two-part': 'Two-part question', 'positive-negative': 'Positive or negative',
};

/** Render prompt text: blank lines split paragraphs, "- " lines become a bullet list, other line breaks are kept. */
export function PromptText({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const out: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = (key: string) => {
    if (bullets.length) out.push(<Bullets key={key} items={bullets} />);
    bullets = [];
  };
  blocks.forEach((block, i) => {
    const lines = block.split('\n');
    if (lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
      bullets.push(...lines.map((l) => l.replace(/^\s*[-•*]\s+/, '')));
      return;
    }
    flush(`b${i}`);
    out.push(<p key={i} className="whitespace-pre-line">{block}</p>);
  });
  flush('end');
  return <div className={cx('space-y-3', className)}>{out}</div>;
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-1.5 pl-1">
      {items.map((b, i) => (
        <li key={`${i}-${b}`} className="flex gap-3">
          <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-skill" />
          <span>{b}</span>
        </li>
      ))}
    </ul>
  );
}

const has = (text: string, re: RegExp) => re.test(text.toLowerCase());

export function PromptCard(props: PromptCardProps) {
  const { task, showTitle, minutes = TASK_MINUTES[task], minWords = MIN_WORDS[task], examMode = false, footer, className } = props;
  const item = 'item' in props ? props.item : null;
  const title = item?.title ?? ('prompt' in props && 'title' in props ? props.title : undefined);
  const promptString = 'prompt' in props ? props.prompt : item && 'prompt' in item ? item.prompt : '';

  let tag: string | null = null;
  if (!examMode && item) {
    if (props.task === 'task2' && 'essayType' in item && item.essayType) tag = ESSAY_LABEL[item.essayType] ?? null;
    if (props.task === 'letter' && 'tone' in item && item.tone) tag = `${item.tone[0]?.toUpperCase() ?? ''}${item.tone.slice(1)} letter`;
  }

  let body: ReactNode;
  if (props.task === 'letter' && 'item' in props) {
    const L = props.item;
    body = (
      <>
        <p>{L.situation}</p>
        <p className="font-semibold">{L.task}</p>
        <Bullets items={L.bullets} />
        <p>Write at least {minWords} words.</p>
        <p>You do NOT need to write any addresses.</p>
        <div>
          <p>Begin your letter as follows:</p>
          <p className="mt-1 font-serif text-[1.0625rem] italic">{L.salutation}</p>
        </div>
      </>
    );
  } else {
    const needsMin = !has(promptString, /write at least/);
    const needsReasons = task === 'task2' && !has(promptString, /give reasons for your answer/);
    body = (
      <>
        {task === 'task2' ? <p className="text-muted">Write about the following topic:</p> : null}
        <div className="rounded-2xl border-l-4 border-skill bg-surface-2 px-4 py-3.5 font-serif text-[1.0625rem] leading-relaxed sm:px-5">
          <PromptText text={promptString} />
        </div>
        {props.task === 'task1' && 'item' in props && props.item.visuals.length ? (
          <div className={cx('grid gap-4', props.item.visuals.length > 1 && 'xl:grid-cols-2')}>
            {props.item.visuals.map((spec, i) => (
              <div key={i} className="min-w-0 rounded-2xl border border-line bg-surface p-3 sm:p-5">
                <ChartView spec={spec} interactive={!examMode} />
              </div>
            ))}
          </div>
        ) : null}
        {needsReasons ? <p>Give reasons for your answer and include any relevant examples from your own knowledge or experience.</p> : null}
        {needsMin ? <p>Write at least {minWords} words.</p> : null}
      </>
    );
  }

  return (
    <Card padding="lg" className={cx('min-w-0', className)}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="skill" icon={task === 'letter' ? Mail : PenLine}>{TASK_LABEL[task]}</Badge>
        <Badge tone="neutral" icon={Clock}>{minutes} minutes</Badge>
        <Badge tone="neutral">{minWords}+ words</Badge>
        {tag ? <Badge tone="neutral" variant="outline">{tag}</Badge> : null}
      </div>
      {title && showTitle !== false ? <h2 className="mb-3 font-display text-xl font-extrabold leading-snug tracking-tight text-ink sm:text-2xl">{title}</h2> : null}
      <p className="mb-3 text-sm text-muted">You should spend about {minutes} minutes on this task.</p>
      <div className="space-y-4 text-[1rem] leading-relaxed text-ink">{body}</div>
      {footer ? <div className="mt-5 border-t border-line pt-4">{footer}</div> : null}
    </Card>
  );
}
