/**
 * Overview: estimated band against the target, the four-skill radar, level, streak, this week against the goal,
 * the practice calendar, headline counters and where the time went. A new learner sees Nimbus and four first goals.
 */
import { useMemo } from 'react';
import { CalendarDays, Clock, Target } from 'lucide-react';
import { BandGauge, Donut, Heatmap, RadarChart } from '@/graphics/charts';
import { formatDate } from '@/lib/dates';
import { formatBand } from '@/lib/scoring';
import { skillStats, useBands, useGame, useGoal, useProfile, useProgress, useToday, useWeek } from '@/store';
import { BandBadge, Button, SKILL_META } from '@/ui';
import { formatCount, kindLabel, kindSkill } from '../logic/format';
import { firstGoals, headline, heatDays, heatStats, timeBySkill, weekStudy } from '../logic/overview';
import { CORE_SKILLS } from '../logic/skills';
import { Panel, rise } from '../parts';
import { Counters, FirstGoals, LevelCard, StreakCard, WeekCard } from './overviewParts';

export function OverviewTab() {
  const bands = useBands();
  const targetBand = useProfile((s) => s.profile.targetBand);
  const dailyGoalMin = useProfile((s) => s.profile.dailyGoalMin);
  const attempts = useProgress((s) => s.attempts);
  const counters = useGame((s) => s.counters);
  const days = useGame((s) => s.days);
  const bestStreak = useGame((s) => s.streak.best);
  const goal = useGoal();
  const week = useWeek();
  const today = useToday();

  const stats = useMemo(() => skillStats(attempts), [attempts]);
  const head = useMemo(() => headline(counters, days), [counters, days]);
  const heat = useMemo(() => heatDays(days), [days]);
  const heatFacts = useMemo(() => heatStats(heat, today), [heat, today]);
  const study = useMemo(() => weekStudy(week, dailyGoalMin), [week, dailyGoalMin]);
  const time = useMemo(() => timeBySkill(stats), [stats]);
  const tried = CORE_SKILLS.filter((s) => stats[s].attempts > 0);
  const nextSkill = CORE_SKILLS.find((s) => !tried.includes(s) && bands[s] === null) ?? 'reading';
  const goals = firstGoals({
    activities: Math.max(attempts.length, counters.activities ?? 0),
    todayMinutes: goal.seconds / 60,
    dailyGoalMin,
    bands,
    tried,
    bestStreak,
    nextSkillRoute: SKILL_META[nextSkill].route,
  });
  const showGoals = goals.some((g) => !g.done);
  const known = CORE_SKILLS.filter((s) => bands[s] !== null);
  const missing = CORE_SKILLS.filter((s) => bands[s] === null);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {showGoals ? (
        <div {...rise(0)}>
          <FirstGoals goals={goals} fresh={attempts.length === 0} />
        </div>
      ) : null}

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <div {...rise(1, 'min-w-0')}>
          <Panel title="Estimated band" icon={<Target aria-hidden="true" className="size-5 text-brand" />} aside={<span className="text-sm font-semibold text-muted">Target {formatBand(targetBand)}</span>} className="h-full">
            <div className="mx-auto w-full max-w-[320px]">
              <BandGauge band={bands.overall} target={targetBand} tone="brand" label={bands.overall === null ? 'Overall band' : 'Overall estimate'} />
            </div>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Band per skill">
              {CORE_SKILLS.map((s) => (
                <li key={s} className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 px-2 py-3">
                  <span className="text-[0.8125rem] font-bold text-muted">{SKILL_META[s].label}</span>
                  {bands[s] === null ? <span className="text-sm font-semibold text-faint">Not yet</span> : <BandBadge band={bands[s]} size="sm" />}
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              {missing.length === 0
                ? 'Worked out from your most recent sets in each skill. It is an estimate, not an official score.'
                : known.length === 0
                  ? 'Finish a set in each of the four skills and your overall estimate appears here.'
                  : `Try ${missing.map((s) => SKILL_META[s].label).join(' and ')} to see your overall estimate.`}
            </p>
            {missing.length > 0 ? (
              <Button variant="soft" size="sm" to={SKILL_META[missing[0] ?? 'reading'].route} className="self-start">
                Try {SKILL_META[missing[0] ?? 'reading'].label}
              </Button>
            ) : null}
          </Panel>
        </div>

        <div {...rise(2, 'min-w-0')}>
          <Panel title="Skill profile" aside={<span className="text-sm font-semibold text-muted">You vs target</span>} className="h-full">
            <div className="mx-auto w-full max-w-[400px]">
              <RadarChart
                axes={CORE_SKILLS.map((s) => ({ label: SKILL_META[s].label, value: bands[s] ?? 0 }))}
                compare={CORE_SKILLS.map(() => targetBand)}
                valueLabel="You"
                compareLabel="Target"
                tone="brand"
                formatValue={(v) => (v > 0 ? formatBand(v) : '–')}
              />
            </div>
            <p className="text-sm text-muted">{known.length === 0 ? 'Each skill you try adds a corner to this shape.' : 'The bigger the shape, the closer you are to your target.'}</p>
          </Panel>
        </div>
      </div>

      <div className="grid gap-5 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div {...rise(3, 'min-w-0')}>
          <LevelCard />
        </div>
        <div {...rise(4, 'min-w-0')}>
          <StreakCard />
        </div>
        <div {...rise(5, 'min-w-0 md:col-span-2 lg:col-span-1')}>
          <WeekCard study={study} dailyGoalMin={dailyGoalMin} />
        </div>
      </div>

      <div {...rise(6)}>
        <Counters head={head} />
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div {...rise(7, 'min-w-0')}>
          <Panel
            title="Practice calendar"
            icon={<CalendarDays aria-hidden="true" className="size-5 text-brand" />}
            className="h-full"
          >
            <Heatmap days={heat} endDay={today} unit="min" tone="brand" />
            <dl className="grid grid-cols-3 gap-2">
              <HeatFact label="Last 30 days" value={heatFacts.last30 === 1 ? '1 day' : `${formatCount(heatFacts.last30)} days`} />
              <HeatFact label="Per active day" value={heatFacts.best ? `${formatCount(heatFacts.avgMinutes)} min` : '–'} />
              <HeatFact label="Best day" value={heatFacts.best ? `${formatCount(heatFacts.best.minutes)} min` : '–'} hint={heatFacts.best ? formatDate(heatFacts.best.day, 'short') : undefined} />
            </dl>
            <p className="mt-auto text-sm text-muted">Darker squares mean more minutes that day. Point at a square to see it.</p>
          </Panel>
        </div>
        <div {...rise(8, 'min-w-0')}>
          <Panel title="Where your time goes" icon={<Clock aria-hidden="true" className="size-5 text-brand" />} className="h-full">
            {time.length === 0 ? (
              <p className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">Your minutes per skill show up here after your first activity.</p>
            ) : (
              <Donut
                segments={time.slice(0, 6).map((t) => ({ label: kindLabel(t.kind), value: t.minutes, tone: kindSkill(t.kind) }))}
                centre={
                  <span className="flex flex-col items-center leading-tight">
                    <span className="tabular font-display text-2xl font-extrabold text-ink">{formatCount(time.reduce((s, t) => s + t.minutes, 0))}</span>
                    <span className="text-xs font-bold uppercase tracking-wide text-muted">min</span>
                  </span>
                }
                formatValue={(v) => `${formatCount(v)} min`}
                label="Minutes per skill"
              />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function HeatFact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface-2 px-3 py-2.5">
      <dt className="truncate text-[0.8125rem] font-bold text-muted">{label}</dt>
      <dd className="tabular truncate font-display text-lg font-extrabold text-ink">
        {value}
        {hint ? <span className="ml-1.5 font-sans text-xs font-semibold text-muted">{hint}</span> : null}
      </dd>
    </div>
  );
}
