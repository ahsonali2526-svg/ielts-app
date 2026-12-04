/**
 * The marking criteria for Writing and Speaking, with plain-English descriptors for bands 5 to 9 and a few yes/no
 * questions per criterion that nudge an honest self-assessment. Descriptors come from facts.json when it has them
 * (`criteria.writing[] / criteria.speaking[]`, each `{ id, name, bands: { "5": "..." } }`); anything missing falls
 * back to the built-in summaries below, so a partial or reshaped facts file never breaks the screen.
 */
import facts from '@/data/facts.json';
import { roundHalf } from '@/lib/scoring';
import type { WritingCriterion, WritingTaskKind } from './types';

export type SelfAssessKind = 'writing-task1' | 'writing-letter' | 'writing-task2' | 'speaking';
export type CriterionId = WritingCriterion | 'fluency' | 'pronunciation';
export type DescriptorBand = 5 | 6 | 7 | 8 | 9;
export const DESCRIPTOR_BANDS: readonly DescriptorBand[] = [5, 6, 7, 8, 9];

export interface HonestyCheck {
  id: string;
  text: string;
  /** Answering "No" usually limits this criterion to this band. */
  capIfNo: number;
}

export interface CriterionMeta {
  id: CriterionId;
  /** Official abbreviation: TA, TR, CC, LR, GRA, FC, P. */
  code: string;
  label: string;
  short: string;
  /** The question behind the criterion, in plain words. */
  question: string;
  bands: Record<DescriptorBand, string>;
  checks: HonestyCheck[];
  /** Practice steps to move up: `low` for a target of band 6 or below, `high` for band 7 and above. */
  tips: NextBandTips;
}

export interface NextBandTips {
  low: readonly [string, string];
  high: readonly [string, string];
}

/* ------------------------------------------------------------------ built-in own-words summaries */

type Bands = Record<DescriptorBand, string>;

const BUILT_IN: Record<string, Bands> = {
  TA1: {
    5: 'You describe the visual, but the main features get lost in detail, or figures are missing or wrong.',
    6: 'You cover the key features and try an overview, but some details are missing, wrong or not needed.',
    7: 'A clear overview of the main trends, with data grouped sensibly and supported by accurate figures.',
    8: 'Every key feature is well chosen, clearly presented and backed by the right figures.',
    9: 'The task is fully met: nothing important is missing and everything is accurate and relevant.',
  },
  TAL: {
    5: 'One bullet point is thin or unclear, the purpose is sometimes hard to see and the tone is uneven.',
    6: 'All three bullets are covered and the purpose is mostly clear, with small slips in tone.',
    7: 'A clear purpose from the start, every bullet covered well and a tone that suits the reader.',
    8: 'All bullets clearly presented and well extended, in a consistent, natural tone.',
    9: 'Every part of the task is fully met with a perfectly judged tone.',
  },
  TR: {
    5: 'You answer part of the question; your view is there but not developed, and ideas are thin or repeated.',
    6: 'You answer all parts, some better than others; your view is relevant but the ending may be unclear.',
    7: 'You answer every part with a clear view that runs through the essay; ideas are explained and supported.',
    8: 'A well-developed answer with a clear view; ideas are relevant, extended and supported.',
    9: 'The question is explored in depth, with a fully developed view and fully supported ideas.',
  },
  CC: {
    5: 'Some organisation, but ideas jump around; linking words are few or overused, and paragraphs are weak.',
    6: 'Easy enough to follow overall, but linking can feel mechanical and paragraphs are not always logical.',
    7: 'Logical and clear, with varied linking (including words like "this" and "such") and good paragraphs.',
    8: 'Very easy to follow; ideas are well sequenced and paragraphs are well judged.',
    9: 'So smooth that the linking goes unnoticed; paragraphing is skilful.',
  },
  LR: {
    5: 'A limited range: words repeat, some choices are wrong and spelling mistakes get in the way.',
    6: 'Enough vocabulary to be clear, though the range is narrow and some words are not quite right.',
    7: 'Some flexibility and precision, a few less common words and good collocations, with few errors.',
    8: 'A wide range used fluently and precisely, including less common words, with only occasional slips.',
    9: 'Wide, precise and natural vocabulary; mistakes are extremely rare.',
  },
  GRA: {
    5: 'Mostly simple sentences; complex ones are tried but usually have errors that cause some difficulty.',
    6: 'A mix of simple and complex sentences; the complex ones have errors, but meaning stays clear.',
    7: 'A variety of complex structures with good control; many sentences are completely error-free.',
    8: 'A wide range used flexibly; most sentences are error-free and punctuation is well managed.',
    9: 'Full control of a wide range of structures; errors are extremely rare.',
  },
  FC: {
    5: 'You keep going, but with repetition, self-correction or slow speech; longer answers break down.',
    6: 'You speak at length, but sometimes lose the thread through hesitation or repetition.',
    7: 'You speak at length without effort; a little hesitation, but ideas stay connected.',
    8: 'Fluent, with only rare repetition; any hesitation is about ideas, not words.',
    9: 'Completely fluent and coherent, with fully developed answers.',
  },
  LRS: {
    5: 'You can talk about familiar topics, but run short of words and paraphrasing does not always work.',
    6: 'Enough vocabulary to talk at length; some words are not quite right, but meaning is clear.',
    7: 'Flexible vocabulary on many topics, with some less common phrases and good paraphrasing.',
    8: 'A wide range used readily and precisely, including idiomatic language.',
    9: 'Total flexibility and precision on every topic.',
  },
  GRAS: {
    5: 'Basic sentences are fairly accurate, but complex ones are rare and nearly always contain errors.',
    6: 'A mix of short and complex sentences; complex ones often have errors, but you are understood.',
    7: 'A range of structures used flexibly; many sentences are error-free.',
    8: 'A wide range used flexibly; most sentences are error-free.',
    9: 'Precise and accurate throughout, apart from slips a native speaker might make.',
  },
  P: {
    5: 'Some of the strengths of band 6, but the listener sometimes has to work to understand you.',
    6: 'Generally easy to understand; some good stress and intonation, with occasional mispronounced words.',
    7: 'All the strengths of band 6 and some of band 8.',
    8: 'Easy to understand throughout, with natural rhythm, stress and intonation; accent has little effect.',
    9: 'Effortless to understand, with the full range of pronunciation features.',
  },
};

