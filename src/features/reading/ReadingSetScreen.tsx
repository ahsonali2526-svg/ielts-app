import { useState } from 'react';
import { useParams } from 'react-router';
import { BookOpen } from 'lucide-react';
import { loadReading, manifest, useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, Skeleton } from '@/ui';
import { eyebrowFor, progressKey } from './logic';
import { clearSession, type ReadMode } from './session';
import { ExamSession } from './set/ExamSession';
import { ReadyScreen } from './set/ReadyScreen';

interface Run {
  mode: ReadMode;
  resume: boolean;
  /** Changes on every start so "Try again" mounts a fresh session. */
  nonce: number;
}

function SetSkeleton({ eyebrow }: { eyebrow?: string }) {
  return (
    <Page skill="reading" title="Loading passage">
      <PageHeader back="/reading" backLabel="All passages" eyebrow={eyebrow ?? 'Reading'} title={<Skeleton variant="text" lines={1} width="60%" height={36} />} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-busy="true">
        <Card padding="lg" className="space-y-5">
          <Skeleton variant="text" lines={1} width="45%" height={28} />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={64} />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton height={96} />
            <Skeleton height={96} />
          </div>
          <Skeleton height={56} />
        </Card>
        <Skeleton variant="card" />
      </div>
    </Page>
  );
}

/** `/reading/:id`: ready card, then the exam split, then the review. Unknown ids get a friendly way back. */
export function ReadingSetScreen() {
  const { id = '' } = useParams();
  const entry = manifest.reading.find((e) => e.id === id);
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useContent(() => loadReading(id), [id, retry]);
  const [run, setRun] = useState<Run | null>(null);

  if (!entry) {
    return (
      <Page skill="reading" title="Passage not found">
        <PageHeader back="/reading" backLabel="All passages" title="Passage not found" />
        <EmptyState
          art={<EmptyArt kind="no-results" size={180} />}
          title="We could not find that passage"
          body="It may have moved, or the link is not quite right. Every passage is on the Reading page."
          action={<Button to="/reading" icon={BookOpen}>All passages</Button>}
        />
      </Page>
    );
  }
  if (loading) return <SetSkeleton eyebrow={eyebrowFor(entry)} />;
  if (error || !data) {
    return (
      <Page skill="reading" title={entry.title}>
        <PageHeader back="/reading" backLabel="All passages" eyebrow={eyebrowFor(entry)} title={entry.title} />
        <ErrorState message="This passage did not load. Your progress is safe, so please try again." error={error} onRetry={() => setRetry((n) => n + 1)} back="/reading" backLabel="All passages" />
      </Page>
    );
  }

  const start = (mode: ReadMode, resume: boolean) => {
    if (!resume) {
      useProgress.getState().clearInProgress(progressKey(data.id));
      clearSession(data.id);
    }
    setRun({ mode, resume, nonce: Date.now() });
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* scrolling is a nicety */
    }
  };

  if (!run) return <ReadyScreen set={data} entry={entry} onStart={start} />;
  return <ExamSession key={run.nonce} set={data} entry={entry} mode={run.mode} resume={run.resume} onRetry={() => start(run.mode, false)} />;
}
