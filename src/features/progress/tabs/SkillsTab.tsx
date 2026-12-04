/**
 * Skills: one card per skill with attempts, average score, time, how much of the bank has been tried, a trend
 * line (bands for the four exam skills and mocks, percentages for vocabulary and grammar), the strongest and
 * weakest question types (the weak one opens a drill of that type when it has open mistakes), and one "Practise"
 * button.
 */
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronRight, History, ThumbsUp, TrendingDown } from 'lucide-react';
import { manifest } from '@/content';
import { SkillArt } from '@/graphics/art';
import { TrendChart } from '@/graphics/charts';
import { formatRelative } from '@/lib/dates';
import type { ActivityKind } from '@/lib/gamification';
import { formatBand } from '@/lib/scoring';
import { useBands, useProfile, useProgress, type Attempt, type BandEstimates, type MistakeEntry } from '@/store';
import { BandBadge, Button, Card, SKILL_META, SkillScope, cx } from '@/ui';
import { formatCount, formatHours, kindSkill } from '../logic/format';
import { tabSearch } from '../logic/tabs';
import { BUILD_SKILLS, CORE_SKILLS, bankSize, mistakeTags, skillSummary, strongestWeakest, typeBreakdown, uniqueTried, type SkillSummary } from '../logic/skills';
import { rise } from '../parts';
import { drillPath } from '../drill/logic';

const ORDER: readonly ActivityKind[] = [...CORE_SKILLS, ...BUILD_SKILLS];

export function SkillsTab() {
  const attempts = useProgress((s) => s.attempts);
  const mistakes = useProgress((s) => s.mistakes);
  const module = useProfile((s) => s.profile.module);
  const target = useProfile((s) => s.profile.targetBand);
  const bands = useBands();

  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
      {ORDER.map((kind, i) => (
        <div key={kind} {...rise(i, 'min-w-0')}>
          <SkillCard kind={kind} attempts={attempts} mistakes={mistakes} module={module} bands={bands} target={target} />
        </div>
      ))}
    </div>
  );
}

interface CardProps {
  kind: ActivityKind;
  attempts: readonly Attempt[];
  mistakes: readonly MistakeEntry[];
  module: 'academic' | 'general';
  bands: BandEstimates;
  target: number;
}

function SkillCard({ kind, attempts, mistakes, module, bands, target }: CardProps) {
  const skill = kindSkill(kind);
  const meta = SKILL_META[skill];
  const summary = useMemo(() => skillSummary(attempts, kind, module, bands), [attempts, kind, module, bands]);
  const types = useMemo(() => strongestWeakest(typeBreakdown(attempts, kind)), [attempts, kind]);
  const tags = useMemo(() => mistakeTags(mistakes, kind), [mistakes, kind]);
  const bank = bankSize(kind, manifest.counts);
  const tried = useMemo(() => uniqueTried(attempts, kind), [attempts, kind]);
  const empty = summary.trend.length === 0;
  const weakTag = !types.weakest && tags[0] && tags[0].open > 0 ? tags[0] : null;
  const weakestOpen = types.weakest ? (tags.find((t) => t.tag === types.weakest?.type)?.open ?? 0) : 0;

  return (
    <SkillScope skill={skill} as="article" aria-labelledby={`skill-${kind}`} className="h-full">
      <Card padding="lg" className="flex h-full flex-col gap-4">
        <header className="flex items-center gap-4">
          <SkillArt skill={skill} size={64} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id={`skill-${kind}`} className="font-display text-xl font-extrabold tracking-tight text-ink">{meta.label}</h2>
            <p className="truncate text-sm text-muted">
              {summary.lastAt === null ? meta.blurb : `Last practised ${formatRelative(summary.lastAt)}`}
            </p>
          </div>
          <Headline summary={summary} />
        </header>

        <dl className="grid grid-cols-3 gap-2">
          <Fact label="Attempts" value={formatCount(summary.attempts)} />
          <Fact label={summary.avgBand !== null && summary.avgPct === null ? 'Avg band' : 'Average'} value={averageText(summary)} />
          <Fact label="Time" value={summary.seconds >= 3600 ? formatHours(summary.seconds) : `${Math.round(summary.seconds / 60)} min`} />
        </dl>

        {empty ? (
          <div className="flex flex-1 flex-col items-start justify-center gap-1 rounded-2xl border-2 border-dashed border-line p-4">
            <p className="font-bold text-ink">{summary.attempts > 0 ? 'No scored sets yet' : `No ${meta.label.toLowerCase()} yet`}</p>
            <p className="text-sm text-muted">
              {summary.attempts > 0 ? (kind === 'vocabulary' ? 'Flashcard reviews have no score. Take a deck quiz to start your trend line.' : 'Scored results draw your trend line here.') : bank.total > 0 ? `${formatCount(bank.total)} ${bank.noun} are waiting for you. Your first result starts the chart.` : 'Your first result starts the chart.'}
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            <TrendChart
              points={summary.trend}
              target={summary.trendKind === 'band' ? target : undefined}
              yDomain={summary.trendKind === 'pct' ? [0, 100] : undefined}
              label={summary.trendKind === 'pct' ? 'Score' : 'Band'}
              formatValue={summary.trendKind === 'pct' ? (v) => `${Math.round(v)}%` : (v) => formatBand(v)}
              tone="skill"
              height={150}
            />
          </div>
        )}

        {types.strongest || types.weakest || weakTag ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {types.strongest ? (
              <TypeRow icon={<ThumbsUp className="size-4" />} tone="good" heading="Strongest" label={types.strongest.label} detail={`${types.strongest.correct} of ${types.strongest.total} right`} />
            ) : null}
            {types.weakest ? (
              <TypeRow
                icon={<TrendingDown className="size-4" />}
                tone="warn"
                heading="Work on"
                label={types.weakest.label}
                detail={`${types.weakest.correct} of ${types.weakest.total} right`}
                to={weakestOpen > 0 ? drillPath(kind, types.weakest.type) : undefined}
              />
            ) : weakTag ? (
              <TypeRow
                icon={<TrendingDown className="size-4" />}
                tone="warn"
                heading="Trickiest"
                label={weakTag.label}
                detail={weakTag.open === 1 ? '1 open mistake' : `${weakTag.open} open mistakes`}
                to={drillPath(kind, weakTag.tag)}
              />
            ) : null}
          </ul>
        ) : null}

        <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="tabular text-sm text-muted">
            {bank.total > 0 ? `${formatCount(Math.min(tried, bank.total))} of ${formatCount(bank.total)} ${bank.noun} tried` : tried > 0 ? `${formatCount(tried)} tried` : ''}
          </p>
          <div className="flex gap-2">
            {summary.attempts > 0 ? (
              <Button variant="ghost" size="sm" icon={History} to={`/progress${tabSearch('history', { skill: kind })}`}>History</Button>
            ) : null}
            <Button variant="skill" size="sm" iconRight={ArrowRight} to={meta.route}>Practise</Button>
          </div>
        </footer>
      </Card>
    </SkillScope>
  );
}

