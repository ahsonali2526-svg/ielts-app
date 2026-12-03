/**
 * Content schemas: the single source of truth for every JSON file under src/content/data.
 *
 * - Every data file is one JSON object with a `kind` discriminator (see ContentFile at the bottom).
 * - Objects are STRICT: unknown keys are rejected, so typos surface in validation.
 * - This file checks structure only. Cross-field rules (answers exist in the passage, question numbering,
 *   word counts, chart series lengths, ...) live in ./validate.ts.
 *
 * Validate a file:   npm run content:validate -- src/content/data/reading/ac-t01-p1.json
 */
import { z } from 'zod';
import {
  TOPICS, ACCENTS, MAP_AREA_FILLS, MAP_POINT_ICONS, QUESTION_TYPES, READING_TEXT_FORMATS, PARTS_OF_SPEECH, VOCAB_CATEGORIES, GRAMMAR_CATEGORIES, PROCESS_ICONS, ESSAY_TYPES, VISUAL_TYPES, CUE_CATEGORIES, P3_FUNCTIONS, GUIDE_SECTIONS, PLAN_TASK_SKILLS,
} from './constants';

export {
  TOPICS, ACCENTS, MAP_AREA_FILLS, MAP_POINT_ICONS, QUESTION_TYPES, READING_TEXT_FORMATS, PARTS_OF_SPEECH, VOCAB_CATEGORIES, GRAMMAR_CATEGORIES, PROCESS_ICONS, ESSAY_TYPES, VISUAL_TYPES, CUE_CATEGORIES, P3_FUNCTIONS, GUIDE_SECTIONS, PLAN_TASK_SKILLS,
};

/* ------------------------------------------------------------------ primitives */

/** kebab-case identifier: lowercase letters, digits and single hyphens. */
export const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a kebab-case id (a-z, 0-9, hyphens)');
const text = (min = 1, max = 20000) => z.string().trim().min(min).max(max);
const short = text(1, 240);
const line = text(1, 600);

export const Topic = z.enum(TOPICS);
export type Topic = z.infer<typeof Topic>;

export const Accent = z.enum(ACCENTS);
export type Accent = z.infer<typeof Accent>;

/** Approximate band at which an item is typical: 5 ~ B1, 6 ~ B2, 7 ~ C1, 8 ~ C2. */
export const BandLevel = z.union([z.literal(5), z.literal(6), z.literal(7), z.literal(8)]);
export type BandLevel = z.infer<typeof BandLevel>;

export const Term = z.strictObject({ term: short, meaning: line });
export type Term = z.infer<typeof Term>;

/** A phrase lifted from a model answer with a note on why it works. */
export const Highlight = z.strictObject({ phrase: short, why: line });
export type Highlight = z.infer<typeof Highlight>;

/* ------------------------------------------------------------------ maps (listening map labelling, writing task 1 maps) */

const Pt = z.tuple([z.number(), z.number()]);
const mapBox = { x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive() };
const mapTag = { label: z.string().max(40).optional(), letter: z.string().regex(/^[A-J]$/).optional() };

export const MapFeature = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('road'), points: z.array(Pt).min(2), width: z.number().positive().max(10).optional(), label: z.string().max(40).optional() }),
  z.strictObject({ kind: z.literal('path'), points: z.array(Pt).min(2), label: z.string().max(40).optional() }),
  z.strictObject({ kind: z.literal('railway'), points: z.array(Pt).min(2), label: z.string().max(40).optional() }),
  z.strictObject({ kind: z.literal('river'), points: z.array(Pt).min(2), width: z.number().positive().max(14).optional(), label: z.string().max(40).optional() }),
  z.strictObject({ kind: z.literal('area'), fill: z.enum(MAP_AREA_FILLS), shape: z.enum(['rect', 'ellipse']).optional(), ...mapBox, ...mapTag }),
  z.strictObject({ kind: z.literal('building'), ...mapBox, ...mapTag }),
  z.strictObject({ kind: z.literal('point'), icon: z.enum(MAP_POINT_ICONS), x: z.number(), y: z.number(), ...mapTag }),
  z.strictObject({ kind: z.literal('label'), x: z.number(), y: z.number(), text: short, size: z.enum(['sm', 'md', 'lg']).optional() }),
  z.strictObject({ kind: z.literal('you-are-here'), x: z.number(), y: z.number() }),
]);
export type MapFeature = z.infer<typeof MapFeature>;

