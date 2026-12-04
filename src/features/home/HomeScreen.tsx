/**
 * Route `/`: the dashboard ("Today"). In three seconds the learner should see what to do next (today's plan and its
 * one Start button in the hero) and feel good about their progress (goal ring, streak, level, quests, skills).
 *
 * Phone: one column. Desktop: hero and today strip across the top, then a main column (quests, skills, explore)
 * beside a side column (word of the day, tip, recent activity), then "What's inside" across the bottom.
 */
import { useMemo } from 'react';
import { manifest } from '@/content';
import { dayKey, daysUntil, formatDate, weekdayLabel } from '@/lib/dates';
import { recentAttempts, useGoal, useNow, useProfile, useStreak, useToday } from '@/store';
import { Page, cx } from '@/ui';
import { hasContent } from '@/features/games/content';
import { DailyChallengeCard } from './components/DailyChallengeCard';
import { FirstSteps } from './components/FirstSteps';
import { Hero } from './components/Hero';
import { InsideBand } from './components/InsideBand';
import { QuestsCard } from './components/QuestsCard';
import { RecentActivity } from './components/RecentActivity';
import { ExploreRow, SkillsGrid } from './components/SkillsGrid';
import { TipOfDay } from './components/TipOfDay';
import { TodayStrip } from './components/TodayStrip';
import { VocabDue } from './components/VocabDue';
import { WordOfDay } from './components/WordOfDay';
import { exploreLines, greetingFor, heroBand, heroMessage, insideNumbers, skillCards, skyVariantFor, testCountdown } from './logic/dashboard';
import { computeNextStep, firstSteps, questActivity, showFirstSteps } from './logic/nextStep';
import { useDailyChallenge, useDailyPlan, useHomeCtx, useIsDark, useProjection } from './useHome';

const WEEKDAY_NAMES: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };

/** Each block rises in turn on arrival (the global reduced-motion switch turns this off). */
function rise(index: number): { className: string; style: { animationDelay: string } } {
  return { className: 'animate-rise', style: { animationDelay: `${Math.min(index, 8) * 45}ms` } };
}

export function HomeScreen() {
  const ctx = useHomeCtx();
  const name = useProfile((s) => s.profile.name).trim();
  const testDate = useProfile((s) => s.profile.testDate);
  const today = useToday();
  const now = useNow();
  const dark = useIsDark();
  const goal = useGoal();
  const streak = useStreak();

  const hour = new Date(now).getHours();
  const isNew = ctx.attempts.length === 0 && Object.keys(ctx.done).length === 0;
  const plan = useDailyPlan(ctx);
  const projection = useProjection(ctx);
  const daily = useDailyChallenge(ctx.attempts);
  const dailyReady = useMemo(() => hasContent('mixed'), []);
  const step = useMemo(() => computeNextStep(ctx, plan), [ctx, plan]);
  const steps = useMemo(() => firstSteps(ctx), [ctx]);
  const questRows = useMemo(() => ctx.quests.map((quest) => ({ quest, route: questActivity(ctx, quest).route })), [ctx]);
  const skills = useMemo(() => skillCards(ctx), [ctx]);
  const explore = useMemo(() => exploreLines(ctx), [ctx]);
  const inside = useMemo(() => insideNumbers(manifest.counts), []);
  const recent = useMemo(() => recentAttempts(ctx.attempts, 3), [ctx.attempts]);
  const message = heroMessage({ isNew, goalDone: goal.done, streak: streak.count, doneToday: streak.doneToday, atRisk: streak.atRisk });
  const greeting = greetingFor(hour);
  const dateLabel = `${WEEKDAY_NAMES[weekdayLabel(today)] ?? ''} ${formatDate(today, 'long').replace(/ \d{4}$/, '')}`.trim();
  const fresh = showFirstSteps(ctx);

  return (
    <Page skill="brand" title="Home" className="flex flex-col gap-5 sm:gap-6">
      <div {...rise(0)}>
        <Hero
          greeting={name ? `${greeting}, ${name}` : greeting}
          dateLabel={dateLabel}
          message={message.text}
          mood={message.mood}
          sky={skyVariantFor(hour, dark)}
          countdown={testCountdown(daysUntil(testDate, dayKey(now)))}
          step={step}
          hero={heroBand(ctx.bands)}
          bands={ctx.bands}
          targetBand={ctx.targetBand}
          plan={plan}
          projection={projection}
        />
      </div>

      <div {...rise(1)}>
        <TodayStrip />
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          {fresh ? (
            <div {...rise(2)}>
              <FirstSteps steps={steps} />
            </div>
          ) : null}
          {questRows.length > 0 ? (
            <div {...rise(3)}>
              <QuestsCard rows={questRows} />
            </div>
          ) : null}
          {dailyReady ? (
            <div {...rise(4)}>
              <DailyChallengeCard status={daily} />
            </div>
          ) : null}
          <div {...rise(4)}>
            <VocabDue due={ctx.srs.due} />
          </div>
          <div {...rise(5)}>
            <SkillsGrid cards={skills} />
          </div>
          <div {...rise(6)}>
            <ExploreRow lines={explore} />
          </div>
        </div>

        <aside aria-label="Today's extras" className={cx('flex min-w-0 flex-col gap-5 sm:gap-6')}>
          <div {...rise(4)}>
            <WordOfDay day={today} />
          </div>
          <div {...rise(5)}>
            <TipOfDay day={today} />
          </div>
          <div {...rise(6)}>
            <RecentActivity attempts={recent} now={now} />
          </div>
        </aside>
      </div>

      <div {...rise(7)}>
        <InsideBand numbers={inside} />
      </div>
    </Page>
  );
}
