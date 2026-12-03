import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { QuestionGroup } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { focusTarget, QuestionContext, type QuestionContextValue } from './context';
import { ChoiceGroup } from './groups/ChoiceGroup';
import { CompletionGroup } from './groups/CompletionGroup';
import { JudgementGroup } from './groups/JudgementGroup';
import { MapGroup } from './groups/MapGroup';
import { MatchingGroup } from './groups/MatchingGroup';
import { MultiSelectGroup } from './groups/MultiSelectGroup';
import { isJudgement, MATCHING_TYPES, pickOptions, questionNumbers, withItems } from './kinds';
import { markSet } from './mark';
import { GroupHeader } from './parts/GroupHeader';
import type { Answers, MarkResult, QuestionMode } from './types';
import './questions.css';

export interface QuestionSetViewProps {
  groups: readonly QuestionGroup[];
  answers: Answers;
  /** Called with the item number and the new value ('' clears). May fire several times in a row (multiple-select). */
  onChange: (n: number, value: string) => void;
  mode?: QuestionMode;
  /** Marked result for review mode. Computed from `answers` when omitted. */
  result?: MarkResult;
  /** Added to every displayed number (passage 2 of a mock starts at 14). Callbacks still use item numbers. */
  offset?: number;
  /** Paragraph letters, used as options by matching-information groups that do not list their own. */
  paragraphLabels?: readonly string[];
  /** Review: "Show in text" was pressed for this evidence quote. */
  onShowEvidence?: (evidence: string, n: number) => void;
  /** Controlled current question: changing it focuses and scrolls to that question. */
  activeQuestion?: number;
  /** Change this (e.g. a counter bumped on every palette tap) to jump to `activeQuestion` again even if it is unchanged. */
  jumpKey?: number;
  onActiveQuestion?: (n: number) => void;
  /** Lock every input (for example when time is up). */
  disabled?: boolean;
  /** Show the strategy tip button on each group (default true; turn off for strict mock tests). */
  tips?: boolean;
  className?: string;
}

function GroupSection({ group, paragraphLabels }: { group: QuestionGroup; paragraphLabels?: readonly string[] }) {
  const headingId = useId();
  const limitId = useId();
  const options = pickOptions(group, paragraphLabels);
  let body;
  if (group.type === 'multiple-choice') body = <ChoiceGroup group={group} />;
  else if (group.type === 'multiple-select' && options.length) body = <MultiSelectGroup group={group} />;
  else if (isJudgement(group.type)) body = <JudgementGroup group={{ ...group, type: group.type }} />;
  else if (group.type === 'map-labelling') body = <MapGroup group={group} letters={options} />;
  else if (MATCHING_TYPES.has(group.type) && options.length) body = <MatchingGroup group={group} options={options} />;
  else body = <CompletionGroup group={group} limitId={limitId} />;
  return (
    <section aria-labelledby={headingId} data-group={group.id} className="@container rounded-3xl border border-line/70 bg-surface px-5 pb-3 pt-5 text-ink shadow-card sm:px-6 sm:pt-6">
      <GroupHeader group={group} headingId={headingId} limitId={limitId} />
      <div className="mt-4 pb-2">{body}</div>
    </section>
  );
}

/** Renders a whole question set (every group of a passage, recording or mock section) in answer or review mode. */
export function QuestionSetView({
  groups, answers, onChange, mode = 'answer', result, offset = 0, paragraphLabels, onShowEvidence, activeQuestion, jumpKey, onActiveQuestion,
  disabled = false, tips = true, className,
}: QuestionSetViewProps) {
  const reduce = useReducedMotion();
  const elements = useRef(new Map<number, HTMLElement[]>());
  const [inner, setInner] = useState<number | undefined>(undefined);
  const reported = useRef<number | undefined>(activeQuestion);
  const jumped = useRef<number | undefined>(jumpKey);
  const onActiveRef = useRef(onActiveQuestion);
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onActiveRef.current = onActiveQuestion;
    onChangeRef.current = onChange;
  });

  const marked = useMemo(() => result ?? (mode === 'review' ? markSet(groups, answers) : undefined), [result, mode, groups, answers]);
  const locked = disabled || mode === 'review';
  const numbers = useMemo(() => questionNumbers(groups), [groups]);
  const active = activeQuestion ?? inner;

  const register = useCallback((n: number, element: HTMLElement) => {
    const list = elements.current.get(n) ?? [];
    list.push(element);
    elements.current.set(n, list);
    return () => {
      const now = elements.current.get(n)?.filter((el) => el !== element) ?? [];
      if (now.length) elements.current.set(n, now);
      else elements.current.delete(n);
    };
  }, []);

  const activate = useCallback((n: number) => {
    setInner(n);
    if (reported.current === n) return;
    reported.current = n;
    onActiveRef.current?.(n);
  }, []);

  const focusQuestion = useCallback(
    (n: number) => {
      const list = (elements.current.get(n) ?? []).filter((el) => el.isConnected);
      // The outermost registration (a row) wins; focusTarget then finds the control inside it.
      const element = list.find((el) => !list.some((other) => other !== el && other.contains(el))) ?? list[0];
      if (!element) return false;
      try {
        focusTarget(element).focus({ preventScroll: true });
        element.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
      } catch {
        /* focusing is a convenience; never let it throw */
      }
      return true;
    },
    [reduce],
  );

  const focusStep = useCallback(
    (from: number, step: 1 | -1) => {
      const at = numbers.indexOf(from);
      const target = at < 0 ? undefined : numbers[at + step];
      return target === undefined ? false : focusQuestion(target);
    },
    [numbers, focusQuestion],
  );

  // A new controlled question (from the palette): move there, unless the learner's own focus reported it.
  useEffect(() => {
    if (activeQuestion === undefined) return;
    if (activeQuestion === reported.current && jumpKey === jumped.current) return;
    reported.current = activeQuestion;
    jumped.current = jumpKey;
    focusQuestion(activeQuestion);
  }, [activeQuestion, jumpKey, focusQuestion]);

  const setAnswer = useCallback(
    (n: number, value: string) => {
      if (!locked) onChangeRef.current(n, value);
    },
    [locked],
  );

  const value: QuestionContextValue = {
    answers, setAnswer, mode, result: marked, offset, locked, tips, active, activate, register, focusStep, onShowEvidence,
  };

  return (
    <QuestionContext.Provider value={value}>
      <div className={cx('space-y-5', className)} data-mode={mode}>
        {withItems(groups).map((group) => (
          <GroupSection key={group.id} group={group} paragraphLabels={paragraphLabels} />
        ))}
      </div>
    </QuestionContext.Provider>
  );
}
