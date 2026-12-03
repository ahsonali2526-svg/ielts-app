import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useContent } from '@/content';
import { Mascot } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, Card, ErrorState, Page, PageHeader, Skeleton } from '@/ui';
import { loadMockContent } from '../content';
import type { Scope } from '../logic/constants';
import { progressKey, resumeSummary, savedScope, type SavedMock } from '../logic/persist';
import { findTest, parseScope, scopeLabel, sectionsFor, testTitle } from '../logic/plan';
import { MockSession } from './MockSession';

/**
 * `/mock/:id?scope=reading`. Finds the test, works out whether a saved sitting should resume, loads only the sections
 * being sat, then hands over to the session.
 */
export function MockRunner() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const test = findTest(id);
  const asked = parseScope(params.get('scope'));
  const savedEntry = useProgress((s) => (test ? s.inProgress[progressKey(test.id)] : undefined));
  // Read once: the session saves as it goes, and that must not restart it.
  const [saved, setSaved] = useState<SavedMock | undefined>(() => savedEntry);
  const savedFor = test ? savedScope(saved, test.id) : null;
  const [choice, setChoice] = useState<'resume' | 'fresh' | null>(() => (savedFor === null ? 'fresh' : savedFor === asked ? 'resume' : null));
  const scope: Scope = choice === 'resume' && savedFor ? savedFor : asked;

  if (!test) {
    return (
      <Page skill="mock" title="Mock test not found">
        <PageHeader back="/mock" backLabel="Mock tests" title="Mock test not found" />
        <ErrorState title="We could not find this test" message="It may have been renamed. Pick another one from the list." back="/mock" backLabel="All mock tests" />
      </Page>
    );
  }

  if (choice === null && savedFor) {
    const summary = resumeSummary(saved, test.id, sectionsFor(savedFor));
    return (
      <Page skill="mock" width="narrow" title={testTitle(test)}>
        <PageHeader back="/mock" backLabel="Mock tests" eyebrow={testTitle(test)} title="You have a sitting in progress" />
        <Card padding="lg" className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Mascot mood="think" size={110} className="shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-[1.0625rem] leading-relaxed text-ink">
              Your saved sitting is <strong>{scopeLabel(savedFor).toLowerCase()}</strong>
              {summary?.marking ? ', ready for marking' : summary?.section ? `, in ${summary.section}` : ''}. You asked for {scopeLabel(asked).toLowerCase()}.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button icon={RotateCcw} onClick={() => setChoice('resume')}>
                Continue the saved one
              </Button>
              <Button
                variant="outline"
                icon={Trash2}
                onClick={() => {
                  useProgress.getState().clearInProgress(progressKey(test.id));
                  setSaved(undefined);
                  setChoice('fresh');
                }}
              >
                Start {scopeLabel(asked).toLowerCase()} instead
              </Button>
            </div>
          </div>
        </Card>
      </Page>
    );
  }

  return <LoadedRunner key={`${test.id}-${scope}`} testId={test.id} scope={scope} saved={choice === 'resume' ? saved : undefined} onBack={() => navigate('/mock')} />;
}

function LoadedRunner({ testId, scope, saved, onBack }: { testId: string; scope: Scope; saved: SavedMock | undefined; onBack: () => void }) {
  const test = findTest(testId);
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useContent(() => (test ? loadMockContent(test, sectionsFor(scope)) : Promise.reject(new Error('Unknown test'))), [testId, scope, retry]);

  if (loading) {
    return (
      <Page skill="mock" title="Loading the test">
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading the test">
          <Skeleton height={64} />
          <Skeleton variant="card" height={260} />
          <Skeleton variant="text" lines={4} />
        </div>
      </Page>
    );
  }
  if (error || !data) {
    return (
      <Page skill="mock" title="This test could not open">
        <PageHeader back="/mock" backLabel="Mock tests" title="This test could not open" />
        <ErrorState error={error} message={error?.message} onRetry={() => setRetry((n) => n + 1)} action={<Button variant="ghost" onClick={onBack}>All mock tests</Button>} />
      </Page>
    );
  }
  return <MockSession content={data} scope={scope} saved={saved} />;
}
