import { useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck, Repeat } from 'lucide-react';
import { loadAllStudyPlans, manifest, useContent, type StudyPlan, type StudyPlanEntry } from '@/content';
import { EmptyArt, StudyDeskScene } from '@/graphics/art';
import { daysUntil } from '@/lib/dates';
import { useProfile, useProgress } from '@/store';
import { Button, EmptyState, ErrorState, Page, PageHeader, Skeleton, useConfirm } from '@/ui';
import { PlanFollow } from '../components/plan/PlanFollow';
import { PlanPicker } from '../components/plan/PlanPicker';
import { clearDone, setDone, useDoneMap } from '../logic/done';
import { activePlan, startKey } from '../logic/plans';

/** `/tools/study-plan`: choose a plan that fits the test date, then follow it day by day. */
export function StudyPlanScreen() {
  const entries = manifest.studyPlans;
  const done = useDoneMap();
  const testDate = useProfile((s) => s.profile.testDate);
  const daysLeft = daysUntil(testDate);
  const active = activePlan(done, entries.map((e) => e.id));
  const [picking, setPicking] = useState(false);
  const confirm = useConfirm();
  const { data, loading, error } = useContent(() => (entries.length > 0 ? loadAllStudyPlans() : Promise.resolve([])), [entries.length]);
  const plans = useMemo(() => new Map<string, StudyPlan>((data ?? []).flatMap((pack) => pack.items.map((p) => [p.id, p] as const))), [data]);

  const start = async (entry: StudyPlanEntry) => {
    const hasTicks = Object.keys(done).some((k) => k.startsWith(`${startKey(entry.id)}/`));
    if (hasTicks) {
      const ok = await confirm({ title: 'Start this plan again?', message: 'Your ticks for this plan will be cleared and Day 1 starts today.', confirmLabel: 'Start again', tone: 'danger' });
      if (!ok) return;
    }
    clearDone(`${startKey(entry.id)}/`);
    setDone(startKey(entry.id), false);
    useProgress.getState().markDone(startKey(entry.id));
    setPicking(false);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const plan = active ? plans.get(active.id) : undefined;
  const showPicker = picking || !active;

  return (
    <Page skill="guide" title="Study plan">
      <PageHeader
        back="/tools"
        backLabel="Tools"
        eyebrow="Study plan"
        eyebrowIcon={CalendarCheck}
        title={showPicker ? 'Pick a plan that fits' : 'Your study plan'}
        subtitle={showPicker ? 'Each plan gives you a short list of tasks a day. Tick them off and watch the progress grow.' : 'Today’s tasks first. Tap a task to open it, then tick it off.'}
        art={<StudyDeskScene className="h-auto w-full max-w-[220px]" />}
        actions={
          !showPicker ? (
            <Button variant="outline" icon={Repeat} onClick={() => setPicking(true)}>
              Change plan
            </Button>
          ) : active ? (
            <Button variant="ghost" onClick={() => setPicking(false)}>
              Back to my plan
            </Button>
          ) : undefined
        }
      />

      {entries.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={160} />}
          title="Study plans are on their way"
          body="Nimbus is still writing them. In the meantime, the learning path guides you step by step."
          action={<Button to="/path" iconRight={ArrowRight}>Open the learning path</Button>}
        />
      ) : showPicker ? (
        <PlanPicker entries={entries} daysLeft={daysLeft} testDate={testDate} activeId={active?.id ?? null} onStart={(e) => void start(e)} />
      ) : loading ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          <Skeleton variant="card" height={160} />
          <Skeleton variant="text" lines={2} />
          <Skeleton variant="card" height={260} />
        </div>
      ) : error || !plan || !active ? (
        <ErrorState error={error} title="We could not open your plan" message="Try again, or pick another plan." onRetry={() => window.location.reload()} action={<Button variant="outline" onClick={() => setPicking(true)}>Pick a plan</Button>} />
      ) : (
        <PlanFollow key={plan.id + active.startDay} plan={plan} startDay={active.startDay} done={done} />
      )}
    </Page>
  );
}
