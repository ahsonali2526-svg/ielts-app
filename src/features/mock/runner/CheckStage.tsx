import { useState } from 'react';
import { Send, Timer } from 'lucide-react';
import type { ListeningSet } from '@/content';
import { countAnswered, QuestionSetView } from '@/engine/questions';
import { Button, Card, Segmented, useConfirm } from '@/ui';
import type { MockAction, MockState } from '../logic/machine';
import { locate } from '../logic/plan';
import { QuestionDock } from './QuestionDock';
import { useNumbering } from './useNumbering';

interface CheckStageProps {
  sets: readonly ListeningSet[];
  state: MockState;
  dispatch: (action: MockAction) => void;
}

/** The computer test's two minutes at the end of Listening: every part, every answer, one more look. */
export function CheckStage({ sets, state, dispatch }: CheckStageProps) {
  const numbering = useNumbering(sets, state.listening);
  const confirm = useConfirm();
  const [part, setPart] = useState(0);
  const [active, setActive] = useState<number | undefined>(undefined);
  const [jump, setJump] = useState(0);
  const set = sets[part];
  const offset = numbering.offsets[part] ?? 0;
  const total = numbering.slots.length;
  const answered = sets.reduce((sum, s, i) => sum + countAnswered(s.groups, state.listening[i] ?? {}), 0);

  const select = (global: number) => {
    const slot = locate(numbering.slots, global);
    if (!slot) return;
    setPart(slot.part);
    setActive(slot.n);
    setJump((k) => k + 1);
  };

  const submit = async () => {
    const missing = total - answered;
    if (missing > 0) {
      const ok = await confirm({
        title: `${missing === 1 ? 'One answer is' : `${missing} answers are`} still blank`,
        message: 'A blank always scores zero. A sensible guess might score.',
        confirmLabel: 'Finish Listening',
        cancelLabel: 'Keep checking',
        icon: Send,
      });
      if (!ok) return;
    }
    dispatch({ type: 'submit' });
  };

  return (
    <div className="flex flex-col gap-5">
      <Card tone="soft" padding="lg" className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Timer aria-hidden="true" className="size-9 shrink-0 text-skill" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-extrabold text-ink">Two minutes to check</h2>
          <p className="mt-1 text-[0.9375rem] text-muted tabular">
            {answered} of {total} answered. Look at spelling, plurals and word limits.
          </p>
        </div>
        <Segmented label="Part" options={sets.map((_, i) => ({ value: String(i), label: `Part ${i + 1}` }))} value={String(part)} onChange={(v) => setPart(Number(v))} />
      </Card>

      {set ? (
        <QuestionSetView
          key={set.id}
          groups={set.groups}
          answers={state.listening[part] ?? {}}
          onChange={(n, value) => dispatch({ type: 'answer', section: 'listening', part, n, value })}
          offset={offset}
          tips={false}
          activeQuestion={active}
          jumpKey={jump}
          onActiveQuestion={setActive}
        />
      ) : null}

      <QuestionDock
        groups={numbering.groups}
        answers={numbering.answers}
        flagged={state.flags.listening}
        active={active === undefined ? undefined : active + offset}
        onSelect={select}
        onFlag={(n) => dispatch({ type: 'flag', section: 'listening', n })}
        action={
          <Button size="sm" icon={Send} onClick={() => void submit()}>
            Finish
          </Button>
        }
      />
    </div>
  );
}
