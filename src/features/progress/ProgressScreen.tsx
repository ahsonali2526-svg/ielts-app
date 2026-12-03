/**
 * Route `/progress`: five tabs (Overview, Skills, History, Mistakes, Achievements) kept in `?tab=`, so a link such as
 * `/progress?tab=mistakes` opens the right one and back/forward move between tabs. Each tab loads on demand.
 */
import { Suspense, lazy, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Mascot } from '@/graphics/art';
import { useGame, useLevel, useProgress, useStreak } from '@/store';
import { Page, PageHeader, TabPanel, Tabs } from '@/ui';
import { formatCount } from './logic/format';
import { PROGRESS_TABS, TAB_LABEL, parseTab, tabSearch, type ProgressTab } from './logic/tabs';
import { TabBoundary, TabSkeleton } from './parts';

const OverviewTab = lazy(() => import('./tabs/OverviewTab').then((m) => ({ default: m.OverviewTab })));
const SkillsTab = lazy(() => import('./tabs/SkillsTab').then((m) => ({ default: m.SkillsTab })));
const HistoryTab = lazy(() => import('./tabs/HistoryTab').then((m) => ({ default: m.HistoryTab })));
const MistakesTab = lazy(() => import('./tabs/MistakesTab').then((m) => ({ default: m.MistakesTab })));
const AchievementsTab = lazy(() => import('./tabs/AchievementsTab').then((m) => ({ default: m.AchievementsTab })));

const PANELS: Record<ProgressTab, typeof OverviewTab> = {
  overview: OverviewTab,
  skills: SkillsTab,
  history: HistoryTab,
  mistakes: MistakesTab,
  achievements: AchievementsTab,
};

export function ProgressScreen() {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get('tab'));
  const attempts = useProgress((s) => s.attempts.length);
  const mistakes = useProgress((s) => s.mistakes);
  const badges = useGame((s) => s.badges);
  const xp = useGame((s) => s.xp);
  const level = useLevel();
  const streak = useStreak();

  const open = useMemo(() => mistakes.filter((m) => !m.resolved).length, [mistakes]);
  const earned = Object.keys(badges).length;
  const isNew = attempts === 0 && xp === 0;

  const tabs = PROGRESS_TABS.map((value) => ({
    value,
    label: TAB_LABEL[value],
    count: value === 'mistakes' && open > 0 ? open : value === 'achievements' && earned > 0 ? earned : undefined,
  }));

  const subtitle = isNew
    ? 'Every answer you give lands here. Finish one activity and watch this page come to life.'
    : `Level ${level.level} ${level.title} · ${formatCount(xp)} XP${streak.count > 0 ? ` · ${streak.count}\u2011day streak` : ''}`;

  const Panel = PANELS[tab];

  return (
    <Page skill="brand" title={tab === 'overview' ? 'Progress' : `${TAB_LABEL[tab]} · Progress`} className="flex flex-col gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Your progress"
        title={isNew ? 'Your journey starts here' : 'Look how far you have come'}
        subtitle={subtitle}
        art={<Mascot mood={isNew ? 'wave' : streak.count >= 3 ? 'proud' : 'cheer'} size={112} animated />}
      />

      <Tabs
        id="progress-tabs"
        label="Progress sections"
        tabs={tabs}
        value={tab}
        onChange={(next) => setParams(new URLSearchParams(tabSearch(next)), { preventScrollReset: true })}
        className="-mt-1"
      />

      <TabPanel tabsId="progress-tabs" value={tab} active>
        <TabBoundary key={tab}>
          <Suspense fallback={<TabSkeleton />}>
            <Panel />
          </Suspense>
        </TabBoundary>
      </TabPanel>
    </Page>
  );
}
