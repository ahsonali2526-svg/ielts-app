/**
 * The top of the grammar hub: the recommended lesson as a bold hero, the learner's progress beside it, and the
 * doorway to common-mistakes practice.
 */
import { ArrowRight, BookOpen, CheckCircle2, ListChecks, Target, TrendingUp, Zap } from 'lucide-react';
import { Link } from 'react-router';
import type { GrammarEntry } from '@/content';
import { Mascot, Sparkles } from '@/graphics/art';
import { Badge, Button, Card, ProgressRing, Stat, cx } from '@/ui';
import { categoryLabel, levelLabel, practiseMinutes, recommendCopy, type HubStats, type Recommendation } from '../logic';
import { categoryIcon } from '../meta';

export function RecommendedHero({ rec, className }: { rec: Recommendation<GrammarEntry>; className?: string }) {
  const { entry, reason } = rec;
  const Icon = categoryIcon(entry.category);
  const action = reason === 'practise' ? 'Practise it now' : reason === 'improve' || reason === 'refresh' ? 'Go again' : 'Start the lesson';
  return (
    <Card tone="gradient" padding="none" className={cx('relative isolate overflow-hidden p-6 sm:p-7', className)}>
      <span aria-hidden="true" className="absolute -top-20 -right-14 -z-10 size-64 rounded-full bg-on-brand/10" />
      <span aria-hidden="true" className="absolute -bottom-24 left-1/4 -z-10 size-56 rounded-full bg-on-brand/6" />
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="inline-flex h-7 items-center gap-1.5 rounded-full bg-on-brand/18 px-3 text-[0.8125rem] font-bold text-white">
            <Target aria-hidden="true" className="size-3.5" />
            Recommended next
          </p>
          <h2 className="mt-3 font-display text-[1.625rem] leading-tight font-extrabold tracking-tight text-white sm:text-[2rem]">{entry.title}</h2>
          <p className="mt-1.5 text-[0.9375rem] font-semibold text-white/90">{recommendCopy(reason, null)}</p>
        </div>
        <div aria-hidden="true" className="relative -mt-1 -mr-1 hidden w-28 shrink-0 sm:block">
          <Sparkles size={30} color="currentColor" className="absolute -top-1 -left-3 text-on-brand" />
          <Mascot mood={reason === 'improve' ? 'think' : 'read'} size={112} animated className="h-auto w-full" />
        </div>
      </div>
      <p className="mt-3 line-clamp-3 max-w-2xl text-base leading-relaxed text-white/90">{entry.summary}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-[0.8125rem] font-bold text-white">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-on-brand/14 px-3 ring-1 ring-on-brand/20">
          <Icon aria-hidden="true" className="size-3.5" />
          {categoryLabel(entry.category)}
        </span>
        <span className="inline-flex h-7 items-center rounded-full bg-on-brand/14 px-3 ring-1 ring-on-brand/20">{levelLabel(entry.level)}</span>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-on-brand/14 px-3 ring-1 ring-on-brand/20">
          <ListChecks aria-hidden="true" className="size-3.5" />
          {entry.exercises} questions · {practiseMinutes(entry.exercises)} min
        </span>
      </div>
      <Button
        to={`/grammar/${entry.id}`}
        size="lg"
        variant="soft"
        iconRight={ArrowRight}
        className="mt-6 w-full bg-surface text-skill-ink shadow-raised hover:bg-surface sm:w-auto"
      >
        {action}
      </Button>
    </Card>
  );
}

export function ProgressPanel({ stats, openMistakes, className }: { stats: HubStats; openMistakes: number; className?: string }) {
  const pct = stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;
  const avg = stats.avgPct === null ? null : Math.round(stats.avgPct * 100);
  return (
    <Card className={cx('flex flex-col gap-5', className)}>
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} size={92} thickness={9} label="Lessons completed">
          <span className="flex flex-col items-center leading-none">
            <span className="font-display text-xl font-extrabold text-ink tabular">{stats.completed}</span>
            <span className="mt-0.5 text-xs font-semibold text-muted">of {stats.total}</span>
          </span>
        </ProgressRing>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">Your grammar</h2>
          <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted">
            {stats.completed === 0 ? 'Practise a lesson to see your scores here.' : `${stats.completed} ${stats.completed === 1 ? 'lesson' : 'lessons'} practised. Keep the run going.`}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stat bare icon={TrendingUp} tone="good" label="Average best" value={avg === null ? '–' : avg} unit={avg === null ? undefined : '%'} />
        <Stat bare icon={CheckCircle2} tone="skill" label="Questions" value={stats.exercises.toLocaleString('en-GB')} />
      </div>
      <div className="space-y-2 border-t border-line pt-4">
        {(['foundation', 'intermediate', 'advanced'] as const).map((level) => {
          const b = stats.byLevel[level];
          if (b.total === 0) return null;
          return (
            <div key={level} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 font-semibold text-ink">{levelLabel(level)}</span>
              <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-3">
                <span className="block h-full rounded-full bg-linear-to-r from-skill-from to-skill-to transition-[width] duration-500" style={{ width: `${(b.completed / b.total) * 100}%` }} />
              </span>
              <span className="w-12 shrink-0 text-right font-semibold text-muted tabular">
                {b.completed}/{b.total}
              </span>
            </div>
          );
        })}
      </div>
      {openMistakes > 0 ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-muted">
          <BookOpen aria-hidden="true" className="size-4 text-warn" />
          {openMistakes} grammar {openMistakes === 1 ? 'slip' : 'slips'} to review in{' '}
          <Link to="/progress" className="font-bold text-skill-ink underline-offset-2 hover:underline">
            Progress
          </Link>
        </p>
      ) : null}
    </Card>
  );
}

export function MistakesDoor({ count, className }: { count: number; className?: string }) {
  return (
    <Card to="/grammar/mistakes" tone="skill" className={cx('group relative flex items-center gap-4 overflow-hidden sm:gap-5', className)}>
      <span aria-hidden="true" className="relative shrink-0">
        <Mascot mood="think" size={84} className="transition-transform duration-300 group-hover:-rotate-3" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-ink sm:text-xl">Common mistakes</h2>
          <Badge tone="warn" size="sm" icon={Zap}>
            Quick-fire
          </Badge>
        </div>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">
          {count > 0 ? `${count} slips that cost marks, each with the fix and the reason. Race through 10 for bonus XP.` : 'The slips that cost marks, with the fix and the reason.'}
        </p>
      </div>
      <ArrowRight aria-hidden="true" className="size-6 shrink-0 text-skill-ink transition-transform duration-200 group-hover:translate-x-1" />
    </Card>
  );
}