/**
 * A simple plan/map drawn by <MapDiagram>. Coordinates: x runs 0..100 left to right, y runs 0..height top to bottom.
 * `letter` (A-J) marks an answer position for map-labelling questions; `label` is a visible name.
 */
export const MapSpec = z.strictObject({
  height: z.number().min(40).max(100),
  compass: z.boolean().optional(),
  features: z.array(MapFeature).min(3).max(60),
});
export type MapSpec = z.infer<typeof MapSpec>;

/* ------------------------------------------------------------------ question groups (reading, listening, mock tests) */

export const QuestionType = z.enum(QUESTION_TYPES);
export type QuestionType = z.infer<typeof QuestionType>;

export const QOption = z.strictObject({ key: z.string().trim().min(1).max(6), text: z.string().max(300) });
export type QOption = z.infer<typeof QOption>;

/**
 * Context block for completion questions. Gaps are written [[n]] where n is the item number.
 * - text: plain text; newlines split lines; a line starting "# " is a sub-heading; a line starting "- " is a bullet.
 * - table: headers + rows of cell strings (cells may contain [[n]]).
 * - flow: ordered steps (each may contain [[n]]).
 */
export const BodyBlock = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('text'), title: z.string().max(120).optional(), text: text(1, 4000) }),
  z.strictObject({ kind: z.literal('table'), title: z.string().max(120).optional(), headers: z.array(z.string().max(80)).min(2).max(6), rows: z.array(z.array(z.string().max(240)).min(2).max(6)).min(1).max(12) }),
  z.strictObject({ kind: z.literal('flow'), title: z.string().max(120).optional(), steps: z.array(text(1, 300)).min(2).max(12) }),
]);
export type BodyBlock = z.infer<typeof BodyBlock>;

export const QuestionItem = z.strictObject({
  /** Question number, counted from 1 within the set. */
  n: z.number().int().min(1).max(40),
  /** Statement, stem, sentence with ____ gap, or the name of the thing to match. Omit when the gap lives in the group `body`. */
  prompt: z.string().trim().min(1).max(500).optional(),
  /** multiple-choice only: the option texts in order (shown as A, B, C, D). */
  choices: z.array(text(1, 300)).min(3).max(5).optional(),
  /**
   * Accepted answers.
   * - choice types: exactly one entry: the letter (multiple-choice "A".."E"), the option key, or TRUE/FALSE/NOT GIVEN / YES/NO/NOT GIVEN.
   * - typed answers: every acceptable spelling/variant, most canonical first (e.g. ["15", "fifteen"]).
   */
  answer: z.array(z.string().trim().min(1).max(80)).min(1).max(8),
  /** Why this is the answer, in learner-friendly words (and why tempting wrong answers are wrong). */
  explanation: text(20, 900),
  /** Verbatim quote from the passage / script that proves the answer. Required except for NOT GIVEN answers. */
  evidence: z.string().trim().min(3).max(500).optional(),
});
export type QuestionItem = z.infer<typeof QuestionItem>;

export const QuestionGroup = z.strictObject({
  id: Slug,
  type: QuestionType,
  /** Rubric shown above the group. Do NOT include question numbers ("Questions 1-5"): the app adds them. */
  instructions: text(10, 600),
  /** e.g. "NO MORE THAN TWO WORDS AND/OR A NUMBER". Required for typed-answer groups. */
  wordLimit: z.string().max(80).optional(),
  /** Stem for multiple-select groups ("Which TWO of the following ...?"). */
  prompt: z.string().max(400).optional(),
  /** Shared options (headings, features, endings, word bank, letters). */
  options: z.array(QOption).min(2).max(14).optional(),
  optionsTitle: z.string().max(60).optional(),
  /** True when an option may be used more than once (matching types). */
  allowReuse: z.boolean().optional(),
  body: BodyBlock.optional(),
  map: MapSpec.optional(),
  items: z.array(QuestionItem).min(1).max(14),
});
export type QuestionGroup = z.infer<typeof QuestionGroup>;

/* ------------------------------------------------------------------ reading */

