/**
 * /writing/task1/:id, /writing/letter/:id, /writing/task2/:id: one shared screen for the three task kinds.
 * Finds the entry in the manifest, loads the item, and hands it to the workspace (prompt + four steps).
 */
import { useState } from 'react';
import { useParams } from 'react-router';
import { PenLine } from 'lucide-react';
import { useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import type { WritingTaskKind } from '@/engine/writing';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, Skeleton } from '@/ui';
import { hubRoute, TASK_META } from './labels';
import { listFor, loadTask } from './taskModel';
import { TaskWorkspace } from './task/TaskWorkspace';

const BACK_LABEL: Record<WritingTaskKind, string> = { task1: 'All Task 1 visuals', letter: 'All letters', task2: 'All Task 2 questions' };

function TaskSkeleton({ kind, title }: { kind: WritingTaskKind; title?: string }) {
  return (
    <Page skill="writing" width="wide" title={title ?? 'Loading task'}>
      <PageHeader back={hubRoute(TASK_META[kind].tab)} backLabel={BACK_LABEL[kind]} eyebrow={TASK_META[kind].long} eyebrowIcon={PenLine} title={title ?? <Skeleton variant="text" lines={1} width="55%" height={36} />} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-7" aria-busy="true">
        <Card padding="lg" className="space-y-4">
          <Skeleton variant="text" lines={1} width="35%" height={18} />
          <Skeleton variant="text" lines={4} />
          <Skeleton height={kind === 'task1' ? 260 : 80} />
        </Card>
        <div className="space-y-4">
          <Skeleton height={48} className="rounded-full" />
          <Skeleton height={360} />
        </div>
      </div>
    </Page>
  );
}

function TaskScreen({ kind }: { kind: WritingTaskKind }) {
  const { id = '' } = useParams();
  const entry = listFor(kind).find((e) => e.id === id);
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useContent(() => loadTask(kind, id), [kind, id, retry]);
  const back = hubRoute(TASK_META[kind].tab);

  if (!entry) {
    return (
      <Page skill="writing" title="Task not found">
        <PageHeader back={back} backLabel={BACK_LABEL[kind]} eyebrow="Writing" eyebrowIcon={PenLine} title="Task not found" />
        <EmptyState
          art={<EmptyArt kind="no-results" size={180} />}
          title="We could not find that task"
          body="It may have moved, or the link is not quite right. Every task is on the Writing page."
          action={<Button variant="skill" to={back} icon={PenLine}>Choose a task</Button>}
        />
      </Page>
    );
  }
  if (loading) return <TaskSkeleton kind={kind} title={entry.title} />;
  if (error || !data || data.kind !== kind) {
    return (
      <Page skill="writing" title={entry.title}>
        <PageHeader back={back} backLabel={BACK_LABEL[kind]} eyebrow={TASK_META[kind].long} eyebrowIcon={PenLine} title={entry.title} />
        <ErrorState message="This task did not load. Your drafts are safe, so please try again." error={error} onRetry={() => setRetry((n) => n + 1)} back={back} backLabel={BACK_LABEL[kind]} />
      </Page>
    );
  }
  // A fresh workspace per task, so drafts, timers and submissions never carry across.
  return <TaskWorkspace key={`${kind}/${id}`} task={data} backTo={back} backLabel={BACK_LABEL[kind]} />;
}

export function Task1Screen() {
  return <TaskScreen kind="task1" />;
}

export function LetterScreen() {
  return <TaskScreen kind="letter" />;
}

export function Task2Screen() {
  return <TaskScreen kind="task2" />;
}
