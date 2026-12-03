/*
 * Question engine for Reading, Listening and Mock tests. Import from '@/engine/questions' only.
 * Reference: docs/handoff/questions.md. Living demo: #/dev/questions.
 */
export type { Answers, FlagSet, ItemResult, MarkResult, QuestionMode, TypeTally } from './types';

export { markSet, countQuestions, countAnswered, firstUnanswered } from './mark';
export { QUESTION_TYPE_META, summarizeByType } from './meta';
export type { QuestionTypeMeta, TypeSummary } from './meta';
export { isTypedGroup, hasWordBank, questionNumbers, rangeLabel } from './kinds';
export { findQuote, locateQuote } from './quote';
export { useAnswers } from './useAnswers';
export type { AnswerState } from './useAnswers';

export { QuestionSetView } from './QuestionSetView';
export type { QuestionSetViewProps } from './QuestionSetView';
export { QuestionNav } from './QuestionNav';
export type { QuestionNavProps } from './QuestionNav';
export { PassageView } from './PassageView';
export type { PassageViewProps } from './PassageView';
export { ExamSplit } from './ExamSplit';
export type { ExamSplitProps, SplitPane } from './ExamSplit';
