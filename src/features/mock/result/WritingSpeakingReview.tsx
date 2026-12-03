import { useState } from 'react';
import type { CueCard, WritingTask2 } from '@/content';
import { CompareWithModel, ModelAnswer, PromptCard } from '@/engine/writing';
import { Accordion, Card, Segmented, SkillScope } from '@/ui';
import type { Part1Question, Task1Content } from '../content';
import type { TalkTake } from '../logic/machine';

type TaskTab = 'task1' | 'task2';

/** Both writing tasks: the prompt, your answer beside the model, then the annotated model answer. */
export function WritingReview({ task1, task2, texts }: { task1: Task1Content | null; task2: WritingTask2 | null; texts: readonly [string, string] }) {
  const [tab, setTab] = useState<TaskTab>('task1');
  const isLetter = task1?.kind === 'letter';
  const yours = tab === 'task1' ? texts[0] : texts[1];
  const model = tab === 'task1' ? task1?.item : task2;

  return (
    <SkillScope skill="writing" className="flex flex-col gap-4">
      <Segmented className="self-start" label="Writing task" options={[{ value: 'task1', label: isLetter ? 'Task 1 · Letter' : 'Task 1' }, { value: 'task2', label: 'Task 2' }]} value={tab} onChange={setTab} />
      {tab === 'task1' && task1 ? (
        task1.kind === 'letter' ? <PromptCard task="letter" item={task1.item} /> : <PromptCard task="task1" item={task1.item} />
      ) : tab === 'task2' && task2 ? (
        <PromptCard task="task2" item={task2} />
      ) : null}
      {model ? (
        <>
          {yours.trim() ? (
            <CompareWithModel yours={yours} model={model.modelAnswer} task={tab === 'task2' ? 'task2' : isLetter ? 'letter' : 'task1'} modelBand={model.modelBand} />
          ) : (
            <Card tone="soft" padding="md" className="text-[0.9375rem] text-muted">You did not write anything for this task. Read the model below to see what a strong answer covers.</Card>
          )}
          <ModelAnswer text={model.modelAnswer} highlights={model.highlights} vocabulary={'vocabulary' in model ? model.vocabulary : undefined} band={model.modelBand} />
        </>
      ) : (
        <Card padding="md" className="text-muted">This task is no longer in the content bank.</Card>
      )}
    </SkillScope>
  );
}

/** Speaking: what you said in Part 2, the band 8 talk for the same card, and sample answers for Parts 1 and 3. */
export function SpeakingReview({ card, part1, talk }: { card: CueCard | null; part1: readonly Part1Question[]; talk: TalkTake | null }) {
  return (
    <SkillScope skill="speaking" className="flex flex-col gap-4">
      {talk?.transcript ? (
        <Card padding="lg" className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-extrabold text-ink">What we heard in your Part 2 talk</h3>
          <p className="text-sm text-faint tabular">{Math.round(talk.seconds)} seconds</p>
          <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-ink">{talk.transcript}</p>
        </Card>
      ) : null}
      {card ? <ModelAnswer title={`Model talk: ${card.title}`} text={card.sample} highlights={card.highlights} vocabulary={card.vocabulary} band={8} /> : null}
      {part1.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-extrabold text-ink">Part 1 sample answers</h3>
          <Accordion type="multiple" items={part1.map((q, i) => ({ id: `p1-${i}`, title: q.q, content: <p className="text-[0.9375rem] leading-relaxed text-ink">{q.sample}</p> }))} />
        </section>
      ) : null}
      {card?.part3.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-extrabold text-ink">Part 3 sample answers</h3>
          <Accordion type="multiple" items={card.part3.map((q, i) => ({ id: `p3-${i}`, title: q.q, content: <p className="text-[0.9375rem] leading-relaxed text-ink">{q.sample}</p> }))} />
        </section>
      ) : null}
    </SkillScope>
  );
}
