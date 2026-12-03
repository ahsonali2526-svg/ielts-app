/**
 * Loading, missing and failed states shared by the speaking detail screens, plus the examiner voice switch.
 */
import { Volume2, VolumeX } from 'lucide-react';
import { EmptyArt } from '@/graphics/art';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Tooltip } from '@/ui';
import type { Examiner } from '../hooks/useExaminer';

export function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-3 h-8 w-24 rounded-full" />
      <Skeleton className="mb-2 h-10 w-3/4 max-w-lg rounded-2xl" />
      <Skeleton variant="text" lines={2} className="mb-8 max-w-xl" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton variant="card" className="h-80" />
        <Skeleton variant="card" className="h-64 max-lg:hidden" />
      </div>
    </div>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <>
      <PageHeader back="/speaking" backLabel="Speaking" title={`We could not find that ${what}`} />
      <EmptyState
        art={<EmptyArt kind="no-results" size={150} />}
        title="This one has floated away"
        body="It may have been renamed or moved. There are plenty more to practise."
        action={<Button to="/speaking">Back to Speaking</Button>}
      />
    </>
  );
}

export function LoadFailed({ title, error, onRetry }: { title: string; error: unknown; onRetry: () => void }) {
  return (
    <>
      <PageHeader back="/speaking" backLabel="Speaking" title={title} />
      <ErrorState error={error} message="This practice could not be loaded." onRetry={onRetry} back="/speaking" backLabel="Back to Speaking" />
    </>
  );
}

/** Turns the examiner's voice on or off (questions are always shown as text too). */
export function VoiceSwitch({ examiner }: { examiner: Examiner }) {
  if (!examiner.supported) {
    return (
      <Tooltip content="This browser cannot read aloud, so questions are shown as text.">
        <span className="inline-flex h-10 items-center gap-2 rounded-full bg-surface-3 px-3.5 text-sm font-semibold text-muted">
          <VolumeX aria-hidden="true" className="size-4" /> Text only
        </span>
      </Tooltip>
    );
  }
  const on = examiner.voiceOn;
  return (
    <Button size="sm" variant={on ? 'soft' : 'outline'} icon={on ? Volume2 : VolumeX} aria-pressed={on} onClick={() => examiner.setVoiceOn(!on)}>
      {on ? 'Examiner voice on' : 'Examiner voice off'}
    </Button>
  );
}

/** A quiet card that says the content bank has nothing of this kind yet. */
export function NothingYet({ title, body }: { title: string; body: string }) {
  return (
    <Card tone="soft" className="text-center">
      <EmptyState compact outlined={false} art={<EmptyArt kind="no-content" size={110} />} title={title} body={body} />
    </Card>
  );
}
