/**
 * /listening/:id: loads one listening set (lazily, from the manifest) and hands it to the session. Shows a skeleton
 * while loading and a friendly error with a way back for an unknown id or a failed load.
 */
import { useParams, useSearchParams } from 'react-router';
import { loadListening, manifest, useContent } from '@/content';
import { ErrorState, Page, PageHeader, Skeleton } from '@/ui';
import { fitRun, parseMode, parseRun } from '../logic/run';
import { SetSessionView } from './SetSessionView';

export function ListeningSetScreen() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const known = manifest.listening.some((e) => e.id === id);
  const { data, loading, error } = useContent(() => loadListening(id), [id]);

  if (!known || (!loading && (error || !data))) {
    return (
      <Page skill="listening" title="Recording not found">
        <PageHeader back="/listening" backLabel="All recordings" title="Recording not found" />
        <ErrorState
          title={known ? 'This recording would not load' : 'We could not find that recording'}
          message={known ? 'Something went wrong while opening it. Please try again.' : 'It may have moved, or the link is incomplete. Pick another from the list.'}
          error={known ? error : undefined}
          onRetry={known ? reload : undefined}
          back="/listening"
          backLabel="All recordings"
        />
      </Page>
    );
  }

  if (loading || !data) {
    const entry = manifest.listening.find((e) => e.id === id);
    return (
      <Page skill="listening" title={entry?.title ?? 'Listening'}>
        <PageHeader back="/listening" backLabel="All recordings" eyebrow={entry ? `Test ${entry.test} · Part ${entry.part}` : 'Listening'} title={entry?.title ?? 'Loading…'} />
        <div aria-busy="true" aria-label="Loading the recording" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-4">
            <Skeleton variant="card" height={180} />
            <Skeleton variant="text" lines={4} />
          </div>
          <Skeleton variant="card" height={320} />
        </div>
      </Page>
    );
  }

  // Keyed by id so another set (Next set) starts with a clean session.
  return <SetSessionView key={data.id} set={data} presetMode={parseMode(params.get('mode'))} run={fitRun(parseRun(params.get('run')), data.part)} />;
}

function reload() {
  try {
    window.location.reload();
  } catch {
    /* blocked inside some sandboxed frames */
  }
}
