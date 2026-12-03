/**
 * Model answer: the band 8-9 answer with tappable highlights (and vocabulary for Task 2), a band 6 answer to the same
 * question where the task has one, the task's tips or pitfalls, and what to do next. Opening this step marks the task as studied (`writing/<id>`).
 */
import { useEffect } from 'react';
import { ArrowRight, CircleCheck, List, TriangleAlert } from 'lucide-react';
import { ModelAnswer } from '@/engine/writing';
import { useProgress } from '@/store';
import { Button, Card } from '@/ui';
import { taskRoute } from '../labels';
import { AnnotatedAnswer } from '../samples/AnnotatedAnswer';
import { ExaminerComments } from '../samples/SampleParts';
import { tipsFor, type LoadedTask } from '../taskModel';

export interface ModelStepProps {
  task: LoadedTask;
  next: { id: string; title: string } | null;
  backTo: string;
  backLabel: string;
}

export function ModelStep({ task, next, backTo, backLabel }: ModelStepProps) {
  const { item, kind } = task;
  const tips = tipsFor(task);

  useEffect(() => {
    try {
      useProgress.getState().markDone(`writing/${item.id}`);
    } catch {
      /* storage can be blocked; the screen keeps working */
    }
  }, [item.id]);

  return (
    <div className="space-y-5">
      <ModelAnswer
        text={item.modelAnswer}
        highlights={item.highlights}
        vocabulary={kind === 'task2' ? task.item.vocabulary : undefined}
        band={item.modelBand}
      />

      {kind === 'task2' && task.item.band6 ? (
        <section aria-label="A band 6 answer to compare" className="space-y-4">
          <AnnotatedAnswer text={task.item.band6.text} band={task.item.band6.band} annotations={task.item.band6.annotations} level={`Band ${task.item.band6.band}`} />
          <ExaminerComments comments={task.item.band6.comments} task="task2" band={task.item.band6.band} />
        </section>
      ) : null}

      {tips.items.length ? (
        <Card tone={kind === 'task2' ? 'soft' : 'skill'} padding="none" className="p-5 sm:p-6">
          <h3 className="mb-3 flex items-center gap-2 font-display text-[0.9375rem] font-extrabold text-ink">
            {kind === 'task2' ? <TriangleAlert aria-hidden="true" className="size-4.5 text-warn-ink" /> : <CircleCheck aria-hidden="true" className="size-4.5 text-skill-ink" />}
            {tips.title}
          </h3>
          <ul className="space-y-2">
            {tips.items.map((t) => (
              <li key={t} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                <span aria-hidden="true" className={kind === 'task2' ? 'mt-2 size-1.5 shrink-0 rounded-full bg-warn' : 'mt-2 size-1.5 shrink-0 rounded-full bg-skill'} />
                {t}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card padding="none" className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-display text-[0.9375rem] font-extrabold text-good-ink">
            <CircleCheck aria-hidden="true" className="size-5" /> Marked as studied
          </p>
          <p className="mt-1 text-sm text-muted">{next ? <>Up next: <span className="font-semibold text-ink">{next.title}</span></> : 'Pick another task from the list.'}</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="ghost" icon={List} to={backTo}>{backLabel}</Button>
          {next ? <Button variant="primary" iconRight={ArrowRight} to={taskRoute(kind, next.id)}>Next task</Button> : null}
        </div>
      </Card>
    </div>
  );
}
