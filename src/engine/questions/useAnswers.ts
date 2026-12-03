import { useCallback, useState } from 'react';
import type { Answers } from './types';

export interface AnswerState {
  answers: Answers;
  /** Pass straight to `<QuestionSetView onChange>`: safe when it fires several times in a row. */
  setAnswer: (n: number, value: string) => void;
  /** Replace everything (restore saved progress, or `{}` to start again). */
  setAnswers: (answers: Answers) => void;
}

/** Answer state for a question set. Empty values are dropped so `answers` only holds real responses. */
export function useAnswers(initial: Answers = {}): AnswerState {
  const [answers, setAnswers] = useState<Answers>(initial);
  const setAnswer = useCallback((n: number, value: string) => {
    setAnswers((prev) => {
      if ((prev[n] ?? '') === value) return prev;
      const next = { ...prev };
      if (value === '') delete next[n];
      else next[n] = value;
      return next;
    });
  }, []);
  return { answers, setAnswer, setAnswers };
}
