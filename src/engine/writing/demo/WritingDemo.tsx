/**
 * Dev gallery for the writing engine (route /dev/writing), built on real tasks and band samples from the content
 * bank. Add ?s=practice | checks | model | samples | compare | assess to show one section, and ?task=task1 | letter |
 * task2 to pick the task type.
 */
import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { FileText, GraduationCap, Mail, PenLine, WandSparkles } from 'lucide-react';
import {
  loadAllBandSamples, loadLetter, loadTask1, loadTask2, manifest, useContent,
  type BandSample, type WritingLetter, type WritingTask1, type WritingTask2,
} from '@/content';
import { Mascot } from '@/graphics/art';
import { Button, EmptyState, ErrorState, Page, PageHeader, Segmented, Select, Skeleton, Tabs, Toaster } from '@/ui';
import { MIN_WORDS, TASK_MINUTES, analyzeWriting } from '../analyze';
import { CompareWithModel } from '../CompareWithModel';
import { ModelAnswer } from '../ModelAnswer';
import { PromptCard } from '../PromptCard';
import { WritingEditor } from '../WritingEditor';
import { WritingFeedback } from '../WritingFeedback';
import type { WritingTaskKind } from '../types';
import { AssessDemo, BandSampleViewer, Section, ThemeToggle, useDemoTheme } from './parts';

type Loaded =
  | { task: 'task1'; item: WritingTask1 }
  | { task: 'letter'; item: WritingLetter }
  | { task: 'task2'; item: WritingTask2 };

const LISTS: Record<WritingTaskKind, readonly { id: string; title: string }[]> = { task1: manifest.task1, letter: manifest.letters, task2: manifest.task2 };

async function loadItem(task: WritingTaskKind, id: string): Promise<Loaded> {
  if (task === 'task1') return { task, item: await loadTask1(id) };
  if (task === 'letter') return { task, item: await loadLetter(id) };
  return { task, item: await loadTask2(id) };
}

function isTask(v: string | null): v is WritingTaskKind {
  return v === 'task1' || v === 'letter' || v === 'task2';
}