/* ------------------------------------------------------------------ how to move up a band */

const TIPS: Record<string, NextBandTips> = {
  TA1: {
    low: ['Write an overview sentence before any details: the two or three biggest trends or differences, with no numbers.', 'Pick the key features and back each one with a figure taken exactly from the visual.'],
    high: ['Group the data by trend, size or category instead of going through it item by item.', 'Compare figures directly, for example "roughly twice as many as" or "the only category to fall".'],
  },
  TAL: {
    low: ['Give each bullet point its own paragraph, and tick them off before you finish.', 'Say why you are writing in the first two sentences.'],
    high: ['Extend each bullet with the detail or reason the reader would need.', 'Choose the tone from the reader and keep it the same from greeting to sign-off.'],
  },
  TR: {
    low: ['Underline every part of the question and check that your plan answers each one.', 'Give your view in the introduction and repeat it, in other words, in the conclusion.'],
    high: ['Give each body paragraph one idea, then explain it with a reason and a specific example.', 'Cut general statements that could fit any essay, so every point is about this question.'],
  },
  CC: {
    low: ['Plan one main idea for each paragraph before you start writing.', 'Start fewer sentences with a linking word, and vary the ones you keep.'],
    high: ['Refer back with "this", "these" or "such" instead of repeating the same nouns.', 'Order your ideas so that each paragraph leads naturally into the next.'],
  },
  LR: {
    low: ['Check the spelling of the words you use most, and replace repeated words with a synonym or a pronoun.', 'Learn topic words as phrases, such as "heavy traffic" or "a growing demand", not as single words.'],
    high: ['Use a few precise, less common words that you are sure of, rather than many that you are not.', 'Replace vague words such as "thing", "good" and "big" with exact ones.'],
  },
  GRA: {
    low: ['Check articles, plurals and verb endings in every sentence before you finish.', 'Try one or two sentences with "which", "although" or "if", and keep them short enough to control.'],
    high: ['Mix your structures: relative clauses, conditionals and passives where they fit.', 'Read your answer through once only for grammar, aiming for most sentences to be error-free.'],
  },
  FC: {
    low: ['Answer, then add a reason and an example, so each Part 1 answer runs to two or three sentences.', 'When you need time to think, use a short phrase such as "Let me think" instead of going silent.'],
    high: ['Practise the long turn until you can talk for the full two minutes from your notes.', 'Link ideas with spoken markers such as "actually", "that said" and "which is why".'],
  },
  LRS: {
    low: ['When a word is missing, describe it another way and keep going.', 'Build a set of phrases for common Part 1 topics such as work, home and free time.'],
    high: ['Use a few natural, less common phrases, such as "a real eye-opener", where they fit.', 'Paraphrase the examiner\'s question instead of repeating its words.'],
  },
  GRAS: {
    low: ['Get the basics right: past forms for past events, and agreement such as "she doesn\'t".', 'Add one complex sentence to each answer with "because", "if" or "which".'],
    high: ['Use a range of tenses and structures, such as "I\'d have..." or "What I like most is...".', 'Listen back to your answers and note any error that comes up twice.'],
  },
  P: {
    low: ['Slow down a little and finish the ends of words clearly.', 'Practise minimal pairs and word stress in the pronunciation lab.'],
    high: ['Stress the important words in each sentence and let your voice rise and fall.', 'Shadow a model answer line by line, then compare your recording with it.'],
  },
};

