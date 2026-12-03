/**
 * The hub's intro strip: listening art, a friendly headline, the one obvious next step, and the learner's numbers
 * (sets done, band estimate, average score with a trend line, time spent listening).
 */
import type { ReactNode } from 'react';
import { ArrowRight, Play, RotateCcw } from 'lucide-react';
import type { ListeningEntry } from '@/content';
import { SkillArt } from '@/graphics/art';
import { Sparkline } from '@/graphics/charts';
import { BandBadge, Button, Card, ProgressRing, cx } from '@/ui';
import { PART_META, type ListeningNumbers, type Suggestion } from '../logic/catalogue';
import { setHref } from '../logic/run';

export interface IntroStripProps {
  numbers: ListeningNumbers;
  band: number | null;
  suggestion: Suggestion | null;
  /** The suggested set's manifest entry. */
  next: ListeningEntry | undefined;
}

function copyFor(numbers: ListeningNumbers, suggestion: Suggestion | null): { title: string; sub: string; cta: string } {
  if (suggestion?.reason === 'resume') return { title: 'Pick up where you left off', sub: `Your ${suggestion.answered} ${suggestion.answered === 1 ? 'answer is' : 'answers are'} saved.`, cta: 'Continue' };
  if (numbers.attempts === 0) return { title: 'Ready for your first recording?', sub: 'Practice mode lets you pause, replay and slow down. Exam mode plays once, like the real test.', cta: 'Start listening' };
  if (suggestion?.reason === 'improve') return { title: 'Every recording done!', sub: 'Have another go at your lowest score and beat it.', cta: 'Practise again' };
  return { title: `${numbers.done} of ${numbers.total} recordings done`, sub: 'Keep the streak going with the next one in line.', cta: 'Start next set' };
}

export function IntroStrip({ numbers, band, suggestion, next }: IntroStripProps) {
  const copy = copyFor(numbers, suggestion);
  const pctDone = numbers.total ? (numbers.done / numbers.total) * 100 : 0;
  const ctaIcon = suggestion?.reason === 'improve' ? RotateCcw : suggestion?.reason === 'resume' ? ArrowRight : Play;
  return (
    <Card padding="none" className="mb-6 overflow-hidden sm:mb-8">
      <div className="relative flex items-center gap-4 bg-linear-to-br from-skill-soft via-surface to-surface p-5 sm:gap-6 sm:p-6">
        <SkillArt skill="listening" size={120} className="h-auto w-20 shrink-0 animate-float sm:w-28" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-skill-ink">Your listening</p>
          <h2 className="mt-1 text-balance font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{copy.title}</h2>
          <p className="mt-1 max-w-xl text-[0.9375rem] text-muted">{copy.sub}</p>
          {next && suggestion ? (
            <div className="mt-4 hidden flex-wrap items-center gap-x-4 gap-y-2 sm:flex">
              <Button variant="primary" iconRight={ctaIcon} to={setHref(next.id)}>
                {copy.cta}
              </Button>
              <NextUp entry={next} />
            </div>
          ) : null}
        </div>
      </div>
      {next && suggestion ? (
        // Phones: the button gets the full width under the headline, so it is the obvious thing to tap.
        <div className="flex flex-col gap-2 px-5 pb-5 sm:hidden">
          <Button variant="primary" full iconRight={ctaIcon} to={setHref(next.id)}>
            {copy.cta}
          </Button>
          <NextUp entry={next} />
        </div>
      ) : null}
      <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
        <Cell label="Sets done" className="border-r border-b border-line sm:border-b-0">
          <ProgressRing value={pctDone} size={44} thickness={5} label="Sets done">
            <span className="sr-only">{Math.round(pctDone)}%</span>
          </ProgressRing>
          <span className="font-display text-xl font-extrabold tabular text-ink">
            {numbers.done}
            <span className="text-base text-muted"> / {numbers.total}</span>
          </span>
        </Cell>
        <Cell label="Band estimate" hint={band === null ? 'After your first set' : 'From your latest sets'} className="border-b border-line sm:border-r sm:border-b-0">
          {band === null ? <span className="font-display text-xl font-extrabold text-faint">–</span> : <BandBadge band={band} size="md" />}
        </Cell>
        <Cell label="Average score" className="border-r border-line">
          <span className="font-display text-xl font-extrabold tabular text-ink">{numbers.avgPct === null ? '–' : `${Math.round(numbers.avgPct * 100)}%`}</span>
          {numbers.recent.length >= 2 ? (
            <Sparkline values={numbers.recent.map((v) => Math.round(v * 100))} height={30} className="min-w-0 max-w-28 flex-1" label="Your recent listening scores" />
          ) : null}
        </Cell>
        <Cell label="Time listening" hint={numbers.attempts ? `${numbers.attempts} ${numbers.attempts === 1 ? 'attempt' : 'attempts'}` : undefined}>
          <span className="font-display text-xl font-extrabold tabular text-ink">
            {numbers.minutes}
            <span className="text-base text-muted"> min</span>
          </span>
        </Cell>
      </dl>
    </Card>
  );
}

function NextUp({ entry }: { entry: ListeningEntry }) {
  return (
    <p className="min-w-0 truncate text-sm text-muted">
      <span className="font-semibold text-ink">{PART_META[entry.part].label}:</span> {entry.title}
    </p>
  );
}

function Cell({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5 px-5 py-4 sm:px-6', className)}>
      <dt className="text-xs font-bold uppercase tracking-[0.06em] text-muted">{label}</dt>
      <dd className="flex min-h-11 items-center gap-3">{children}</dd>
      {hint ? <dd className="-mt-1 text-xs text-muted">{hint}</dd> : null}
    </div>
  );
}
