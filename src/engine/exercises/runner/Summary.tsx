/** End-of-session summary: score ring, XP preview, time, best streak, the mistakes with explanations, and actions. */
import { Check, Clock, Flame, RotateCcw, X } from 'lucide-react';
import { Badge, Button, cx, formatClock, IconButton, ProgressRing, Stat } from '@/ui';
import { EmptyArt, Mascot, Sparkles, XpGem } from '@/graphics/art';
import { promptText } from '../mark';
import { fixedInReview } from '../session';
import type { RunnerResult } from '../types';
import { summaryCopy } from './copy';

export interface SummaryProps {
  result: RunnerResult;
  xp: number;
  title?: string;
  onAgain: () => void;
  onDone?: () => void;
  /** Focus "Done" on mount (default true; off for static previews). */
  autoFocus?: boolean;
}

export function Summary({ result, xp, title, onAgain, onDone, autoFocus = true }: SummaryProps) {
  const { correct, total, seconds, bestStreak, endedEarly } = result;
  const pct = total > 0 ? correct / total : 0;
  const copy = summaryCopy(correct, total, endedEarly);
  const mistakes = result.answers.filter((a) => a.round === 'main' && !a.correct);
  const tone = pct >= 0.8 ? 'good' : pct >= 0.5 ? 'skill' : 'warn';

  return (
    <section aria-labelledby="c9-summary-title" className="animate-rise mx-auto flex w-full max-w-2xl flex-col items-center gap-7 pt-6 pb-10 text-center">
      <div className="relative mt-2">
        <ProgressRing value={pct * 100} size={176} thickness={15} tone={tone} label="Score">
          <span className="flex flex-col items-center">
            <span className="font-display text-[2.75rem] leading-none font-extrabold tracking-tight text-ink tabular">{Math.round(pct * 100)}%</span>
            <span className="mt-1 text-sm font-semibold text-muted">
              {correct} of {total} right
            </span>
          </span>
        </ProgressRing>
        <span className="absolute -right-14 -bottom-3 sm:-right-20">
          <Mascot mood={copy.mood} size={92} animated />
        </span>
        {pct >= 0.8 ? <Sparkles size={44} className="absolute -top-3 -left-6 text-gold" /> : null}
      </div>

      <div className="flex flex-col gap-2">
        {title ? <p className="text-sm font-bold uppercase tracking-wide text-skill-ink">{title}</p> : null}
        <h2 id="c9-summary-title" className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {copy.title}
        </h2>
        <p className="mx-auto max-w-md text-base leading-relaxed text-muted">{copy.message}</p>
      </div>

      <div className="grid w-full grid-cols-3 gap-2.5 text-left sm:gap-4">
        <Stat icon={<XpGem size={22} />} tone="gold" label="XP earned" value={`+${xp}`} className="min-w-0" />
        <Stat icon={Clock} tone="info" label="Time" value={formatClock(seconds)} className="min-w-0" />
        <Stat icon={Flame} tone="flame" label="Best streak" value={bestStreak} unit={bestStreak === 1 ? 'answer' : 'in a row'} className="min-w-0" />
      </div>

      <div className="w-full text-left">
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold text-ink">
          {mistakes.length > 0 ? 'Learn from your mistakes' : 'No mistakes'}
          {mistakes.length > 0 ? <Badge tone="bad">{mistakes.length}</Badge> : null}
        </h3>
        {mistakes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface-2 px-5 py-6 text-center">
            <EmptyArt kind="mistakes-clear" size={150} />
            <p className="font-semibold text-ink">Flawless. Every answer was right first time.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {mistakes.map((m, i) => {
              const fixed = fixedInReview(result.answers, m.exercise);
              return (
                <li key={`${m.exercise.id}-${i}`} className="rounded-3xl border border-line/70 bg-surface p-4 shadow-card sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 basis-56 font-semibold leading-snug text-ink">{promptText(m.exercise)}</p>
                    {fixed ? (
                      <Badge tone="good" icon={Check}>
                        Fixed in review
                      </Badge>
                    ) : null}
                  </div>
                  <dl className="mt-3 grid gap-1.5 text-[0.9375rem]">
                    <div className="flex items-start gap-2">
                      <dt className="flex shrink-0 items-center gap-1 font-semibold text-bad-ink">
                        <X aria-hidden="true" className="size-4" /> You said
                      </dt>
                      <dd className={cx('min-w-0 break-words', m.skipped ? 'italic text-muted' : 'text-ink')}>{m.skipped || !m.given ? 'Skipped' : m.given}</dd>
                    </div>
                    <div className="flex items-start gap-2">
                      <dt className="flex shrink-0 items-center gap-1 font-semibold text-good-ink">
                        <Check aria-hidden="true" className="size-4" /> Answer
                      </dt>
                      <dd className="min-w-0 break-words text-ink">{m.expected}</dd>
                    </div>
                  </dl>
                  {m.exercise.explanation ? <p className="mt-3 border-t border-line pt-3 text-[0.9375rem] leading-relaxed text-muted">{m.exercise.explanation}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="sticky bottom-[calc(var(--c9-dock-offset,0px)+max(0.75rem,env(safe-area-inset-bottom)))] z-20 flex w-full items-center gap-2.5 rounded-3xl border border-line/70 bg-surface/90 p-2.5 shadow-raised backdrop-blur-lg sm:justify-end sm:p-3">
        {/* Phones get a compact icon button so "Done" keeps a full, easy target beside it. */}
        <IconButton label="Practise again" icon={RotateCcw} variant="outline" size="lg" onClick={onAgain} className="sm:hidden" />
        <Button variant="outline" size="lg" icon={RotateCcw} onClick={onAgain} className="hidden sm:inline-flex">
          Practise again
        </Button>
        {onDone ? (
          <Button size="lg" onClick={onDone} autoFocus={autoFocus} className="flex-1 sm:min-w-48 sm:flex-none">
            Done
          </Button>
        ) : null}
      </div>
    </section>
  );
}
