/**
 * The analysis as a set of cards: headline numbers and sentence rhythm, prioritised suggestions with strengths,
 * common slips marked in their sentences, a pass / warn checklist per criterion, and chips of linkers and repeated
 * words. Signals, never a band.
 */
import { useMemo, type ReactNode } from 'react';
import { CircleCheck, Lightbulb, ListChecks, Sparkles, SpellCheck, ThumbsUp } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { Sparkline } from '@/graphics/charts';
import { Badge, Card, cx } from '@/ui';
import { CRITERIA_ORDER, CriterionChecklist, KeyNumbers, Legend, SentenceChecks, SuggestionList, WordChips } from './feedbackParts';
import type { WritingAnalysis, WritingTaskKind } from './types';

export interface WritingFeedbackProps {
  analysis: WritingAnalysis;
  /** Defaults to `analysis.task`. */
  task?: WritingTaskKind;
  className?: string;
}

function CardTitle({ icon: Icon, title, subtitle, aside, tone = 'skill' }: { icon: typeof ListChecks; title: string; subtitle?: string; aside?: ReactNode; tone?: 'skill' | 'good' }) {
  return (
    <div className={cx('mb-4 flex gap-3', subtitle ? 'items-start' : 'items-center')}>
      <span
        className={cx(
          'grid size-10 shrink-0 place-items-center rounded-2xl text-white',
          tone === 'good' ? 'bg-good shadow-[0_8px_18px_-10px_var(--good)]' : 'bg-linear-to-br from-skill-from to-skill-to shadow-[0_8px_18px_-10px_var(--skill)]',
        )}
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-lg font-extrabold leading-tight tracking-tight text-ink">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm leading-relaxed text-muted">{subtitle}</p> : null}
      </div>
      {aside}
    </div>
  );
}

export function WritingFeedback({ analysis: a, task = a.task, className }: WritingFeedbackProps) {
  const byCriterion = useMemo(() => CRITERIA_ORDER.map((c) => ({ c, items: a.checks.filter((x) => x.criterion === c) })).filter((g) => g.items.length), [a.checks]);
  const counts = useMemo(() => ({ pass: a.checks.filter((c) => c.status === 'pass').length, warn: a.checks.filter((c) => c.status === 'warn').length, info: a.checks.filter((c) => c.status === 'info').length }), [a.checks]);

  if (a.words < 40) {
    return (
      <Card className={cx('flex flex-col items-center gap-3 py-10 text-center', className)}>
        <Mascot mood="write" size={112} />
        <h2 className="font-display text-xl font-extrabold text-ink">Keep writing</h2>
        <p className="max-w-sm text-[0.9375rem] leading-relaxed text-muted">
          Your checks appear once you have about 40 words. You have {a.words} so far, and the minimum for this task is {a.minWords}.
        </p>
      </Card>
    );
  }

  return (
    <div className={cx('space-y-4 sm:space-y-5', className)}>
      <Card padding="lg">
        <CardTitle
          icon={ListChecks}
          title="Your writing checks"
          subtitle="Signals to guide your next draft, not a band. Only trained examiners award bands."
        />
        <KeyNumbers a={a} />
        {a.sentenceLengths.length >= 3 ? (
          <div className="mt-4 rounded-2xl border border-line bg-surface-2 px-4 py-3">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="whitespace-nowrap text-[0.8125rem] font-semibold text-muted">Sentence rhythm</p>
              <p className="tabular whitespace-nowrap text-xs text-faint">
                {Math.min(...a.sentenceLengths)} to {Math.max(...a.sentenceLengths)} words per sentence
              </p>
            </div>
            <Sparkline values={a.sentenceLengths} height={44} label={`Words in each of ${a.sentences} sentences`} />
          </div>
        ) : null}
      </Card>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card padding="lg">
          <CardTitle icon={Lightbulb} title="What to try next" subtitle={a.suggestions.length ? 'Most useful first.' : undefined} />
          {a.suggestions.length ? (
            <SuggestionList items={a.suggestions} task={task} />
          ) : (
            <div className="flex items-center gap-4 rounded-2xl bg-good-soft p-4">
              <Mascot mood="proud" size={72} />
              <p className="text-[0.9375rem] leading-relaxed text-good-ink">
                Nothing stands out to fix. Now proofread slowly for articles, plurals and verb endings: a checker cannot see those.
              </p>
            </div>
          )}
        </Card>
        <div className="space-y-4 sm:space-y-5">
          {a.strengths.length ? (
            <Card padding="lg" className="border-good/30 bg-good-soft">
              <CardTitle icon={ThumbsUp} title="Going well" tone="good" />
              <ul className="space-y-2">
                {a.strengths.map((s) => (
                  <li key={s} className="flex items-start gap-2.5 text-[0.9375rem] font-semibold text-ink">
                    <CircleCheck aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-good" />
                    {s}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card padding="lg">
            <h2 className="mb-3 font-display text-base font-extrabold text-ink">At a glance</h2>
            <div className="flex flex-wrap gap-2">
              <Badge tone="good">{counts.pass} look good</Badge>
              <Badge tone="warn">{counts.warn} to work on</Badge>
              <Badge tone="info">{counts.info} {counts.info === 1 ? 'note' : 'notes'}</Badge>
            </div>
            <div className="mt-4">
              <Legend items={[{ status: 'pass', text: 'Looks good' }, { status: 'warn', text: 'Work on this' }, { status: 'info', text: 'Worth knowing' }]} />
            </div>
          </Card>
        </div>
      </div>

      <Card padding="lg">
        <CardTitle
          icon={SpellCheck}
          title="Sentences to check"
          subtitle={a.languageErrors?.length ? 'Common slips, with a suggested fix. Read each one: the checker can be wrong.' : undefined}
        />
        <SentenceChecks errors={a.languageErrors ?? []} />
      </Card>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        {byCriterion.map(({ c, items }) => (
          <CriterionChecklist key={c} criterion={c} task={task} items={items} />
        ))}
      </div>

      <Card padding="lg">
        <CardTitle icon={Sparkles} title="Words and linkers" subtitle="Highlighted linkers appear three times or more." />
        <WordChips a={a} />
      </Card>
    </div>
  );
}
