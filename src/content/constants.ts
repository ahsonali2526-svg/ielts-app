/**
 * Runtime constants of the content model, kept free of zod so app code can import them without bundling the
 * schema library. App code: import these from '@/content' (or '@/content/constants'), never from './schema'.
 */

export const TOPICS = [
  'education', 'technology', 'environment', 'health', 'work', 'business', 'society', 'family', 'crime',
  'government', 'globalisation', 'media', 'culture', 'arts', 'travel', 'transport', 'cities', 'housing',
  'science', 'sport', 'food', 'language', 'history', 'nature', 'psychology', 'economy', 'energy', 'space',
  'communication', 'lifestyle',
] as const;

export const ACCENTS = ['british', 'australian', 'american', 'canadian', 'new-zealand', 'irish'] as const;

export const MAP_AREA_FILLS = ['park', 'water', 'sand', 'farmland', 'car-park', 'plaza', 'forest', 'garden', 'field', 'residential', 'industrial'] as const;

export const MAP_POINT_ICONS = [
  'tree', 'entrance', 'bridge', 'fountain', 'bus-stop', 'parking', 'gate', 'bench', 'statue', 'playground',
  'toilets', 'info', 'cafe', 'shop', 'dock', 'tower', 'tent', 'picnic',
] as const;

export const QUESTION_TYPES = [
  'multiple-choice', //            one answer from `choices` (A-D)
  'multiple-select', //            "Choose TWO letters": shared `options`, one item per mark, order-free
  'true-false-not-given', //       TRUE | FALSE | NOT GIVEN
  'yes-no-not-given', //           YES | NO | NOT GIVEN
  'matching-headings', //          items are paragraphs, shared `options` are headings (i, ii, iii, ...)
  'matching-information', //       which paragraph contains ...; shared `options` are paragraph letters
  'matching-features', //          statements matched to people / places / dates (shared `options`)
  'matching-sentence-endings', //  sentence beginnings matched to endings (shared `options`)
  'matching', //                   listening: generic matching against shared `options`
  'sentence-completion', //        each item prompt has one ____ gap; typed answer
  'summary-completion', //         gaps [[n]] inside `body`; typed answer, or choice when `options` (word bank) is given
  'note-completion', //            gaps [[n]] inside `body`
  'table-completion', //           gaps [[n]] inside a table `body`
  'flow-chart-completion', //      gaps [[n]] inside a flow `body`
  'form-completion', //            listening part 1 style form; gaps [[n]] inside `body`
  'diagram-labelling', //          gaps [[n]] inside `body` describing a diagram
  'map-labelling', //              `map` with lettered positions; items name the place, answer is the letter
  'short-answer', //               direct question, typed answer
] as const;

export const READING_TEXT_FORMATS = ['article', 'notice', 'advert', 'email', 'leaflet', 'timetable', 'guide', 'job-ad', 'policy', 'letter', 'review', 'instructions'] as const;

export const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'phrasal verb', 'idiom', 'collocation', 'linker', 'preposition'] as const;

export const VOCAB_CATEGORIES = ['topic', 'academic', 'collocations', 'phrasal-verbs', 'idioms', 'linking', 'task1-language', 'speaking-phrases'] as const;

export const GRAMMAR_CATEGORIES = ['tenses', 'sentence-structure', 'clauses', 'modals-conditionals', 'passive-reporting', 'nouns-articles', 'adjectives-adverbs', 'prepositions', 'cohesion', 'punctuation', 'word-formation', 'accuracy'] as const;

export const PROCESS_ICONS = [
  'leaf', 'seed', 'sprout', 'flower', 'tree', 'water', 'sun', 'cloud', 'rain', 'snow', 'fire', 'factory', 'truck',
  'ship', 'box', 'bottle', 'gear', 'filter', 'mix', 'cut', 'grind', 'heat', 'cool', 'dry', 'press', 'store', 'shop',
  'home', 'recycle', 'bin', 'egg', 'insect', 'fish', 'bird', 'person', 'power', 'pipe', 'tank', 'sort', 'pack', 'check',
] as const;

export const ESSAY_TYPES = ['opinion', 'discussion', 'advantages-disadvantages', 'problem-solution', 'two-part', 'positive-negative'] as const;

export const VISUAL_TYPES = ['line', 'bar', 'pie', 'table', 'mixed', 'process', 'map'] as const;

export const CUE_CATEGORIES = ['person', 'place', 'object', 'event', 'experience', 'activity', 'media', 'plan', 'skill', 'decision'] as const;

export const P3_FUNCTIONS = ['opinion', 'compare', 'explain', 'speculate', 'evaluate', 'suggest', 'predict'] as const;

export const GUIDE_SECTIONS = ['overview', 'listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'study', 'test-day'] as const;

export const PLAN_TASK_SKILLS = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'review', 'guide'] as const;
