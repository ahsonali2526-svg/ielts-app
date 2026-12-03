import { useState } from 'react';
import { Send } from 'lucide-react';
import type { WritingTask2 } from '@/content';
import { wordCount } from '@/content/text';
import { MIN_WORDS, PromptCard, WritingEditor } from '@/engine/writing';
import { Button, Card, Tabs, useConfirm, useIsMobile } from '@/ui';
import type { MockAction, MockState } from '../logic/machine';
import type { Task1Content } from '../content';

interface WritingStageProps {
  task1: Task1Content | null;
  task2: WritingTask2 | null;
  state: MockState;
  dispatch: (action: MockAction) => void;
}

type TaskTab = 'task1' | 'task2';

/** One 60-minute clock for both tasks: two tabs, each with its prompt and an exam-mode editor. */
export function WritingStage({ task1, task2, state, dispatch }: WritingStageProps) {
  const confirm = useConfirm();
  const mobile = useIsMobile();
  const [tab, setTab] = useState<TaskTab>('task1');
  const words: [number, number] = [wordCount(state.writing[0]), wordCount(state.writing[1])];
  const min1 = task1?.kind === 'letter' ? MIN_WORDS.letter : MIN_WORDS.task1;
  const min2 = MIN_WORDS.task2;
  const index = tab === 'task1' ? 0 : 1;

  const submit = async () => {
    const short: string[] = [];
    if (words[0] < min1) short.push(`Task 1 has ${words[0]} of ${min1} words`);
    if (words[1] < min2) short.push(`Task 2 has ${words[1]} of ${min2} words`);
    const ok = await confirm({
      title: short.length ? 'Some writing is under length' : 'Finish Writing?',
      message: short.length ? `${short.join('. ')}. Short answers lose marks for task achievement.` : 'You cannot change your answers after this.',
      confirmLabel: 'Finish Writing',
      cancelLabel: 'Keep writing',
      icon: Send,
    });
    if (ok) dispatch({ type: 'submit' });
  };

  const prompt =
    tab === 'task1' ? (
      task1?.kind === 'letter' ? (
        <PromptCard task="letter" item={task1.item} examMode minWords={min1} />
      ) : task1 ? (
        <PromptCard task="task1" item={task1.item} examMode minWords={min1} />
      ) : null
    ) : task2 ? (
      <PromptCard task="task2" item={task2} examMode minWords={min2} />
    ) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Writing tasks"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'task1', label: task1?.kind === 'letter' ? 'Task 1 · Letter' : 'Task 1', count: words[0] },
            { value: 'task2', label: 'Task 2 · Essay', count: words[1] },
          ]}
        />
        <Button size="sm" icon={Send} onClick={() => void submit()}>
          Finish Writing
        </Button>
      </div>
      <p className="text-sm text-muted">Spend about 20 minutes on Task 1 and 40 on Task 2. Switch tabs any time: both answers are kept.</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start">
        <div className={tab === 'task2' ? 'lg:sticky lg:top-28' : undefined}>{prompt ?? <Card padding="lg">This task is missing from the content bank.</Card>}</div>
        <WritingEditor
          key={tab}
          label={tab === 'task1' ? 'Your Task 1 answer' : 'Your Task 2 answer'}
          value={state.writing[index]}
          onChange={(text) => dispatch({ type: 'write', task: index, text })}
          minWords={tab === 'task1' ? min1 : min2}
          examMode
          autoFocus={!mobile}
        />
      </div>
    </div>
  );
}
