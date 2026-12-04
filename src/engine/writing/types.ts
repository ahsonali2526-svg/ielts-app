/** Public types of the writing engine. */

import type { LanguageError } from './errors';

export type WritingTaskKind = 'task1' | 'task2' | 'letter';
export type LetterTone = 'formal' | 'semi-formal' | 'informal';

/** The four Writing criteria. `task` is Task Achievement (Task 1, letters) or Task Response (Task 2). */
export type WritingCriterion = 'task' | 'coherence' | 'lexical' | 'grammar';

export type LinkerFunction = 'addition' | 'contrast' | 'cause' | 'example' | 'sequence' | 'comparison' | 'summary';

export type CheckStatus = 'pass' | 'warn' | 'info';

export interface CountedPhrase {
  phrase: string;
  count: number;
}

export interface CheckItem {
  id: string;
  criterion: WritingCriterion;
  status: CheckStatus;
  label: string;
  detail: string;
}

export interface Suggestion {
  id: string;
  criterion: WritingCriterion;
  /** 1 = fix this first, 2 = worth doing, 3 = polish. */
  priority: 1 | 2 | 3;
  title: string;
  detail: string;
}

export interface InformalFeature {
  kind: 'contraction' | 'slang' | 'vague' | 'exclamation' | 'question';
  label: string;
  /** What was found, as written (deduplicated, at most 6). */
  examples: string[];
  count: number;
  /** A better choice, when there is one. */
  instead?: string;
  /** False when the feature is fine for this task (contractions in a letter to a friend). */
  hurts: boolean;
}

export interface LetterSignals {
  greeting: string | null;
  signOff: string | null;
  /** Register implied by the greeting (or the tone passed in options). */
  register: LetterTone | null;
  /** `warn` for a clear clash ("Dear Sir or Madam" ... "Best wishes"), `info` for a convention note. */
  match: 'ok' | 'info' | 'warn' | 'unknown';
  matchNote: string | null;
  /** The opening body paragraph says why the writer is writing. */
  purposeEarly: boolean;
  /** A formal letter that opens "My name is ..." (the name belongs under the sign-off). */
  opensWithName: boolean;
}

export interface WritingAnalysis {
  task: WritingTaskKind;
  /** Official minimum: 150 (Task 1, letters) or 250 (Task 2). */
  minWords: number;
  words: number;
  characters: number;
  /** Paragraph count (for letters: body paragraphs, without greeting and sign-off). */
  paragraphs: number;
  /** Words in each counted paragraph, in order. */
  paragraphWords: number[];
  sentences: number;
  /** Words per sentence, in order (handy for a rhythm sparkline). */
  sentenceLengths: number[];
  avgSentenceLength: number;
  /** Sentences over 35 words. */
  longSentences: { index: number; words: number; preview: string }[];
  /** Very short paragraphs for this task (index into the counted paragraphs). */
  shortParagraphs: { index: number; words: number }[];
  length: {
    status: 'empty' | 'tiny' | 'short' | 'near' | 'good' | 'long';
    /** Words still needed to reach the minimum (0 when reached). */
    missing: number;
  };
  lexical: {
    /** Moving-average type-token ratio (window 50), 0..1. */
    mattr: number;
    level: 'low' | 'fair' | 'good';
    uniqueWords: number;
    /** Most repeated content words (3+ uses), most frequent first. */
    repeated: CountedPhrase[];
  };
  linkers: {
    total: number;
    distinct: number;
    byFunction: { fn: LinkerFunction; label: string; items: CountedPhrase[] }[];
    /** Sentence adverbials ("however") used three or more times; clause joiners ("because", ", so") four or more. */
    overused: CountedPhrase[];
    /** Share of sentences that open with a linking adverbial, 0..1. */
    initialShare: number;
    /** Longest run of consecutive sentences that open with one. */
    initialRun: number;
    stacking: boolean;
  };
  style: {
    hedges: CountedPhrase[];
    hedgeCount: number;
    /** Rough count of passive verb groups ("is produced", "were built"). An estimate. */
    passiveEstimate: number;
    /** Share of sentences with a subordinate or relative clause marker, 0..1. An estimate. */
    complexShare: number;
    /** Numbers and percentages quoted (Task 1 data support). */
    figures: number;
    /** Comparison language found ("than", "whereas", "the highest" ...). */
    comparisons: number;
    /** "For example", "such as", "in my experience" ... */
    examples: number;
    /** "Everyone", "always", "nobody" ... */
    generalisations: number;
  };
  informal: InformalFeature[];
  /** First-person words and opinions (a problem in Task 1 reports). */
  firstPerson: { count: number; examples: string[] };
  /** Task 1: an "Overall ..." type overview sentence. Null for other tasks. */
  overview: {
    found: boolean;
    paragraph: number | null;
    phrase: string | null;
    /** "In conclusion" found: Task 1 needs an overview rather than a conclusion. */
    concludes: boolean;
  } | null;
  /** Task 2: clear position signals in the introduction and conclusion. Null for other tasks. */
  position: {
    intro: string[];
    conclusion: string[];
    elsewhere: string[];
    found: boolean;
    /** Whether the question (as far as we can tell) asks for the writer's view. */
    required: boolean;
  } | null;
  /** Task 2: a generic first sentence ("Nowadays, ..."), or null. */
  genericOpening: string | null;
  /** Everyday words such as "very", "big", "thing" (two uses or more), most frequent first. */
  plainWords: CountedPhrase[];
  /** Task 2: a summing-up signal in the last paragraph. Null for other tasks. */
  conclusion: { found: boolean; phrase: string | null } | null;
  letter: LetterSignals | null;
  cliches: CountedPhrase[];
  misspellings: { wrong: string; right: string; count: number }[];
  /** Uncountable nouns made plural ("informations", "advices"). */
  wordForms: { wrong: string; right: string; count: number }[];
  /**
   * Common grammar and word-choice slips ("discuss about", "people is"), from `findLanguageErrors`. Offsets refer to
   * the text as given. A short, high-precision list: an empty list does not mean the text has no errors.
   */
  languageErrors: LanguageError[];
  /** Sentence openers used three or more times. */
  repeatedOpeners: CountedPhrase[];
  /** Words copied straight from the question (only when `options.prompt` is given). */
  copied: { words: number; longest: string } | null;
  paragraphHint: { status: CheckStatus; message: string };
  checks: CheckItem[];
  /** At most six, most useful first, each tied to one criterion. */
  suggestions: Suggestion[];
  /** Things that look good, for encouragement (at most four). */
  strengths: string[];
}

export interface AnalyzeOptions {
  /** The question. Lets the checker spot words copied from it. */
  prompt?: string;
  /** Letters: the expected register. Without it, the greeting decides. */
  tone?: LetterTone;
  /** Task 2 essay type (see ESSAY_TYPES). Problem-solution and two-part questions may not ask for an opinion. */
  essayType?: string;
}