export function WritingDemo() {
  const [params] = useSearchParams();
  const only = params.get('s');
  const show = (id: string) => !only || only === id;
  const [theme, setTheme] = useDemoTheme();

  const initialTask = params.get('task');
  const [task, setTask] = useState<WritingTaskKind>(isTask(initialTask) ? initialTask : 'task2');
  const list = LISTS[task];
  const [ids, setIds] = useState<Record<WritingTaskKind, string>>({ task1: manifest.task1[0]?.id ?? '', letter: manifest.letters[0]?.id ?? '', task2: manifest.task2[0]?.id ?? '' });
  const id = ids[task];
  const [exam, setExam] = useState(false);
  const [text, setText] = useState('');

  const loaded = useContent(() => (id ? loadItem(task, id) : Promise.reject(new Error('No tasks in the content bank yet'))), [task, id]);
  const samples = useContent(() => loadAllBandSamples(), []);
  const data = loaded.data && loaded.data.task === task && loaded.data.item.id === id ? loaded.data : undefined;

  const sampleTask = task === 'letter' ? 'letter' : 'task2';
  const bandSample: BandSample | undefined = useMemo(() => samples.data?.flatMap((p) => p.items).find((s) => s.task === sampleTask), [samples.data, sampleTask]);
  const allSamples = useMemo(() => samples.data?.flatMap((p) => p.items) ?? [], [samples.data]);

  const deferred = useDeferredValue(text);
  const analysis = useMemo(() => {
    const prompt = !data ? undefined : data.task === 'letter' ? `${data.item.situation}\n${data.item.task}\n${data.item.bullets.join('\n')}` : data.item.prompt;
    return analyzeWriting(deferred, task, {
      prompt,
      tone: data?.task === 'letter' ? data.item.tone : undefined,
      essayType: data?.task === 'task2' ? data.item.essayType : undefined,
    });
  }, [deferred, task, data]);

  const storageKey = id ? `writing/${id}` : undefined;

  return (
    <Page skill="writing" title="Writing engine">
      <Toaster />
      <PageHeader
        eyebrow="Dev gallery"
        eyebrowIcon={PenLine}
        title="Writing engine"
        subtitle={`Editor, offline checks, self-marking and model answers, running on ${manifest.task1.length + manifest.letters.length + manifest.task2.length} real tasks from the content bank.`}
        actions={<ThemeToggle theme={theme} onChange={setTheme} />}
        art={<Mascot mood="write" size={150} className="h-auto w-full" animated />}
      />

      <div className="space-y-12">
        {show('practice') ? (
          <Section
            id="practice"
            title="Practise a task"
            note="PromptCard on the left, WritingEditor on the right. Your draft autosaves; the timer starts when you begin typing."
            aside={<Segmented label="Mode" value={exam ? 'exam' : 'practice'} onChange={(v) => setExam(v === 'exam')} options={[{ value: 'practice', label: 'Practice' }, { value: 'exam', label: 'Exam conditions' }]} />}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Tabs
                label="Task type"
                value={task}
                onChange={(t) => { setTask(t); setText(''); }}
                tabs={[{ value: 'task1', label: 'Task 1', icon: FileText }, { value: 'letter', label: 'Letter', icon: Mail }, { value: 'task2', label: 'Task 2', icon: GraduationCap }]}
              />
              {list.length ? (
                <Select
                  className="min-w-0 sm:flex-1"
                  aria-label="Choose a task"
                  value={id}
                  onValueChange={(v) => { setIds((m) => ({ ...m, [task]: v })); setText(''); }}
                  options={list.map((e) => ({ value: e.id, label: e.title }))}
                />
              ) : null}
            </div>
            {!list.length ? (
              <EmptyState title="No tasks yet" body="Tasks of this type arrive with the next content drop." />
            ) : loaded.error ? (
              <ErrorState error={loaded.error} compact />
            ) : !data ? (
              <div className="grid gap-4 lg:grid-cols-2"><Skeleton variant="card" height={420} /><Skeleton variant="card" height={420} /></div>
            ) : (
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                {/* Text prompts stay in view on desktop while a long answer scrolls past (a Task 1 chart can be taller than the screen). */}
                <div className={data.task === 'task1' ? 'min-w-0' : 'min-w-0 lg:sticky lg:top-6'}>
                  {data.task === 'task1' ? <PromptCard task="task1" item={data.item} examMode={exam} /> : data.task === 'letter' ? <PromptCard task="letter" item={data.item} examMode={exam} /> : <PromptCard task="task2" item={data.item} examMode={exam} />}
                </div>
                <div className="min-w-0 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-muted">Try a sample:</span>
                    {bandSample && task !== 'task1'
                      ? bandSample.samples.map((s) => (
                          <Button key={s.band} size="sm" variant="outline" onClick={() => setText(s.text)} aria-label={`Band ${s.band} sample`}>Band {s.band}</Button>
                        ))
                      : null}
                    <Button size="sm" variant="outline" icon={WandSparkles} onClick={() => setText(data.item.modelAnswer)}>Model</Button>
                  </div>
                  <WritingEditor key={`${task}-${id}`} value={text} onChange={setText} minWords={MIN_WORDS[task]} targetMinutes={TASK_MINUTES[task]} storageKey={storageKey} examMode={exam} />
                </div>
              </div>
            )}
          </Section>
        ) : null}

        {show('checks') ? (
          <Section id="checks" title="Offline checks" note="analyzeWriting + WritingFeedback on whatever is in the editor. Signals, never a band.">
            <WritingFeedback analysis={analysis} task={task} />
          </Section>
        ) : null}

        {show('model') && data ? (
          <Section id="model" title="Model answer" note="Tap a highlighted phrase to see why it works.">
            <ModelAnswer text={data.item.modelAnswer} highlights={data.item.highlights} vocabulary={data.task === 'task2' ? data.item.vocabulary : undefined} band={data.item.modelBand} />
          </Section>
        ) : null}

        {show('samples') ? (
          <Section id="samples" title="Band samples" note={`The same question answered at three levels, with strengths and weaknesses marked (${allSamples.length} sets in the bank).`}>
            {samples.loading ? <Skeleton variant="card" height={360} /> : allSamples.length ? <BandSampleViewer sample={allSamples.find((s) => s.task === sampleTask) ?? (allSamples[0] as BandSample)} /> : <EmptyState title="No band samples yet" />}
          </Section>
        ) : null}

        {show('compare') && data ? (
          <Section id="compare" title="Compare with the model" note="Structure drawn to the same scale on both sides.">
            <CompareWithModel yours={text} model={data.item.modelAnswer} task={task} modelBand={data.item.modelBand} />
          </Section>
        ) : null}

        {show('assess') ? (
          <Section id="assess" title="Self-assessment" note="Descriptors come from facts.json; answering No to a check suggests a lower band.">
            <AssessDemo writingKind={task === 'task1' ? 'writing-task1' : task === 'letter' ? 'writing-letter' : 'writing-task2'} />
          </Section>
        ) : null}
      </div>
    </Page>
  );
}