export const ReadingText = z.strictObject({
  title: z.string().max(140).optional(),
  format: z.enum(READING_TEXT_FORMATS).optional(),
  /**
   * Blocks of the text in order. Paragraph labels (A, B, C ...) are required when any group refers to paragraphs.
   * `style` shapes everyday documents (notices, adverts, policies): "heading" = a sub-heading line,
   * "bullet" = a list item, "note" = small print / sign-off. Omit for normal paragraphs.
   */
  paragraphs: z.array(z.strictObject({ label: z.string().regex(/^[A-L]$/).optional(), style: z.enum(['heading', 'bullet', 'note']).optional(), text: text(1, 3000) })).min(1).max(30),
});
export type ReadingText = z.infer<typeof ReadingText>;

export const ReadingSet = z.strictObject({
  kind: z.literal('reading'),
  /** ac-t01-p1 (Academic test 1 passage 1) or gt-t01-s1 (General Training test 1 section 1). Must equal the file name. */
  id: Slug,
  module: z.enum(['academic', 'general']),
  test: z.number().int().min(1).max(99),
  part: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: short,
  /** One-line teaser shown on cards. */
  blurb: line,
  topic: Topic,
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Academic: exactly one long text. General Training sections 1-2: two or three short texts. */
  texts: z.array(ReadingText).min(1).max(4),
  groups: z.array(QuestionGroup).min(2).max(5),
  glossary: z.array(Term).max(12).optional(),
});
export type ReadingSet = z.infer<typeof ReadingSet>;

/* ------------------------------------------------------------------ listening */

export const Speaker = z.strictObject({
  /** Single capital letter used in the script turns. */
  id: z.string().regex(/^[A-F]$/),
  name: short,
  role: short,
  gender: z.enum(['female', 'male']),
  accent: Accent,
});
export type Speaker = z.infer<typeof Speaker>;

export const ListeningSet = z.strictObject({
  kind: z.literal('listening'),
  /** ls-t01-p1 (test 1, part 1). Must equal the file name. */
  id: Slug,
  test: z.number().int().min(1).max(99),
  part: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  title: short,
  blurb: line,
  topic: Topic,
  /** Spoken introduction read by the narrator before the recording, e.g. "You will hear a student talking to ...". */
  scenario: line,
  speakers: z.array(Speaker).min(1).max(4),
  /** Dialogue turns in order. `speaker` is a Speaker id. Keep each turn under ~90 words. */
  script: z.array(z.strictObject({ speaker: z.string().regex(/^[A-F]$/), text: text(1, 900) })).min(4).max(120),
  groups: z.array(QuestionGroup).min(1).max(4),
});
export type ListeningSet = z.infer<typeof ListeningSet>;

/* ------------------------------------------------------------------ vocabulary */

export const VocabItem = z.strictObject({
  /** Unique within the deck (kebab-case of the term). */
  id: Slug,
  term: short,
  pos: z.enum(PARTS_OF_SPEECH),
  /** IPA between slashes, British pronunciation, e.g. "/səˈsteɪnəbl/". Optional: omit rather than guess. */
  ipa: z.string().regex(/^\/.+\/$/).max(60).optional(),
  definition: line,
  /** Natural example sentence that uses the term (or an inflected form) in an IELTS-relevant context. */
  example: line,
  synonyms: z.array(short).max(6).optional(),
  antonyms: z.array(short).max(4).optional(),
  /** Frequent word partners, e.g. "sustainable development". */
  collocations: z.array(short).max(6).optional(),
  /** Other members of the word family with part of speech, e.g. "sustainability (n)". */
  family: z.array(short).max(6).optional(),
  band: BandLevel,
  register: z.enum(['neutral', 'formal', 'informal']).optional(),
  /** Usage tip or common error. */
  note: line.optional(),
  /** Free tags, e.g. the linking function ("contrast") or sub-topic. */
  tags: z.array(Slug).max(4).optional(),
});
export type VocabItem = z.infer<typeof VocabItem>;

export const VocabDeck = z.strictObject({
  kind: z.literal('vocab-deck'),
  /** Must equal the file name. */
  id: Slug,
  title: short,
  description: line,
  category: z.enum(VOCAB_CATEGORIES),
  topic: Topic.optional(),
  items: z.array(VocabItem).min(10).max(200),
});
export type VocabDeck = z.infer<typeof VocabDeck>;

