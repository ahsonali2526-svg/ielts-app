import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { ListChecks, RotateCcw } from 'lucide-react';
import { useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { findAttempt, useProgress } from '@/store';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, Skeleton, SkillScope, Tabs } from '@/ui';
import { loadMockContent, part1Questions } from '../content';
import { SECTION_LABEL, type SectionId } from '../logic/constants';
import { findTest, sectionsFor, testTitle } from '../logic/plan';
import { readDetail, type MockDetail } from '../logic/score';
import { runnerPath } from '../paths';
import { ListeningReview, ReadingReview } from './QuestionsReview';
import { ResultCharts } from './ResultCharts';
import { ResultHero } from './ResultHero';
import { SectionScores } from './SectionScores';
import { SpeakingReview, WritingReview } from './WritingSpeakingReview';

const dateFmt = (() => {
  try {
    return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return null;
  }
})();

/** `/mock/result/:attemptId`: a saved mock attempt drawn again from its `detail`, with the full answer review. */
export function MockResultScreen() {
  const { attemptId = '' } = useParams();
  const attempts = useProgress((s) => s.attempts);
  const attempt = useMemo(() => findAttempt(attempts, attemptId), [attempts, attemptId]);
  const detail = useMemo(() => (attempt?.kind === 'mock' ? readDetail(attempt.detail) : null), [attempt]);

  if (!attempt || !detail) {
    return (
      <Page skill="mock" title="Result not found">
        <PageHeader back="/mock" backLabel="Mock tests" title="Result not found" />
        <EmptyState art={<EmptyArt kind="no-results" size={180} />} title="We could not find this result" body="It may come from a backup that was not imported, or it was cleared." action={<Button to="/mock">All mock tests</Button>} />
      </Page>
    );
  }
  return <ResultView attemptTitle={attempt.title} at={attempt.at} detail={detail} />;
}

function ResultView({ attemptTitle, at, detail }: { attemptTitle: string; at: number; detail: MockDetail }) {
  const test = findTest(detail.testId);
  const title = test ? testTitle(test, detail.scope) : attemptTitle;
  const when = dateFmt ? dateFmt.format(new Date(at)) : new Date(at).toDateString();
  const general = detail.module === 'general';
  const sections = sectionsFor(detail.scope);
  const [retry, setRetry] = useState(0);
  const content = useContent(() => (test ? loadMockContent(test, sections) : Promise.reject(new Error('This test is no longer in the content bank.'))), [detail.testId, detail.scope, retry]);
  // Speaking is reviewable even when skipped: the model talk and sample answers are still worth reading.
  const reviewable = sections;
  const [tab, setTab] = useState<SectionId>(reviewable[0] ?? 'listening');

  return (
    <Page skill="mock" title={`Result · ${title}`}>
      <PageHeader
        back="/mock"
        backLabel="Mock tests"
        eyebrow="Mock result"
        title={title}
        actions={
          <>
            <Button variant="outline" icon={ListChecks} to="/progress">My mistakes</Button>
            {test ? <Button variant="soft" icon={RotateCcw} to={runnerPath(test.id, detail.scope)}>Take it again</Button> : null}
          </>
        }
      />
      <div className="flex flex-col gap-6">
        <ResultHero detail={detail} title={title} when={when} />
        <SectionScores sections={detail.sections} general={general} />
        <ResultCharts detail={detail} />

        <section aria-labelledby="review-title" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="review-title" className="font-display text-2xl font-extrabold tracking-tight text-ink">Review every answer</h2>
              <p className="mt-1 text-[0.9375rem] text-muted">Press Show in text to see where each answer comes from. Wrong answers are already in your mistakes log.</p>
            </div>
            {reviewable.length > 1 ? <Tabs label="Review section" value={tab} onChange={setTab} tabs={reviewable.map((s) => ({ value: s, label: SECTION_LABEL[s] }))} /> : null}
          </div>
          {content.loading ? (
            <Skeleton variant="card" height={360} />
          ) : content.error || !content.data ? (
            <ErrorState compact title="The review could not load" error={content.error} message={content.error?.message} onRetry={() => setRetry((n) => n + 1)} />
          ) : tab === 'listening' ? (
            <SkillScope skill="listening"><ListeningReview sets={content.data.listening} answers={detail.answers.listening} /></SkillScope>
          ) : tab === 'reading' ? (
            <SkillScope skill="reading"><ReadingReview sets={content.data.reading} answers={detail.answers.reading} general={general} /></SkillScope>
          ) : tab === 'writing' ? (
            <WritingReview task1={content.data.task1} task2={content.data.task2} texts={detail.writing} />
          ) : (
            <SpeakingReview card={content.data.cueCard} part1={part1Questions(content.data)} talk={detail.talk} />
          )}
        </section>

        <Card tone="soft" padding="lg" className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-[0.9375rem] text-muted">
            Bands here are estimates. Listening and Reading use the official tables for {general ? 'General Training' : 'Academic'}; Writing and Speaking are your own marking.
          </p>
          <Button to="/mock">All mock tests</Button>
        </Card>
      </div>
    </Page>
  );
}
