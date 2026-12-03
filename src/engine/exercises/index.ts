/**
 * Exercise engine: the bite-sized practice loop behind Grammar, Vocabulary quizzes and Games.
 * Import from '@/engine/exercises'. Guide: docs/handoff/exercises.md. Gallery: #/dev/exercises.
 */
export { ExerciseRunner } from './ExerciseRunner';
export type { ExerciseRunnerProps } from './ExerciseRunner';

export { ExerciseView, instructionFor } from './ExerciseView';
export type { ExerciseViewProps } from './ExerciseView';

export { answerText, expansions, fillGap, isComplete, markExercise, markGap, promptText, responseText, wrongPairs } from './mark';

export { fromConfused, fromMistakes, fromParaphrase, fromSpelling, fromVocab, VOCAB_QUESTION_KINDS } from './generators';
export type { GeneratorOptions, VocabOptions, VocabQuestionKind } from './generators';

export { blankTerm, findTerm, shortDefinition } from './inflect';

export { columnOrder, tileOrder } from './shuffle';

export { createSession, sessionProgress, sessionReducer, sessionResult } from './session';
export type { SessionAction, SessionOptions, SessionPhase, SessionState } from './session';

export { fixedKeys, mistakeKey, mistakesFrom, recordSession } from './record';
export type { SessionContext } from './record';

export type {
  AnswerRecord,
  ExerciseExtras,
  ExerciseKind,
  ExerciseResponse,
  ExerciseState,
  PracticeExercise,
  ResponseByKind,
  Round,
  RunnerResult,
} from './types';
