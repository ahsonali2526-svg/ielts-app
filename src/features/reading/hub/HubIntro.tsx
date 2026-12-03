import { Fragment } from 'react';
import { ArrowRight, CircleCheck, Clock, Play, RotateCcw, Target, TrendingUp } from 'lucide-react';
import { SkillArt } from '@/graphics/art';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { Button, Card, Stat, formatBand } from '@/ui';
import { partLabel, SUGGESTED_MINUTES, type HubStats, type NextUp, type ReadingModule } from '../logic';

const TILE = 'rounded-2xl bg-surface/80 p-3 ring-1 ring-line/70';

const REASON = {
  resume: { eyebrow: 'Pick up where you left off', action: 'Resume', icon: Play },
  next: { eyebrow: 'Up next', action: 'Start reading', icon: ArrowRight },
  again: { eyebrow: 'Beat your best', action: 'Try again', icon: RotateCcw },
} as const;

interface HubIntroProps {
  module: ReadingModule;
  stats: HubStats;
  next: NextUp | null;
}

/** The hero strip: reading art, the one suggested passage with its big button, and the learner's numbers. */
export function HubIntro({ module, stats, next }: HubIntroProps) {
  const reason = next ? REASON[next.reason] : null;
  const pct = stats.avgPct === null ? null : Math.round(stats.avgPct * 100);
  return (
    <Card padding="none" className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-skill-soft via-surface to-surface" />
      <div className="relative grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24.5rem)] lg:items-center lg:gap-8 lg:p-7">
        <div className="flex items-start gap-4 sm:gap-6">
          {/* Wrappers carry the breakpoints: the art's own display rule would beat a `hidden` class on the svg. */}
          <span aria-hidden="true" className="hidden shrink-0 animate-float sm:block">
            <SkillArt skill="reading" size={112} />
          </span>
          <span aria-hidden="true" className="shrink-0 sm:hidden">
            <SkillArt skill="reading" size={72} />
          </span>
          <div className="min-w-0 flex-1">
            {next && reason ? (
              <>
                <p className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-skill-ink">{reason.eyebrow}</p>
                <h2 className="mt-1 text-balance font-display text-xl font-extrabold leading-tight tracking-tight text-ink sm:text-2xl">{next.entry.title}</h2>
                <p className="mt-1.5 text-[0.9375rem] text-muted">
                  {/* Each dot stays on the line before it, so a wrapped line never starts with one. */}
                  {[`Test ${next.entry.test}`, partLabel(module, next.entry.part), `${next.entry.questions} questions`, `${SUGGESTED_MINUTES} min`].map((part, i, list) => (
                    <Fragment key={part}>
                      <span className="whitespace-nowrap">
                        {part}
                        {i < list.length - 1 ? '\u00a0·' : ''}
                      </span>
                      {i < list.length - 1 ? ' ' : null}
                    </Fragment>
                  ))}
                </p>
                <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted max-sm:hidden">
                  {next.entry.types.map((t) => QUESTION_TYPE_META[t].label).join(', ')}
                </p>
                <Button to={`/reading/${next.entry.id}`} size="lg" iconRight={reason.icon} className="mt-4 max-sm:w-full">
                  {reason.action}
                </Button>
              </>
            ) : (
              <>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Read like it is test day</h2>
                <p className="mt-1.5 text-[0.9375rem] text-muted">Passages for this paper are on their way.</p>
              </>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3" aria-label="Your reading so far" role="group">
          <Stat bare layout="row" tone="skill" icon={CircleCheck} label="Passages done" value={stats.done} unit={`/ ${stats.total}`} className={TILE} />
          <Stat bare layout="row" tone="good" icon={Target} label="Average score" value={pct === null ? '–' : pct} unit={pct === null ? undefined : '%'} className={TILE} />
          <Stat bare layout="row" tone="info" icon={TrendingUp} label="Band estimate" value={stats.band === null ? '–' : formatBand(stats.band)} className={TILE} />
          <Stat bare layout="row" tone="warn" icon={Clock} label="Time reading" value={stats.minutes} unit="min" className={TILE} />
        </div>
      </div>
    </Card>
  );
}