export const ConfusedPair = z.strictObject({
  id: Slug,
  a: z.strictObject({ word: short, meaning: line, example: line }),
  b: z.strictObject({ word: short, meaning: line, example: line }),
  tip: line,
  /** Sentences with one ____ gap; `answer` says which word fits. */
  quiz: z.array(z.strictObject({ sentence: line, answer: z.enum(['a', 'b']) })).min(2).max(4),
});
export type ConfusedPair = z.infer<typeof ConfusedPair>;

export const ConfusedPack = z.strictObject({ kind: z.literal('confused-words'), id: Slug, title: short, items: z.array(ConfusedPair).min(5).max(120) });
export type ConfusedPack = z.infer<typeof ConfusedPack>;

export const SpellingItem = z.strictObject({
  id: Slug,
  word: short,
  /** Typical wrong spellings learners produce. */
  misspellings: z.array(short).min(1).max(4),
  definition: line,
  example: line,
  tip: line.optional(),
});
export type SpellingItem = z.infer<typeof SpellingItem>;

export const SpellingPack = z.strictObject({ kind: z.literal('spelling'), id: Slug, title: short, items: z.array(SpellingItem).min(10).max(200) });
export type SpellingPack = z.infer<typeof SpellingPack>;

export const ParaphraseItem = z.strictObject({
  id: Slug,
  original: line,
  /** Correct paraphrase that keeps the meaning. */
  paraphrase: line,
  /** Tempting rewrites that change the meaning (used as wrong options). */
  distractors: z.array(line).min(2).max(3),
  /** The technique(s) used, e.g. "synonyms + passive voice". */
  technique: short,
  explanation: line,
});
export type ParaphraseItem = z.infer<typeof ParaphraseItem>;

export const ParaphrasePack = z.strictObject({ kind: z.literal('paraphrase'), id: Slug, title: short, items: z.array(ParaphraseItem).min(10).max(120) });
export type ParaphrasePack = z.infer<typeof ParaphrasePack>;

/* ------------------------------------------------------------------ grammar */

export const Exercise = z.discriminatedUnion('kind', [
  /** Multiple choice. `answer` is the zero-based index of the correct option. */
  z.strictObject({ kind: z.literal('mcq'), id: Slug, prompt: line, options: z.array(short).min(2).max(5), answer: z.number().int().min(0).max(4), explanation: line }),
  /** Typed gap fill. `prompt` contains exactly one ____ ; `hint` is e.g. the base verb in brackets. */
  z.strictObject({ kind: z.literal('gap'), id: Slug, prompt: line, hint: short.optional(), answers: z.array(short).min(1).max(6), explanation: line }),
  /** Sentence builder. `tokens` are the words/chunks in the CORRECT order (the app shuffles them). */
  z.strictObject({ kind: z.literal('order'), id: Slug, prompt: short.optional(), tokens: z.array(short).min(3).max(14), explanation: line }),
  /** Spot the error. `segments` joined with spaces form the sentence; `errorIndex` is the wrong segment (or -1 for "no error"). */
  z.strictObject({ kind: z.literal('spot'), id: Slug, segments: z.array(short).min(3).max(8), errorIndex: z.number().int().min(-1).max(7), correction: short.optional(), explanation: line }),
  /** Match pairs (left to right). */
  z.strictObject({ kind: z.literal('match'), id: Slug, prompt: short, pairs: z.array(z.tuple([short, short])).min(3).max(6), explanation: line.optional() }),
]);
export type Exercise = z.infer<typeof Exercise>;

export const GrammarLesson = z.strictObject({
  kind: z.literal('grammar-lesson'),
  /** Must equal the file name. */
  id: Slug,
  title: short,
  category: z.enum(GRAMMAR_CATEGORIES),
  level: z.enum(['foundation', 'intermediate', 'advanced']),
  /** One sentence shown on cards. */
  summary: line,
  /** Why this matters for the IELTS band (Grammatical Range and Accuracy). */
  whyItMatters: line,
  sections: z.array(z.strictObject({
    heading: short,
    /** Markdown (paragraphs, **bold**, lists, small tables). */
    body: text(20, 2500),
    examples: z.array(z.strictObject({ en: line, note: line.optional() })).max(8).optional(),
  })).min(2).max(7),
  mistakes: z.array(z.strictObject({ wrong: line, right: line, why: line })).min(3).max(8),
  /** How to use the structure in the test. */
  ieltsUse: z.array(z.strictObject({ where: z.enum(['writing-task-1', 'writing-task-2', 'letter', 'speaking']), tip: line, example: line })).min(2).max(5),
  exercises: z.array(Exercise).min(10).max(24),
});
export type GrammarLesson = z.infer<typeof GrammarLesson>;

