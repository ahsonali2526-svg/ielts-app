/**
 * Writing engine: the editor, the offline analyser and its feedback view, guided self-marking (also used for
 * Speaking), model answers with tappable highlights, side-by-side comparison and task prompt cards.
 * See docs/handoff/writing.md. Gallery: /dev/writing.
 */
export { WritingEditor, type WritingEditorProps } from './WritingEditor';
export { analyzeWriting, MIN_WORDS, LONG_WORDS, TASK_MINUTES, LONG_SENTENCE } from './analyze';
export { WritingFeedback, type WritingFeedbackProps } from './WritingFeedback';
export { SelfAssess, type SelfAssessProps, type SelfAssessResult } from './SelfAssess';
export { ModelAnswer, type ModelAnswerProps, type AnswerHighlight, type HighlightTone } from './ModelAnswer';
export { CompareWithModel, compareInsights, type CompareWithModelProps } from './CompareWithModel';
export { PromptCard, PromptText, type PromptCardProps } from './PromptCard';
export {
  criteriaFor, writingCriterionLabel, writingCriterionCode, selfAssessBand, honestyCap, DESCRIPTOR_BANDS,
  type SelfAssessKind, type CriterionId, type CriterionMeta, type HonestyCheck, type DescriptorBand,
} from './criteria';
export {
  findPhraseRanges, segmentText, paragraphSpans, splitSentences, mattr,
  type PhraseRange, type TextSegment, type FindPhraseOptions, type Span,
} from './text';
export { copyText } from './editorHooks';
export {
  findLanguageErrors, groupErrorsBySentence, LANGUAGE_RULES,
  type LanguageError, type LanguageErrorOptions, type LanguageErrorSentence, type LanguageCriterion, type SentenceGroup,
} from './errors';
export { SentenceChecks, type SentenceChecksProps } from './feedbackParts';
export type {
  WritingAnalysis, WritingTaskKind, WritingCriterion, LetterTone, AnalyzeOptions, CheckItem, CheckStatus, Suggestion,
  CountedPhrase, InformalFeature, LetterSignals, LinkerFunction,
} from './types';
