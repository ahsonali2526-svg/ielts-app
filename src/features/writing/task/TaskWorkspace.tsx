/**
 * The shared task layout: the prompt always in view (beside the work on desktop, above it on phones) and four
 * steps as tabs: Plan, Write, Review, Model answer. The step lives in `?step=` so links and the back button keep it.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Award, ClipboardCheck, Lightbulb, PenLine, type LucideIcon } from 'lucide-react';
import { wordCount } from '@/content/text';
import { PromptCard } from '@/engine/writing';
import { haptic, play } from '@/lib/sound';
import { useProgress } from '@/store';
import { Badge, BandBadge, Page, PageHeader, TabPanel, Tabs, useIsMobile } from '@/ui';
import { useStatusOf } from '../browsers';
import { nextAfter } from '../hub';
import { TASK_META } from '../labels';
import { lastAnswer, newClock, readActive, touchClock } from '../session';
import { IDLE_MS, initialStep, type TaskStep } from '../steps';
import { eyebrowFor, listFor, type LoadedTask } from '../taskModel';
import { useSubmission } from '../useSubmission';
import { ModelStep } from './ModelStep';
import { PlanStep } from './PlanStep';
import { PromptPeek } from './PromptPeek';
import { ReviewStep } from './ReviewStep';
import { WriteStep } from './WriteStep';

/** Icons only from `sm` up, so the four steps fit a 390px phone without scrolling. */
function StepLabel({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon aria-hidden="true" className="size-4 max-sm:hidden" />
      {text}
    </span>
  );
}

const STEP_TABS = [
  { value: 'plan' as const, label: <StepLabel icon={Lightbulb} text="Plan" /> },
  { value: 'write' as const, label: <StepLabel icon={PenLine} text="Write" /> },
  { value: 'review' as const, label: <StepLabel icon={ClipboardCheck} text="Review" /> },
  { value: 'model' as const, label: <StepLabel icon={Award} text="Model" /> },
];

/** Active writing time: idle gaps over 90 seconds are left out, and nothing re-renders per tick. */
function useActiveClock() {
  const clock = useRef(newClock());
  const last = useRef<number | null>(null);
  const touch = useCallback(() => {
    const now = Date.now();
    clock.current = touchClock(clock.current, last.current, now, IDLE_MS);
    last.current = now;
  }, []);
  const read = useCallback(() => readActive(clock.current, last.current, Date.now(), IDLE_MS), []);
  return { touch, read };
}

export interface TaskWorkspaceProps {
  task: LoadedTask;
  backTo: string;
  backLabel: string;
}

export function TaskWorkspace({ task, backTo, backLabel }: TaskWorkspaceProps) {
  const { kind, item } = task;
  const meta = TASK_META[kind];
  const [params, setParams] = useSearchParams();
  const hasDraft = useProgress((s) => Boolean(s.drafts[`writing/${item.id}`]?.text.trim()));
  const [firstStep] = useState(() => initialStep(params.get('step'), hasDraft));
  const paramStep = params.get('step');
  const step: TaskStep = paramStep === 'plan' || paramStep === 'write' || paramStep === 'review' || paramStep === 'model' ? paramStep : firstStep;
  const top = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState(false);

  const go = useCallback(
    (next: TaskStep) => {
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.set('step', next);
        return p;
      }, { replace: true });
      // On phones the steps sit under the prompt: bring the new step into view.
      try {
        const el = top.current;
        if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } catch {
        /* scrolling is cosmetic */
      }
    },
    [setParams],
  );

  const [text, setText] = useState('');
  const clock = useActiveClock();
  const onChange = useCallback((value: string) => {
    setText(value);
    clock.touch();
  }, [clock]);
  const words = useMemo(() => wordCount(text), [text]);

  const { submission, finish, record } = useSubmission({ kind, id: item.id, title: item.title });
  const attempts = useProgress((s) => s.attempts);
  const last = useMemo(() => lastAnswer(attempts, item.id), [attempts, item.id]);
  const status = useStatusOf()(item.id);
  const next = useMemo(() => nextAfter(listFor(kind), item.id), [kind, item.id]);

  const onFinish = () => {
    if (!text.trim()) return;
    finish(text, words, clock.read());
    play('complete');
    haptic('success');
    go('review');
  };

  const textPrompt = kind !== 'task1';
  // Review and the model answer need the full width; the question folds into a one-line bar above them.
  const mobile = useIsMobile();
  // On phones the question also folds while writing, so the editor sits near the top of the screen.
  const wide = step === 'review' || step === 'model' || (mobile && step === 'write');
  return (
    <Page skill="writing" width="wide" title={item.title}>
      <PageHeader
        back={backTo}
        backLabel={backLabel}
        eyebrow={eyebrowFor(task)}
        eyebrowIcon={PenLine}
        title={item.title}
        subtitle={`${meta.minutes} minutes · at least ${meta.minWords} words`}
        actions={
          status.state === 'done' ? (
            <span className="flex items-center gap-2">
              <Badge tone="good">Done</Badge>
              {status.band !== undefined ? <BandBadge band={status.band} showLabel /> : null}
            </span>
          ) : status.state === 'draft' ? <Badge tone="warn" icon={PenLine}>Draft saved</Badge> : null
        }
      />

      <div className={wide ? 'grid gap-5' : 'grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-7'}>
        <aside aria-label="The task" className={wide ? 'min-w-0' : textPrompt ? 'min-w-0 lg:sticky lg:top-6' : 'min-w-0'}>
          {wide ? <PromptPeek task={task} open={peek} onToggle={() => setPeek((v) => !v)} /> : null}
          {!wide || peek ? (
            <div className={wide ? 'mt-3' : undefined}>
              {kind === 'task1' ? (
                <PromptCard task="task1" item={task.item} showTitle={false} />
              ) : kind === 'letter' ? (
                <PromptCard task="letter" item={task.item} showTitle={false} />
              ) : (
                <PromptCard task="task2" item={task.item} showTitle={false} />
              )}
            </div>
          ) : null}
        </aside>

        <div ref={top} className="min-w-0 scroll-mt-4">
          <Tabs id="writing-step" label="Steps" full value={step} onChange={go} tabs={STEP_TABS} className="mb-5" />
          <TabPanel tabsId="writing-step" value="plan" active={step === 'plan'}>
            <PlanStep task={task} hasText={Boolean(text.trim())} onStart={() => go('write')} />
          </TabPanel>
          {/* Kept mounted so the countdown keeps running and the draft is restored on arrival. */}
          <TabPanel tabsId="writing-step" value="write" active={step === 'write'} keepMounted>
            <WriteStep
              key={item.id}
              id={item.id}
              text={text}
              onChange={onChange}
              minWords={meta.minWords}
              minutes={meta.minutes}
              words={words}
              last={last}
              onFinish={onFinish}
              onPlan={() => go('plan')}
            />
          </TabPanel>
          <TabPanel tabsId="writing-step" value="review" active={step === 'review'}>
            <ReviewStep task={task} submission={submission} onRecord={record} onWrite={() => go('write')} onModel={() => go('model')} />
          </TabPanel>
          <TabPanel tabsId="writing-step" value="model" active={step === 'model'}>
            <ModelStep task={task} next={next} backTo={backTo} backLabel={backLabel} />
          </TabPanel>
        </div>
      </div>
    </Page>
  );
}
