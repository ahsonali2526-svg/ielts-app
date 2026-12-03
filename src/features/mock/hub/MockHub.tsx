import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight, Award, ClipboardCheck, RotateCcw, Target } from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt, Mascot, SkillArt } from '@/graphics/art';
import { useProfile, useProgress, type Module } from '@/store';
import { Button, Card, EmptyState, Page, PageHeader, Segmented, Stat, useIsMobile } from '@/ui';
import { MODULE_LABEL } from '../logic/constants';
import { mockHistory, moduleSummary, nextTest } from '../logic/history';
import { testsFor } from '../logic/plan';
import { runnerPath } from '../paths';
import { FormatCard } from './FormatCard';
import { HistoryCard } from './HistoryCard';
import { TestCard } from './TestCard';
import { useResume } from './useResume';

const MODULES: readonly { value: Module; label: string }[] = [
  { value: 'academic', label: 'Academic' },
  { value: 'general', label: 'General Training' },
];

export function MockHub() {
  const profile = useProfile((s) => s.profile);
  const mobile = useIsMobile();
  const attempts = useProgress((s) => s.attempts);
  const [params, setParams] = useSearchParams();
  const asked = params.get('module');
  const module: Module = asked === 'general' || asked === 'academic' ? asked : profile.module;

  const tests = useMemo(() => testsFor(module, manifest.mockTests ?? []), [module]);
  const history = useMemo(() => mockHistory(attempts, tests), [attempts, tests]);
  const summary = useMemo(() => moduleSummary(attempts, tests), [attempts, tests]);
  const resume = useResume(tests);
  const next = useMemo(() => nextTest(tests, history, new Set(Object.keys(resume))), [tests, history, resume]);
  const nextResume = next ? resume[next.id] : undefined;

  const setModule = (value: Module) => {
    const nextParams = new URLSearchParams(params);
    if (value === profile.module) nextParams.delete('module');
    else nextParams.set('module', value);
    setParams(nextParams, { replace: true });
  };

  const bandNote = (
    <Card tone="soft" padding="lg" className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">How your band is worked out</h2>
      <p className="text-[0.9375rem] leading-relaxed text-muted">
        Listening and Reading are marked for you and turned into bands with the official tables. You mark Writing and Speaking against the examiner criteria. The overall band is the average of the four, rounded the IELTS way.
      </p>
    </Card>
  );

  return (
    <Page skill="mock" title="Mock tests">
      <PageHeader
        eyebrow="Full rehearsal"
        title="Mock tests"
        subtitle="The whole IELTS test in one sitting, timed like the real thing. Or warm up with one section."
        art={<SkillArt skill="mock" size={120} />}
        actions={<Segmented label="Test type" options={MODULES} value={module} onChange={setModule} />}
      />

      {tests.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title={`No ${MODULE_LABEL[module]} tests yet`}
          body="New mock tests are on their way. Meanwhile, practise each skill on its own."
          action={<Button variant="outline" to="/path">Open my learning path</Button>}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {next ? (
            <Card tone="gradient" padding="lg" className="relative overflow-hidden">
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <Mascot mood={nextResume ? 'think' : 'cheer'} size={mobile ? 68 : 104} animated className="absolute -right-1 -top-2 shrink-0 sm:static sm:self-center" />
                <div className="min-w-0 flex-1 pr-16 sm:pr-0">
                  <p className="font-display text-sm font-bold uppercase tracking-wide text-white/80">{nextResume ? 'Pick up where you left off' : 'Ready for a rehearsal?'}</p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                    {MODULE_LABEL[module]} mock test {next.number}
                  </h2>
                  <p className="mt-1.5 max-w-xl text-[0.9375rem] text-white/85">
                    {nextResume
                      ? `Your answers are saved${nextResume.where ? ` (${nextResume.where})` : ''}. The clock waits for you.`
                      : 'About 2 hours 45 minutes. Find a quiet spot, put your phone on silent and take it in one go.'}
                  </p>
                </div>
                <Button size="lg" variant="soft" icon={nextResume ? RotateCcw : undefined} iconRight={nextResume ? undefined : ArrowRight} to={runnerPath(next.id, nextResume?.scope ?? 'full')} className="w-full shrink-0 bg-surface text-skill-ink shadow-raised hover:bg-surface sm:w-auto">
                  {nextResume ? 'Continue' : 'Start the full test'}
                </Button>
              </div>
            </Card>
          ) : null}

          <div className="grid gap-2.5 sm:grid-cols-3 sm:gap-3">
            <Stat icon={Award} layout={mobile ? 'row' : 'stack'} label="Best overall band" value={summary.bestOverall === null ? '–' : summary.bestOverall.toFixed(1)} hint={summary.bestOverall === null ? 'Take a full test to get one' : 'From a full test with all four sections'} />
            <Stat icon={ClipboardCheck} layout={mobile ? 'row' : 'stack'} label="Full tests taken" value={summary.fullCount} hint={summary.sectionCount ? `Plus ${summary.sectionCount} single sections` : 'Single sections count separately'} />
            <Stat icon={Target} layout={mobile ? 'row' : 'stack'} label="Your target" value={profile.targetBand.toFixed(1)} hint="Change it in Settings" />
          </div>

          <FormatCard module={module} />

          {summary.attempts.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
              <HistoryCard summary={summary} target={profile.targetBand} />
              {bandNote}
            </div>
          ) : null}

          <section aria-labelledby="mock-tests-title" className="flex flex-col gap-3">
            <h2 id="mock-tests-title" className="font-display text-xl font-extrabold tracking-tight text-ink">
              {MODULE_LABEL[module]} tests <span className="text-muted tabular">· {tests.length}</span>
            </h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {tests.map((t) => (
                <TestCard key={t.id} test={t} history={history[t.id]} resume={resume[t.id]} suggested={next?.id === t.id} />
              ))}
            </ul>
          </section>

          {summary.attempts.length === 0 ? bandNote : null}
        </div>
      )}
    </Page>
  );
}
