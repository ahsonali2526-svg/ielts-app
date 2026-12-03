/**
 * Shape of src/content/generated/manifest.json: a light index of every content item, built by
 * scripts/build-content-index.ts. List screens read the manifest; item screens lazy-load the data file.
 */
import type { Accent, EssayType, QuestionType, Topic } from './schema';

interface Entry {
  id: string;
  /** Path of the data file relative to src/content/data, e.g. "reading/ac-t01-p1.json". */
  file: string;
}

export interface ReadingEntry extends Entry {
  module: 'academic' | 'general';
  test: number;
  part: 1 | 2 | 3;
  title: string;
  blurb: string;
  topic: Topic;
  difficulty: 1 | 2 | 3;
  questions: number;
  words: number;
  types: QuestionType[];
}

export interface ListeningEntry extends Entry {
  test: number;
  part: 1 | 2 | 3 | 4;
  title: string;
  blurb: string;
  topic: Topic;
  questions: number;
  words: number;
  /** Rough audio length at natural speed. */
  seconds: number;
  types: QuestionType[];
  accents: Accent[];
  hasMap: boolean;
}

export interface DeckEntry extends Entry {
  title: string;
  description: string;
  category: string;
  topic?: Topic;
  count: number;
  /** Number of items at each band level, e.g. { "5": 10, "6": 30, "7": 30, "8": 10 }. */
  bands: Record<string, number>;
}

/** A pack that screens load whole (confused words, spelling, paraphrase, mistakes, pronunciation, faq, myths, tips). */
export interface PackEntry extends Entry {
  title: string;
  count: number;
}

export interface GrammarEntry extends Entry {
  title: string;
  category: string;
  level: 'foundation' | 'intermediate' | 'advanced';
  summary: string;
  exercises: number;
}

export interface Task1Entry extends Entry {
  visualType: string;
  topic: Topic;
  title: string;
}

export interface LetterEntry extends Entry {
  tone: 'formal' | 'semi-formal' | 'informal';
  purpose: string;
  topic: Topic;
  title: string;
}

export interface Task2Entry extends Entry {
  essayType: EssayType;
  topic: Topic;
  title: string;
  prompt: string;
}

export interface BandSampleEntry extends Entry {
  task: 'task2' | 'letter';
  topic: Topic;
  title: string;
  bands: number[];
}

export interface Part1Entry extends Entry {
  topic: string;
  frame: 'core' | 'general';
  questions: number;
}

export interface CueCardEntry extends Entry {
  category: string;
  title: string;
}

export interface ArticleEntry extends Entry {
  section: string;
  title: string;
  summary: string;
  minutes: number;
  questionType?: QuestionType;
}

export interface StudyPlanEntry extends Entry {
  title: string;
  summary: string;
  days: number;
  minutesPerDay: number;
}

/** A full mock test assembled from the content bank. */
export interface MockTestEntry {
  /** e.g. "academic-1". */
  id: string;
  module: 'academic' | 'general';
  number: number;
  /** Four listening set ids (parts 1-4). */
  listening: string[];
  /** Three reading set ids (passages / sections 1-3). */
  reading: string[];
  /** Writing task 1 id: a writing-task1 item (academic) or a letter (general). */
  writingTask1: string;
  writingTask2: string;
  /** Speaking: three Part 1 topic ids and one cue card id (its part3 questions are used for Part 3). */
  speakingPart1: string[];
  cueCard: string;
}

export interface Manifest {
  /** Headline totals for the "what's inside" screen: words, questions, essays, ... */
  counts: Record<string, number>;
  reading: ReadingEntry[];
  listening: ListeningEntry[];
  vocabDecks: DeckEntry[];
  confused: PackEntry[];
  spelling: PackEntry[];
  paraphrase: PackEntry[];
  grammar: GrammarEntry[];
  mistakes: PackEntry[];
  task1: Task1Entry[];
  letters: LetterEntry[];
  task2: Task2Entry[];
  bandSamples: BandSampleEntry[];
  part1: Part1Entry[];
  cueCards: CueCardEntry[];
  pronunciation: PackEntry[];
  articles: ArticleEntry[];
  faq: PackEntry[];
  myths: PackEntry[];
  tips: PackEntry[];
  studyPlans: StudyPlanEntry[];
  mockTests: MockTestEntry[];
}

export const EMPTY_MANIFEST: Manifest = {
  counts: {},
  reading: [], listening: [], vocabDecks: [], confused: [], spelling: [], paraphrase: [], grammar: [], mistakes: [],
  task1: [], letters: [], task2: [], bandSamples: [], part1: [], cueCards: [], pronunciation: [],
  articles: [], faq: [], myths: [], tips: [], studyPlans: [], mockTests: [],
};