export const MistakeItem = z.strictObject({
  id: Slug,
  category: z.enum(GRAMMAR_CATEGORIES),
  wrong: line,
  right: line,
  why: line,
});
export type MistakeItem = z.infer<typeof MistakeItem>;

export const MistakePack = z.strictObject({ kind: z.literal('mistakes'), id: Slug, title: short, items: z.array(MistakeItem).min(10).max(200) });
export type MistakePack = z.infer<typeof MistakePack>;

/* ------------------------------------------------------------------ charts (writing task 1 visuals) */

const Series = z.strictObject({ name: short, values: z.array(z.number()).min(2).max(16) });

export const ChartSpec = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('line'), title: short, xLabel: short.optional(), yLabel: short.optional(), unit: z.string().max(20).optional(), categories: z.array(z.string().min(1).max(30)).min(3).max(16), series: z.array(Series).min(1).max(6) }),
  z.strictObject({ kind: z.literal('bar'), title: short, xLabel: short.optional(), yLabel: short.optional(), unit: z.string().max(20).optional(), categories: z.array(z.string().min(1).max(40)).min(2).max(12), series: z.array(Series).min(1).max(5), stacked: z.boolean().optional(), horizontal: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('pie'), title: short, unit: z.string().max(20).optional(), pies: z.array(z.strictObject({ title: short, slices: z.array(z.strictObject({ label: short, value: z.number().nonnegative() })).min(2).max(8) })).min(1).max(3) }),
  z.strictObject({ kind: z.literal('table'), title: short, columns: z.array(short).min(2).max(7), rows: z.array(z.array(z.union([z.string().max(60), z.number()])).min(2).max(7)).min(2).max(10) }),
  z.strictObject({ kind: z.literal('process'), title: short, layout: z.enum(['linear', 'cycle']), steps: z.array(z.strictObject({ label: short, detail: z.string().max(160).optional(), icon: z.enum(PROCESS_ICONS).optional() })).min(4).max(12) }),
  z.strictObject({ kind: z.literal('maps'), title: short, maps: z.array(z.strictObject({ caption: short, spec: MapSpec })).min(1).max(2) }),
]);
export type ChartSpec = z.infer<typeof ChartSpec>;

/* ------------------------------------------------------------------ writing */

export const EssayType = z.enum(ESSAY_TYPES);
export type EssayType = z.infer<typeof EssayType>;

const ModelBand = z.union([z.literal(8), z.literal(8.5), z.literal(9)]);
const ParagraphPlan = z.array(z.strictObject({ label: short, notes: line })).min(3).max(6);

export const WritingTask1 = z.strictObject({
  id: Slug,
  visualType: z.enum(VISUAL_TYPES),
  topic: Topic,
  /** Short card title, e.g. "Household energy use by source". */
  title: short,
  /** Full task rubric as shown to the candidate (including "Summarise the information ..."). */
  prompt: line,
  visuals: z.array(ChartSpec).min(1).max(2),
  plan: z.strictObject({ overview: line, keyFeatures: z.array(line).min(2).max(6), grouping: line }),
  /** Band 8-9 report, 160-230 words, paragraphs separated by a blank line. Every figure must match the visuals. */
  modelAnswer: text(600, 2200),
  modelBand: ModelBand,
  highlights: z.array(Highlight).min(4).max(10),
  tips: z.array(line).min(2).max(5),
});
export type WritingTask1 = z.infer<typeof WritingTask1>;
export const Task1Pack = z.strictObject({ kind: z.literal('writing-task1'), id: Slug, items: z.array(WritingTask1).min(1).max(20) });
export type Task1Pack = z.infer<typeof Task1Pack>;

