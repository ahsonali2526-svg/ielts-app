/** Shared state for one QuestionSetView: answers, mode, marking, focus order and the active question. */
import { createContext, useContext } from 'react';
import type { MarkResult, QuestionMode } from './types';

export interface QuestionContextValue {
  answers: Readonly<Record<number, string>>;
  setAnswer: (n: number, value: string) => void;
  mode: QuestionMode;
  result: MarkResult | undefined;
  offset: number;
  /** Inputs cannot change (review mode, or `disabled`). */
  locked: boolean;
  tips: boolean;
  /** Question the learner is on (controlled or internal). */
  active: number | undefined;
  /** Called when a question gains focus. */
  activate: (n: number) => void;
  /** Register the element that represents question `n` (its row or its gap). Returns the matching unregister. */
  register: (n: number, element: HTMLElement) => () => void;
  /** Move focus to the next (+1) or previous (-1) question. Returns false at either end. */
  focusStep: (from: number, step: 1 | -1) => boolean;
  onShowEvidence: ((evidence: string, n: number) => void) | undefined;
}

export const QuestionContext = createContext<QuestionContextValue | null>(null);

export function useQuestions(): QuestionContextValue {
  const value = useContext(QuestionContext);
  if (!value) throw new Error('Question parts must be rendered inside <QuestionSetView>.');
  return value;
}

/** Find the best thing to focus inside a question's element: its marked target, the chosen radio, then any control. */
export function focusTarget(element: HTMLElement): HTMLElement {
  if (element.matches('input:not([disabled]), button:not([disabled])')) return element;
  const pick =
    element.querySelector<HTMLElement>('[data-focus-target]:not([disabled])') ??
    element.querySelector<HTMLElement>('input:checked:not([disabled])') ??
    element.querySelector<HTMLElement>('[role="radio"][tabindex="0"]:not([disabled])') ??
    element.querySelector<HTMLElement>('input:not([disabled]), button:not([disabled]), [tabindex="0"]');
  return pick ?? element;
}