function averageText(s: SkillSummary): string {
  if (s.avgPct !== null) return `${Math.round(s.avgPct * 100)}%`;
  if (s.avgBand !== null) return formatBand(s.avgBand);
  return '–';
}

function Headline({ summary }: { summary: SkillSummary }) {
  if (summary.band !== null) return <BandBadge band={summary.band} size="md" />;
  if (summary.kind === 'mock' && summary.avgBand !== null) return <BandBadge band={summary.avgBand} size="md" />;
  if (summary.bestPct !== null) {
    return (
      <span className="shrink-0 rounded-full bg-skill-soft px-3 py-1 text-right">
        <span className="tabular block font-display text-lg font-extrabold leading-tight text-skill-ink">{Math.round(summary.bestPct * 100)}%</span>
        <span className="block text-[0.6875rem] font-bold uppercase tracking-wide text-skill-ink/80">Best</span>
      </span>
    );
  }
  return null;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-skill-soft/60 px-3 py-2.5">
      <dt className="truncate text-[0.8125rem] font-bold text-skill-ink">{label}</dt>
      <dd className="tabular truncate font-display text-lg font-extrabold text-ink">{value}</dd>
    </div>
  );
}

/** One question type. With `to` the whole row opens that type's drill. */
function TypeRow({ icon, tone, heading, label, detail, to }: { icon: ReactNode; tone: 'good' | 'warn'; heading: string; label: string; detail: string; to?: string }) {
  const body = (
    <>
      <span aria-hidden="true" className={cx('mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-white', tone === 'good' ? 'bg-good' : 'bg-warn')}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className={cx('text-[0.8125rem] font-bold', tone === 'good' ? 'text-good-ink' : 'text-warn-ink')}>{heading}</p>
        <p className="line-clamp-2 font-bold leading-snug text-ink">{label}</p>
        <p className="text-sm text-muted">{detail}{to ? <span className="font-semibold text-warn-ink"> · Drill it</span> : null}</p>
      </div>
    </>
  );
  const box = cx('flex min-w-0 items-start gap-2.5 rounded-2xl p-3', tone === 'good' ? 'bg-good-soft' : 'bg-warn-soft');
  if (!to) return <li className={box}>{body}</li>;
  return (
    <li className="min-w-0">
      <Link
        to={to}
        aria-label={`Drill ${label}: ${detail}`}
        className={cx(box, 'group h-full transition-[filter] hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warn')}
      >
        {body}
        <ChevronRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-warn-ink transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}