export const WritingLetter = z.strictObject({
  id: Slug,
  tone: z.enum(['formal', 'semi-formal', 'informal']),
  purpose: z.enum(['complaint', 'request', 'apology', 'invitation', 'application', 'advice', 'thanks', 'explanation', 'suggestion', 'arrangement', 'information']),
  topic: Topic,
  title: short,
  /** The situation, e.g. "You recently bought a laptop online, but it arrived damaged." */
  situation: line,
  /** "Write a letter to ... In your letter:" line. */
  task: line,
  bullets: z.array(line).length(3),
  /** Opening line the candidate must use, e.g. "Dear Sir or Madam," */
  salutation: short,
  plan: ParagraphPlan,
  /** Band 8-9 letter, 160-220 words, paragraphs separated by a blank line, including salutation and sign-off. */
  modelAnswer: text(600, 2200),
  modelBand: ModelBand,
  highlights: z.array(Highlight).min(4).max(10),
  tips: z.array(line).min(2).max(5),
});
export type WritingLetter = z.infer<typeof WritingLetter>;
export const LetterPack = z.strictObject({ kind: z.literal('writing-letter'), id: Slug, items: z.array(WritingLetter).min(1).max(20) });
export type LetterPack = z.infer<typeof LetterPack>;

export const WritingTask2 = z.strictObject({
  id: Slug,
  essayType: EssayType,
  topic: Topic,
  title: short,
  /** Full original essay question including the instruction line ("To what extent do you agree or disagree?"). */
  prompt: line,
  /** Brainstorm: ideas grouped by side or sub-question. */
  ideas: z.array(z.strictObject({ heading: short, points: z.array(line).min(2).max(5) })).min(2).max(4),
  plan: z.strictObject({ position: line, paragraphs: ParagraphPlan }),
  /** Band 8-9 essay, 265-340 words, paragraphs separated by a blank line. */
  modelAnswer: text(1200, 3200),
  modelBand: ModelBand,
  highlights: z.array(Highlight).min(5).max(12),
  vocabulary: z.array(Term).min(5).max(12),
  /** Typical ways candidates lose marks on THIS question. */
  pitfalls: z.array(line).min(2).max(4),
  /**
   * A realistic band 6-6.5 answer to the same question, to set against the model: what holds it back, criterion by
   * criterion, with verbatim annotations (weaknesses carry a better version). Its text keeps the learner's slips.
   */
  band6: z.strictObject({
    band: z.union([z.literal(6), z.literal(6.5)]),
    text: text(800, 2600),
    comments: z.strictObject({ task: line, coherence: line, lexical: line, grammar: line }),
    annotations: z.array(z.strictObject({ quote: short, type: z.enum(['strength', 'weakness']), note: line, fix: line.optional() })).min(3).max(8),
  }).optional(),
});
export type WritingTask2 = z.infer<typeof WritingTask2>;
export const Task2Pack = z.strictObject({ kind: z.literal('writing-task2'), id: Slug, items: z.array(WritingTask2).min(1).max(20) });
export type Task2Pack = z.infer<typeof Task2Pack>;

export const BandSample = z.strictObject({
  id: Slug,
  task: z.enum(['task2', 'letter']),
  topic: Topic,
  title: short,
  prompt: text(20, 900),
  /** The same question answered at three levels, weakest first. */
  samples: z.array(z.strictObject({
    band: z.union([z.literal(5), z.literal(5.5), z.literal(6), z.literal(6.5), z.literal(7), z.literal(7.5), z.literal(8), z.literal(8.5)]),
    text: text(400, 3200),
    /** Examiner-style comment per criterion (Task Response / Achievement, Coherence & Cohesion, Lexical Resource, Grammar). */
    comments: z.strictObject({ task: line, coherence: line, lexical: line, grammar: line }),
    /** Exact quotes from `text` with a note; `fix` shows a better version for weaknesses. */
    annotations: z.array(z.strictObject({ quote: short, type: z.enum(['strength', 'weakness']), note: line, fix: line.optional() })).min(3).max(10),
  })).length(3),
  /** What changes between the levels: the lesson to take away. */
  takeaways: z.array(line).min(3).max(6),
});
export type BandSample = z.infer<typeof BandSample>;
export const BandSamplePack = z.strictObject({ kind: z.literal('band-samples'), id: Slug, items: z.array(BandSample).min(1).max(12) });
export type BandSamplePack = z.infer<typeof BandSamplePack>;

