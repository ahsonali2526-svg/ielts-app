/**
 * Our own planning guidance for each kind of task: a paragraph structure with word targets, questions to think
 * about before writing, and the guide article that goes deeper. Structures follow docs/research/writing.md.
 */
import { manifest } from '@/content';
import type { WritingTaskKind } from '@/engine/writing';

export interface StructureStep {
  label: string;
  what: string;
  /** Rough word target, e.g. "40-50". */
  words?: string;
}

const DATA_STRUCTURE: StructureStep[] = [
  { label: 'Introduction', what: 'Say what the visual shows, where and when, in your own words.', words: '20-30' },
  { label: 'Overview', what: 'Two or three main features: the big picture, with no small figures.', words: '30-40' },
  { label: 'Details 1', what: 'The first group of key features, with figures and comparisons.', words: '50-60' },
  { label: 'Details 2', what: 'The second group, again with figures that support your overview.', words: '50-60' },
];
const PROCESS_STRUCTURE: StructureStep[] = [
  { label: 'Introduction', what: 'Say what the diagram shows in your own words.', words: '20-30' },
  { label: 'Overview', what: 'How many stages there are, where the process starts and where it ends.', words: '30-40' },
  { label: 'Stages 1', what: 'The first half in order. The passive and sequencers ("after this", "once") help.', words: '50-60' },
  { label: 'Stages 2', what: 'The rest of the stages through to the final product or the start of the next cycle.', words: '50-60' },
];
const MAP_STRUCTURE: StructureStep[] = [
  { label: 'Introduction', what: 'Say what the maps show, the place and the years.', words: '20-30' },
  { label: 'Overview', what: 'The biggest changes overall, such as more housing or less green space.', words: '30-40' },
  { label: 'Details 1', what: 'Changes in one area (or on one map), with clear location language.', words: '50-60' },
  { label: 'Details 2', what: 'Changes in the other area, plus anything that stayed the same.', words: '50-60' },
];

const ESSAY_STRUCTURES: Record<string, StructureStep[]> = {
  opinion: [
    { label: 'Introduction', what: 'Paraphrase the statement, then say how far you agree.', words: '40-50' },
    { label: 'Body 1', what: 'Your main reason, explained and backed by an example.', words: '90-110' },
    { label: 'Body 2', what: 'A second reason, or the other side and why you are not convinced.', words: '90-110' },
    { label: 'Conclusion', what: 'Restate your position and the main reasons. No new ideas.', words: '30-40' },
  ],
  discussion: [
    { label: 'Introduction', what: 'Name both views and give your own opinion.', words: '40-50' },
    { label: 'Body 1', what: 'The first view and why people hold it.', words: '90-110' },
    { label: 'Body 2', what: 'The second view, and why you lean towards it (or not).', words: '90-110' },
    { label: 'Conclusion', what: 'Sum up both sides and repeat your opinion clearly.', words: '30-40' },
  ],
  'advantages-disadvantages': [
    { label: 'Introduction', what: 'Paraphrase the topic. If asked which side is stronger, say so now.', words: '40-50' },
    { label: 'Body 1', what: 'The main advantages, each developed with an example.', words: '90-110' },
    { label: 'Body 2', what: 'The main disadvantages, developed in the same way.', words: '90-110' },
    { label: 'Conclusion', what: 'Weigh them up and give your verdict if the question asks for one.', words: '30-40' },
  ],
  'problem-solution': [
    { label: 'Introduction', what: 'Paraphrase the issue and say what the essay will cover.', words: '40-50' },
    { label: 'Body 1', what: 'The main problems (or causes), explained with examples.', words: '90-110' },
    { label: 'Body 2', what: 'Solutions that match the problems you named.', words: '90-110' },
    { label: 'Conclusion', what: 'Sum up the problems and the most effective solution.', words: '30-40' },
  ],
  'two-part': [
    { label: 'Introduction', what: 'Paraphrase the topic and answer both questions briefly.', words: '40-50' },
    { label: 'Body 1', what: 'A full answer to the first question.', words: '90-110' },
    { label: 'Body 2', what: 'A full answer to the second question.', words: '90-110' },
    { label: 'Conclusion', what: 'Repeat both answers in fresh words.', words: '30-40' },
  ],
  'positive-negative': [
    { label: 'Introduction', what: 'Paraphrase the trend and say whether it is mainly positive or negative.', words: '40-50' },
    { label: 'Body 1', what: 'The side you support, developed with an example.', words: '90-110' },
    { label: 'Body 2', what: 'The other side, and why it matters less.', words: '90-110' },
    { label: 'Conclusion', what: 'Restate your judgement and the main reason for it.', words: '30-40' },
  ],
};

