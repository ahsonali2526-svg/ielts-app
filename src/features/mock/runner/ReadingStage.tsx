import { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import type { ReadingSet } from '@/content';
import { countAnswered, ExamSplit, PassageView, QuestionSetView, type SplitPane } from '@/engine/questions';
import { useProfile } from '@/store';
import { Button, Segmented, useConfirm, useIsMobile } from '@/ui';
import type { MockAction, MockState } from '../logic/machine';
import { locate } from '../logic/plan';
import { QuestionDock } from './QuestionDock';
import { useNumbering } from './useNumbering';

interface ReadingStageProps {
  sets: readonly ReadingSet[];
  state: MockState;
  general: boolean;
  dispatch: (action: MockAction) => void;
}

/** Sixty minutes over three texts: a passage switcher, the split exam layout and one 1-40 palette with flags. */
export function ReadingStage({ sets, state, general, dispatch }: ReadingStageProps) {
  const numbering = useNumbering(sets, state.reading);
  const confirm = useConfirm();
  const mobile = useIsMobile();
  const fontScale = useProfile((s) => s.settings.fontScale);
  const [passage, setPassage] = useState(0);
  const [pane, setPane] = useState<SplitPane>('left');
  const [active, setActive] = useState<number | undefined>(undefined);
  const [jump, setJump] = useState(0);
  const set = sets[passage];
  const offset = numbering.offsets[passage] ?? 0;
  const noun = general ? 'Section' : 'Passage';
  const total = numbering.slots.length;
  const answered = sets.reduce((sum, s, i) => sum + countAnswered(s.groups, state.reading[i] ?? {}), 0);
  const labels = useMemo(() => set?.texts.flatMap((t) => t.paragraphs.flatMap((p) => (p.label ? [p.label] : []))) ?? [], [set]);

  const select = (global: number) => {
    const slot = locate(numbering.slots, global);
    if (!slot) return;
    setPassage(slot.part);
    setActive(slot.n);
    setJump((k) => k + 1);
    setPane('right');
  };

  const submit = async () => {
    const missing = total - answered;
    const flags = state.flags.reading.length;
    const ok = await confirm({
      title: missing > 0 ? `${missing === 1 ? 'One question has' : `${missing} questions have`} no answer` : 'Finish Reading?',
      message:
        missing > 0
          ? `A blank always scores zero, so a sensible guess is worth it.${flags ? ` You also flagged ${flags}.` : ''}`
          : flags
            ? `You flagged ${flags === 1 ? 'one question' : `${flags} questions`} to check. You cannot come back once you finish.`
            : 'You cannot come back to Reading once you finish.',
      confirmLabel: 'Finish Reading',
      cancelLabel: 'Keep reading',
      icon: Send,
    });
    if (ok) dispatch({ type: 'submit' });
  };

  if (!set) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
        {mobile ? <span className="font-display text-sm font-bold text-muted">{noun}</span> : null}
        <Segmented
          label={`${noun}s`}
          options={sets.map((s, i) => ({ value: String(i), label: mobile ? `${i + 1}` : `${noun} ${i + 1}` }))}
          value={String(passage)}
          onChange={(v) => {
            setPassage(Number(v));
            setActive(undefined);
          }}
        />
        </div>
        <p className="text-sm font-semibold text-muted tabular">
          {answered} of {total} answered
        </p>
      </div>

      <ExamSplit
        key={set.id}
        left={<PassageView texts={set.texts} fontScale={fontScale} />}
        right={
          <QuestionSetView
            groups={set.groups}
            answers={state.reading[passage] ?? {}}
            onChange={(n, value) => dispatch({ type: 'answer', section: 'reading', part: passage, n, value })}
            offset={offset}
            tips={false}
            paragraphLabels={labels}
            activeQuestion={active}
            jumpKey={jump}
            onActiveQuestion={setActive}
          />
        }
        leftLabel={set.texts.length > 1 ? 'Texts' : 'Passage'}
        rightLabel="Questions"
        pane={pane}
        onPaneChange={setPane}
        height="calc(100dvh - 19.5rem)"
        stickyTop="4rem"
      />

      <QuestionDock
        groups={numbering.groups}
        answers={numbering.answers}
        flagged={state.flags.reading}
        active={active === undefined ? undefined : active + offset}
        onSelect={select}
        onFlag={(n) => dispatch({ type: 'flag', section: 'reading', n })}
        staticOnDesktop
        action={
          <Button size="sm" icon={Send} onClick={() => void submit()}>
            Finish
          </Button>
        }
      />
    </div>
  );
}
