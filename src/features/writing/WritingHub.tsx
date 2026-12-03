/**
 * /writing: the Writing hub. Tabs for Academic Task 1, General Training letters, Task 2 and band samples (the
 * default tab follows the learner's module), filters, cards with done / draft state, and how Writing is marked.
 */
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight, PenLine } from 'lucide-react';
import { manifest } from '@/content';
import { SkillArt } from '@/graphics/art';
import { useProfile, useProgress } from '@/store';
import { Button, Page, PageHeader, TabPanel, Tabs } from '@/ui';
import { LetterBrowser, SampleBrowser, Task1Browser, Task2Browser, useStatusOf } from './browsers';
import { defaultTab, isHubTab, suggestNext, type HubTab } from './hub';
import { HubStats, TabIntro } from './hubParts';
import { sampleRoute, taskRoute } from './labels';
import { MarkingStrip } from './MarkingStrip';
import { listFor } from './taskModel';

/** The hub's last query (tab + filters) for this visit, so coming back from a task restores the list. */
let remembered = '';

function TabLabel({ main, sub }: { main: string; sub?: string }) {
  return (
    <>
      {main}
      {sub ? <span className="font-semibold opacity-70 max-sm:hidden"> · {sub}</span> : null}
    </>
  );
}

const TABS = [
  { value: 'task1' as const, label: <TabLabel main="Task 1" sub="Academic" /> },
  { value: 'letters' as const, label: <TabLabel main="Letters" sub="General Training" /> },
  { value: 'task2' as const, label: <TabLabel main="Task 2" sub="Essays" /> },
  { value: 'samples' as const, label: <TabLabel main="Samples" sub="Band levels" /> },
];

function useNextAction(tab: HubTab): { label: string; to: string; note: string } | null {
  const statusOf = useStatusOf();
  const drafts = useProgress((s) => s.drafts);
  const done = useProgress((s) => s.done);
  return useMemo(() => {
    if (tab === 'samples') {
      const entry = manifest.bandSamples.find((e) => done[`writing/${e.id}`] === undefined) ?? manifest.bandSamples[0];
      return entry ? { label: 'Compare band levels', to: sampleRoute(entry.id), note: entry.title } : null;
    }
    const kind = tab === 'letters' ? 'letter' : tab;
    const list = listFor(kind);
    const next = suggestNext(list, statusOf, drafts);
    if (!next) return null;
    const label = next.reason === 'draft' ? 'Continue your draft' : next.reason === 'new' ? 'Start the next task' : 'Practise again';
    return { label, to: taskRoute(kind, next.entry.id), note: next.entry.title };
  }, [tab, statusOf, drafts, done]);
}

export function WritingHub() {
  const module = useProfile((s) => s.profile.module);
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: HubTab = isHubTab(tabParam) ? tabParam : defaultTab(module);
  const next = useNextAction(tab);

  // Restore this visit's filters when the learner comes back to the same tab with a bare link.
  useEffect(() => {
    if (!remembered) return;
    const saved = new URLSearchParams(remembered);
    const onlyTab = [...params.keys()].every((k) => k === 'tab');
    const savedTab = saved.get('tab');
    if (onlyTab && [...saved.keys()].length > 1 && (savedTab === tabParam || (!tabParam && savedTab === tab))) setParams(saved, { replace: true });
    // Runs once on arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    remembered = params.toString();
  }, [params]);

  const counts = manifest.task1.length + manifest.letters.length + manifest.task2.length;
  return (
    <Page skill="writing" title="Writing">
      <PageHeader
        eyebrow="Writing"
        eyebrowIcon={PenLine}
        title="Writing"
        subtitle={counts ? `Plan, write and get instant checks on ${counts} real-style tasks, then compare with band 9 model answers.` : 'Plan, write and compare with model answers.'}
        art={<SkillArt skill="writing" size={176} className="h-auto w-full" />}
        actions={
          next ? (
            <div className="flex min-w-0 flex-col items-start gap-1.5">
              <Button variant="primary" size="lg" iconRight={ArrowRight} to={next.to}>{next.label}</Button>
              <p className="max-w-72 truncate pl-1 text-sm text-muted">{next.note}</p>
            </div>
          ) : null
        }
      />

      <HubStats />

      <div className="mt-8 sm:mt-10">
        <Tabs id="writing-hub" label="Kind of task" full value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={TABS} />
        <TabPanel tabsId="writing-hub" value={tab} active>
          <TabIntro tab={tab} />
          {tab === 'task1' ? <Task1Browser /> : tab === 'letters' ? <LetterBrowser /> : tab === 'task2' ? <Task2Browser /> : <SampleBrowser />}
        </TabPanel>
      </div>

      <MarkingStrip className="mt-12 sm:mt-14" />
    </Page>
  );
}