const tipsFor = (key: string): NextBandTips => TIPS[key] as NextBandTips;

export interface NextBandStep {
  id: CriterionId;
  code: string;
  label: string;
  short: string;
  current: number;
  /** The next descriptor band up (band 5 for an answer below 5). */
  target: DescriptorBand;
  /** What the target band looks like. */
  descriptor: string;
  tips: readonly [string, string];
  /** The overall band if only this criterion moved up to its target, when that changes the overall band. */
  liftsTo: number | null;
}

/**
 * How to move up from a self-assessment: one step per criterion below band 9, the weakest first (ties keep the
 * official order). Each step names the next band's descriptor and two practice tips. Empty until every criterion
 * has a band.
 */
export function nextBandPlan(criteria: readonly CriterionMeta[], bands: Partial<Record<CriterionId, number>>): NextBandStep[] {
  const overall = selfAssessBand(bands, criteria);
  if (overall === null) return [];
  const steps: NextBandStep[] = [];
  criteria.forEach((c) => {
    const current = bands[c.id] as number;
    if (current >= 9) return;
    const target = Math.min(9, Math.max(5, Math.floor(current) + 1)) as DescriptorBand;
    const lifted = selfAssessBand({ ...bands, [c.id]: target }, criteria);
    steps.push({
      id: c.id, code: c.code, label: c.label, short: c.short, current, target,
      descriptor: c.bands[target],
      tips: target <= 6 ? c.tips.low : c.tips.high,
      liftsTo: lifted !== null && lifted > overall ? lifted : null,
    });
  });
  const order = new Map(criteria.map((c, i) => [c.id, i]));
  return steps.sort((a, b) => a.current - b.current || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
}

/* ------------------------------------------------------------------ facts.json (read defensively) */

function factsBands(group: 'writing' | 'speaking', id: string): Partial<Bands> {
  const out: Partial<Bands> = {};
  try {
    const root: unknown = facts;
    if (!root || typeof root !== 'object') return out;
    const criteria = (root as Record<string, unknown>).criteria;
    if (!criteria || typeof criteria !== 'object') return out;
    const list = (criteria as Record<string, unknown>)[group];
    if (!Array.isArray(list)) return out;
    const entry: unknown = list.find((x: unknown) => typeof x === 'object' && x !== null && (x as Record<string, unknown>).id === id);
    if (!entry || typeof entry !== 'object') return out;
    const bands = (entry as Record<string, unknown>).bands;
    if (!bands || typeof bands !== 'object') return out;
    for (const b of DESCRIPTOR_BANDS) {
      const text = (bands as Record<string, unknown>)[String(b)];
      if (typeof text === 'string' && text.trim()) out[b] = text.trim();
    }
  } catch {
    /* fall back to the built-in summaries */
  }
  return out;
}

function bandsFor(group: 'writing' | 'speaking', factsId: string, builtIn: string): Bands {
  const fromFacts = factsBands(group, factsId);
  const base = BUILT_IN[builtIn] as Bands;
  return { 5: fromFacts[5] ?? base[5], 6: fromFacts[6] ?? base[6], 7: fromFacts[7] ?? base[7], 8: fromFacts[8] ?? base[8], 9: fromFacts[9] ?? base[9] };
}

/* ------------------------------------------------------------------ criteria per kind */

const words = (n: number): HonestyCheck => ({ id: 'length', text: `Did you write at least ${n} words?`, capIfNo: 5 });

function writingCriteria(kind: Exclude<SelfAssessKind, 'speaking'>): CriterionMeta[] {
  const task: CriterionMeta =
    kind === 'writing-task2'
      ? {
          id: 'task', code: 'TR', label: 'Task Response', short: 'Task', question: 'Did you answer the whole question with a clear view?',
          bands: bandsFor('writing', 'TR', 'TR'), tips: tipsFor('TR'),
          checks: [
            { id: 'parts', text: 'Did you answer every part of the question?', capIfNo: 5 },
            { id: 'position', text: 'Is your view clear in the introduction and the same in the conclusion?', capIfNo: 6 },
            { id: 'support', text: 'Does each body paragraph explain its idea with a reason and an example?', capIfNo: 6 },
            words(250),
          ],
        }
      : kind === 'writing-letter'
        ? {
            id: 'task', code: 'TA', label: 'Task Achievement', short: 'Task', question: 'Did the letter do everything the task asked?',
            bands: bandsFor('writing', 'TA', 'TAL'), tips: tipsFor('TAL'),
            checks: [
              { id: 'bullets', text: 'Did you cover all three bullet points?', capIfNo: 4 },
              { id: 'purpose', text: 'Is your reason for writing clear in the first sentence or two?', capIfNo: 6 },
              { id: 'tone', text: 'Does the tone suit the reader from start to finish?', capIfNo: 6 },
              words(150),
            ],
          }
        : {
            id: 'task', code: 'TA', label: 'Task Achievement', short: 'Task', question: 'Did the report pick out and describe the key features?',
            bands: bandsFor('writing', 'TA', 'TA1'), tips: tipsFor('TA1'),
            checks: [
              { id: 'overview', text: 'Is there a clear overview of the main trends or differences?', capIfNo: 6 },
              { id: 'figures', text: 'Are the main points supported by accurate figures?', capIfNo: 6 },
              { id: 'opinion', text: 'Did you leave out opinions and reasons that are not in the visual?', capIfNo: 6 },
              words(150),
            ],
          };
  return [
    task,
    {
      id: 'coherence', code: 'CC', label: 'Coherence and Cohesion', short: 'Coherence', question: 'Is it easy to follow from start to finish?',
      bands: bandsFor('writing', 'CC', 'CC'), tips: tipsFor('CC'),
      checks: [
        { id: 'paragraphs', text: 'Does each paragraph have one clear main idea?', capIfNo: 6 },
        { id: 'follow', text: 'Could a reader follow your ideas without re-reading?', capIfNo: 5 },
        { id: 'linkers', text: 'Are your linking words varied, and not at the start of every sentence?', capIfNo: 6 },
        { id: 'reference', text: 'Did you use words like "this", "these" or "such" to refer back?', capIfNo: 6 },
      ],
    },
    {
      id: 'lexical', code: 'LR', label: 'Lexical Resource', short: 'Vocabulary', question: 'How wide and precise is your vocabulary?',
      bands: bandsFor('writing', 'LR', 'LR'), tips: tipsFor('LR'),
      checks: [
        { id: 'repeat', text: 'Did you avoid repeating the same words again and again?', capIfNo: 5 },
        { id: 'stock', text: 'Did you avoid memorised phrases such as "every coin has two sides"?', capIfNo: 6 },
        { id: 'sure', text: 'Are you sure of the spelling and meaning of every word you used?', capIfNo: 6 },
        { id: 'precise', text: 'Did you use a few less common words or collocations correctly?', capIfNo: 6 },
      ],
    },
    {
      id: 'grammar', code: 'GRA', label: 'Grammatical Range and Accuracy', short: 'Grammar', question: 'How varied and accurate are your sentences?',
      bands: bandsFor('writing', 'GRA', 'GRA'), tips: tipsFor('GRA'),
      checks: [
        { id: 'mix', text: 'Did you use a mix of simple and complex sentences?', capIfNo: 5 },
        { id: 'error-free', text: 'Are most of your sentences completely free of errors?', capIfNo: 6 },
        { id: 'basics', text: 'Did you check articles, plurals and verb endings?', capIfNo: 6 },
        { id: 'punctuation', text: 'Is your punctuation correct, with no run-on sentences?', capIfNo: 6 },
      ],
    },
  ];
}

function speakingCriteria(): CriterionMeta[] {
  return [
    {
      id: 'fluency', code: 'FC', label: 'Fluency and Coherence', short: 'Fluency', question: 'Did you keep talking smoothly and make sense?',
      bands: bandsFor('speaking', 'FC', 'FC'), tips: tipsFor('FC'),
      checks: [
        { id: 'flow', text: 'Did you keep talking without long pauses to search for words?', capIfNo: 6 },
        { id: 'extend', text: 'Did you give full answers with reasons and examples, not one-liners?', capIfNo: 5 },
        { id: 'markers', text: 'Did you connect ideas naturally ("actually", "on the other hand")?', capIfNo: 6 },
      ],
    },
    {
      id: 'lexical', code: 'LR', label: 'Lexical Resource', short: 'Vocabulary', question: 'Did you have the words you needed?',
      bands: bandsFor('speaking', 'LR', 'LRS'), tips: tipsFor('LRS'),
      checks: [
        { id: 'words', text: 'Did you find words for everything you wanted to say?', capIfNo: 6 },
        { id: 'paraphrase', text: 'When a word was missing, did you explain it another way?', capIfNo: 5 },
        { id: 'idiom', text: 'Did you use some less common or idiomatic phrases?', capIfNo: 6 },
      ],
    },
    {
      id: 'grammar', code: 'GRA', label: 'Grammatical Range and Accuracy', short: 'Grammar', question: 'How varied and accurate were your sentences?',
      bands: bandsFor('speaking', 'GRA', 'GRAS'), tips: tipsFor('GRAS'),
      checks: [
        { id: 'complex', text: 'Did you use some complex sentences ("if", "because", "which")?', capIfNo: 5 },
        { id: 'error-free', text: 'Were most of your sentences free of errors?', capIfNo: 6 },
        { id: 'tenses', text: 'Did you use past, present and future forms correctly?', capIfNo: 6 },
      ],
    },
    {
      id: 'pronunciation', code: 'P', label: 'Pronunciation', short: 'Pronunciation', question: 'How easy were you to understand?',
      bands: bandsFor('speaking', 'P', 'P'), tips: tipsFor('P'),
      checks: [
        { id: 'clear', text: 'Would a listener understand you without effort?', capIfNo: 5 },
        { id: 'stress', text: 'Did you stress the important words?', capIfNo: 6 },
        { id: 'intonation', text: 'Did your voice rise and fall naturally, rather than staying flat?', capIfNo: 6 },
        { id: 'sounds', text: 'Were individual sounds clear, with few mispronounced words?', capIfNo: 6 },
      ],
    },
  ];
}

export function criteriaFor(kind: SelfAssessKind): CriterionMeta[] {
  return kind === 'speaking' ? speakingCriteria() : writingCriteria(kind);
}

/** Display name of a writing criterion for a task ("Task Achievement" for Task 1 and letters, "Task Response" for Task 2). */
export function writingCriterionLabel(criterion: WritingCriterion, task: WritingTaskKind): string {
  if (criterion === 'task') return task === 'task2' ? 'Task Response' : 'Task Achievement';
  return { coherence: 'Coherence and Cohesion', lexical: 'Lexical Resource', grammar: 'Grammatical Range and Accuracy' }[criterion];
}

export function writingCriterionCode(criterion: WritingCriterion, task: WritingTaskKind): string {
  if (criterion === 'task') return task === 'task2' ? 'TR' : 'TA';
  return { coherence: 'CC', lexical: 'LR', grammar: 'GRA' }[criterion];
}

/** Mean of the chosen criterion bands, rounded to the nearest half band. Null until every criterion has a band. */
export function selfAssessBand(bands: Partial<Record<CriterionId, number>>, criteria: readonly CriterionMeta[]): number | null {
  const values = criteria.map((c) => bands[c.id]);
  if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const sum = (values as number[]).reduce((a, b) => a + b, 0);
  return roundHalf(sum / values.length);
}

/** The lowest cap among the honesty questions answered "No" (null when none applies). */
export function honestyCap(criterion: CriterionMeta, answers: Readonly<Record<string, boolean | undefined>>): { cap: number; check: HonestyCheck } | null {
  let best: { cap: number; check: HonestyCheck } | null = null;
  for (const check of criterion.checks) {
    if (answers[`${criterion.id}.${check.id}`] === false && (!best || check.capIfNo < best.cap)) best = { cap: check.capIfNo, check };
  }
  return best;
}