/* ------------------------------------------------------------------ speaking */

export const SpeakingPart1 = z.strictObject({
  id: Slug,
  /** Topic name shown on cards, e.g. "Hometown". */
  topic: short,
  /** `core` = the frames examiners nearly always open with (work/study, hometown, home); `general` = rotating everyday topics. */
  frame: z.enum(['core', 'general']),
  questions: z.array(z.strictObject({
    q: line,
    /** Natural band 7.5-8.5 answer, 35-75 words, spoken style. */
    sample: text(120, 700),
    tip: line.optional(),
  })).min(4).max(7),
  vocabulary: z.array(Term).min(4).max(10),
});
export type SpeakingPart1 = z.infer<typeof SpeakingPart1>;
export const Part1Pack = z.strictObject({ kind: z.literal('speaking-part1'), id: Slug, items: z.array(SpeakingPart1).min(1).max(30) });
export type Part1Pack = z.infer<typeof Part1Pack>;

export const CueCard = z.strictObject({
  id: Slug,
  category: z.enum(CUE_CATEGORIES),
  /** "Describe a ..." line. */
  title: short,
  /** The "You should say:" bullet points; the last one is the "and explain ..." point. */
  bullets: z.array(line).min(3).max(4),
  /** Example one-minute preparation notes (keywords only). */
  notes: z.array(short).min(4).max(10),
  /** Band 8 long turn, 200-290 words, spoken style, paragraphs separated by a blank line. */
  sample: text(900, 2800),
  highlights: z.array(Highlight).min(4).max(10),
  vocabulary: z.array(Term).min(4).max(10),
  /** One or two short rounding-off questions the examiner might ask after the talk. */
  followUps: z.array(line).min(1).max(2),
  /** Part 3 discussion linked to the card's theme. */
  part3: z.array(z.strictObject({ q: line, function: z.enum(P3_FUNCTIONS), sample: text(250, 1000) })).min(4).max(6),
});
export type CueCard = z.infer<typeof CueCard>;
export const CueCardPack = z.strictObject({ kind: z.literal('cue-cards'), id: Slug, items: z.array(CueCard).min(1).max(20) });
export type CueCardPack = z.infer<typeof CueCardPack>;

export const PronunciationPack = z.strictObject({
  kind: z.literal('pronunciation'),
  id: Slug,
  title: short,
  minimalPairs: z.array(z.strictObject({
    id: Slug,
    /** The two sounds in IPA, e.g. ["/ɪ/", "/iː/"]. */
    sounds: z.tuple([short, short]),
    title: short,
    /** How to physically make the difference. */
    tip: line,
    /** Who typically finds this hard (first-language groups), optional. */
    hardFor: z.string().max(160).optional(),
    pairs: z.array(z.tuple([short, short])).min(5).max(12),
    sentences: z.array(line).min(2).max(4),
  })).max(60).optional(),
  tongueTwisters: z.array(z.strictObject({ id: Slug, text: line, focus: short })).max(80).optional(),
  wordStress: z.array(z.strictObject({
    id: Slug,
    word: short,
    syllables: z.array(z.string().min(1).max(12)).min(2).max(7),
    /** Zero-based index of the stressed syllable. */
    stress: z.number().int().min(0).max(6),
    /** Part of speech, needed when the same spelling is stressed differently as noun and verb (record, present). */
    pos: z.enum(['noun', 'verb', 'adjective', 'adverb']).optional(),
    note: line.optional(),
  })).max(300).optional(),
  /** Sentences for intonation / chunking / sentence-stress practice. CAPITALS mark stressed words, " / " marks pauses. */
  shadowing: z.array(z.strictObject({ id: Slug, text: line, marked: line, focus: short })).max(80).optional(),
});
export type PronunciationPack = z.infer<typeof PronunciationPack>;

/* ------------------------------------------------------------------ guide, tips, plans */