const LETTER_STRUCTURE: StructureStep[] = [
  { label: 'Greeting', what: 'Use the opening line the task gives you.' },
  { label: 'Opening', what: 'Say why you are writing in the first sentence or two.', words: '20-30' },
  { label: 'Bullet 1', what: 'Cover the first point with a detail or a reason.', words: '35-45' },
  { label: 'Bullet 2', what: 'Cover the second point in the same way.', words: '35-45' },
  { label: 'Bullet 3', what: 'Cover the third point. Check whether it asks for two things.', words: '35-45' },
  { label: 'Closing', what: 'Say what you hope will happen next, then sign off with your name.', words: '10-20' },
];

export function structureFor(kind: WritingTaskKind, type?: string): StructureStep[] {
  if (kind === 'letter') return LETTER_STRUCTURE;
  if (kind === 'task2') return ESSAY_STRUCTURES[type ?? ''] ?? ESSAY_STRUCTURES.opinion ?? [];
  if (type === 'process') return PROCESS_STRUCTURE;
  if (type === 'map') return MAP_STRUCTURE;
  return DATA_STRUCTURE;
}

export interface ToneGuide {
  greeting: string;
  signOff: string;
  name: string;
  contractions: string;
}

/** Register conventions per tone (a teaching convention; examiners mark consistency and fit to the reader). */
export const TONE_GUIDE: Record<string, ToneGuide> = {
  formal: { greeting: 'Dear Sir or Madam,', signOff: 'Yours faithfully,', name: 'Full name', contractions: 'Avoid them' },
  'semi-formal': { greeting: 'Dear Mr Patel,', signOff: 'Yours sincerely, or Kind regards,', name: 'Full name', contractions: 'A few are fine' },
  informal: { greeting: 'Dear Sam,', signOff: 'Best wishes, or Take care,', name: 'First name', contractions: 'Natural' },
};

const ESSAY_QUESTION: Record<string, string> = {
  opinion: 'How far do you agree: completely, mostly or only partly? Decide before you write.',
  discussion: 'What are the two views, and which one do you lean towards?',
  'advantages-disadvantages': 'What are the biggest advantage and the biggest disadvantage? Does the question ask which is stronger?',
  'problem-solution': 'What are the two main problems (or causes), and which solution fits each one?',
  'two-part': 'What are the two questions? Plan an answer to each, roughly equal in length.',
  'positive-negative': 'Is this mainly a good or a bad development for most people? Why?',
};

/** Questions to think about before opening any hints. */
export function thinkFirst(kind: WritingTaskKind, type?: string): string[] {
  if (kind === 'letter') {
    return [
      'Who are you writing to, and how well do you know them?',
      'Which tone fits that reader: formal, semi-formal or informal?',
      'What one or two details can you add to each bullet point?',
      'What do you want the reader to do after reading your letter?',
    ];
  }
  if (kind === 'task2') {
    return [
      'What exactly is the question asking? Find the key words and any limits such as "completely" or "always".',
      ESSAY_QUESTION[type ?? ''] ?? ESSAY_QUESTION.opinion ?? '',
      'Which two main ideas will you develop, and what example supports each one?',
    ];
  }
  if (type === 'process') {
    return ['How many stages are there, and where does the process start and end?', 'Is it a natural cycle or a man-made process?', 'Where is the natural break for two paragraphs of stages?'];
  }
  if (type === 'map') {
    return ['What are the most obvious changes between the maps?', 'What stayed the same?', 'Will you group the details by area or by time?'];
  }
  return [
    'What does the visual show, and over what period or in which places?',
    'What is the single most striking feature?',
    'Which two or three features belong in the overview?',
    'How could you split the details into two paragraphs?',
  ];
}

/** The guide article that goes deeper on this kind of task (only when it exists in the content bank). */
export function guideArticleFor(kind: WritingTaskKind, type?: string): { id: string; title: string } | null {
  const wanted = kind === 'letter'
    ? ['writing-letters']
    : kind === 'task2'
      ? ['writing-essay-types', 'writing-task2-structure']
      : type === 'process' || type === 'map'
        ? ['writing-task1-process-maps', 'writing-task1-overview']
        : ['writing-task1-overview', 'writing-task1-data'];
  for (const id of wanted) {
    const article = manifest.articles.find((a) => a.id === id);
    if (article) return { id: article.id, title: article.title };
  }
  return null;
}

/** Route of the "how Writing is marked" guide: the writing overview article, else the guide home. */
export function markingGuideRoute(): string {
  const article = manifest.articles.find((a) => a.id === 'writing-overview') ?? manifest.articles.find((a) => a.section === 'writing');
  return article ? `/guide/article/${encodeURIComponent(article.id)}` : '/guide';
}
