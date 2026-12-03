import { useState } from 'react';
import type { QuestionGroup } from '@/content';
import { QuestionSetView, type QuestionSetViewProps } from '../QuestionSetView';
import type { Answers } from '../types';
import { useAnswers } from '../useAnswers';

export interface HarnessProps extends Partial<Omit<QuestionSetViewProps, 'groups' | 'answers' | 'onChange'>> {
  groups: QuestionGroup[];
  initial?: Answers;
  onChange?: (n: number, value: string) => void;
  /** Receives every answers snapshot, so tests can assert the state after a burst of changes. */
  onAnswers?: (answers: Answers) => void;
}

/** A real parent: owns the answers with useAnswers, like a feature screen would. */
export function Harness({ groups, initial = {}, onChange, onAnswers, ...rest }: HarnessProps) {
  const { answers, setAnswer } = useAnswers(initial);
  onAnswers?.(answers);
  return (
    <QuestionSetView
      groups={groups}
      answers={answers}
      onChange={(n, value) => {
        onChange?.(n, value);
        setAnswer(n, value);
      }}
      {...rest}
    />
  );
}

/** Harness with a controlled active question, changed from outside like the palette would. */
export function ControlledHarness({ groups, start }: { groups: QuestionGroup[]; start?: number }) {
  const [active, setActive] = useState<number | undefined>(start);
  const [jump, setJump] = useState(0);
  const { answers, setAnswer } = useAnswers();
  return (
    <>
      <button type="button" onClick={() => setActive((a) => (a ?? 0) + 1)}>
        next question
      </button>
      <button type="button" onClick={() => setJump((k) => k + 1)}>
        jump again
      </button>
      <output data-testid="active">{active ?? ''}</output>
      <QuestionSetView groups={groups} answers={answers} onChange={setAnswer} activeQuestion={active} jumpKey={jump} onActiveQuestion={setActive} />
    </>
  );
}