export const Article = z.strictObject({
  id: Slug,
  section: z.enum(GUIDE_SECTIONS),
  title: short,
  summary: line,
  /** Reading time in minutes. */
  minutes: z.number().int().min(1).max(20),
  /** Markdown: ## headings, paragraphs, lists, tables, > call-outs. No H1. */
  body: text(600, 14000),
  keyPoints: z.array(line).min(3).max(7),
  /** Related question type, if the article teaches one. */
  questionType: QuestionType.optional(),
});
export type Article = z.infer<typeof Article>;
export const ArticlePack = z.strictObject({ kind: z.literal('articles'), id: Slug, items: z.array(Article).min(1).max(30) });
export type ArticlePack = z.infer<typeof ArticlePack>;

export const FaqItem = z.strictObject({ id: Slug, category: z.enum(['about', 'booking', 'format', 'scoring', 'listening', 'reading', 'writing', 'speaking', 'results', 'preparation']), q: line, a: text(20, 1200) });
export type FaqItem = z.infer<typeof FaqItem>;
export const FaqPack = z.strictObject({ kind: z.literal('faq'), id: Slug, items: z.array(FaqItem).min(5).max(150) });
export type FaqPack = z.infer<typeof FaqPack>;

export const MythItem = z.strictObject({ id: Slug, category: z.enum(['scoring', 'listening', 'reading', 'writing', 'speaking', 'preparation', 'test-day']), myth: line, truth: text(20, 900) });
export type MythItem = z.infer<typeof MythItem>;
export const MythPack = z.strictObject({ kind: z.literal('myths'), id: Slug, items: z.array(MythItem).min(5).max(100) });
export type MythPack = z.infer<typeof MythPack>;

export const TipItem = z.strictObject({ id: Slug, skill: z.enum(['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mindset']), text: text(20, 320) });
export type TipItem = z.infer<typeof TipItem>;
export const TipPack = z.strictObject({ kind: z.literal('tips'), id: Slug, items: z.array(TipItem).min(10).max(400) });
export type TipPack = z.infer<typeof TipPack>;

export const StudyPlan = z.strictObject({
  id: Slug,
  title: short,
  summary: line,
  /** Total length in days. */
  days: z.number().int().min(3).max(120),
  minutesPerDay: z.number().int().min(15).max(240),
  forWhom: line,
  /** Repeating structure: either every day listed (short plans) or week templates (long plans). */
  schedule: z.array(z.strictObject({
    /** e.g. "Day 1" or "Week 3". */
    label: short,
    focus: line,
    tasks: z.array(z.strictObject({
      skill: z.enum(PLAN_TASK_SKILLS),
      title: short,
      minutes: z.number().int().min(5).max(180),
      /** In-app route to open, e.g. "/reading" or "/grammar". Optional. */
      to: z.string().regex(/^\/[a-z0-9\-/]*$/).optional(),
    })).min(1).max(8),
  })).min(3).max(60),
});
export type StudyPlan = z.infer<typeof StudyPlan>;
export const StudyPlanPack = z.strictObject({ kind: z.literal('study-plans'), id: Slug, items: z.array(StudyPlan).min(1).max(12) });
export type StudyPlanPack = z.infer<typeof StudyPlanPack>;

/* ------------------------------------------------------------------ the file union */

export const ContentFile = z.discriminatedUnion('kind', [
  ReadingSet, ListeningSet, VocabDeck, ConfusedPack, SpellingPack, ParaphrasePack, GrammarLesson, MistakePack,
  Task1Pack, LetterPack, Task2Pack, BandSamplePack, Part1Pack, CueCardPack, PronunciationPack,
  ArticlePack, FaqPack, MythPack, TipPack, StudyPlanPack,
]);
export type ContentFile = z.infer<typeof ContentFile>;
export type ContentKind = ContentFile['kind'];

/** Folder (under src/content/data) that each kind lives in. */
export const KIND_FOLDER: Record<ContentKind, string> = {
  reading: 'reading',
  listening: 'listening',
  'vocab-deck': 'vocab',
  'confused-words': 'vocab',
  spelling: 'vocab',
  paraphrase: 'vocab',
  'grammar-lesson': 'grammar',
  mistakes: 'grammar',
  'writing-task1': 'writing',
  'writing-letter': 'writing',
  'writing-task2': 'writing',
  'band-samples': 'writing',
  'speaking-part1': 'speaking',
  'cue-cards': 'speaking',
  pronunciation: 'speaking',
  articles: 'guide',
  faq: 'guide',
  myths: 'guide',
  tips: 'guide',
  'study-plans': 'guide',
};
