/** Names and one-line strategy tips for every question type, plus a per-type summary for result screens. */
import { QUESTION_TYPES, type QuestionType } from '@/content';
import type { MarkResult } from './types';

export interface QuestionTypeMeta {
  /** Full name, e.g. "True / False / Not Given". */
  label: string;
  /** Compact name for chips and charts, e.g. "T/F/NG". */
  short: string;
  /** One friendly strategy tip. */
  tip: string;
}

export const QUESTION_TYPE_META: Record<QuestionType, QuestionTypeMeta> = {
  'multiple-choice': {
    label: 'Multiple choice',
    short: 'Multiple choice',
    tip: 'Find the part of the text that answers the question first, then rule out each wrong option for a clear reason.',
  },
  'multiple-select': {
    label: 'Choose more than one',
    short: 'Multi-select',
    tip: 'Each correct letter earns a mark on its own, in any order. Check every option against the text, not only the first that fits.',
  },
  'true-false-not-given': {
    label: 'True / False / Not Given',
    short: 'T/F/NG',
    tip: 'False means the text says the opposite. Not Given means it never says either way, even if it sounds likely.',
  },
  'yes-no-not-given': {
    label: 'Yes / No / Not Given',
    short: 'Y/N/NG',
    tip: "These test the writer's views, not facts. Look for opinion words such as 'should', 'surely' and 'unfortunately'.",
  },
  'matching-headings': {
    label: 'Matching headings',
    short: 'Headings',
    tip: 'Read the first and last sentences of each paragraph, then choose the heading for the whole paragraph, not one detail.',
  },
  'matching-information': {
    label: 'Matching information',
    short: 'Information',
    tip: 'You are looking for a kind of detail (an example, a reason, a date). Paragraphs can be used more than once or not at all.',
  },
  'matching-features': {
    label: 'Matching features',
    short: 'Features',
    tip: 'Circle every name in the text first. Then match each statement by its meaning, since the wording will be paraphrased.',
  },
  'matching-sentence-endings': {
    label: 'Matching sentence endings',
    short: 'Endings',
    tip: 'The finished sentence must be grammatical and true to the text. Grammar alone often rules out half the endings.',
  },
  matching: {
    label: 'Matching',
    short: 'Matching',
    tip: 'Read the options before the audio starts. Speakers often mention an option and then reject it, so listen to the end.',
  },
  'sentence-completion': {
    label: 'Sentence completion',
    short: 'Sentences',
    tip: 'Predict the kind of word that fits the gap (noun, number, adjective), and copy the spelling exactly from the text.',
  },
  'summary-completion': {
    label: 'Summary completion',
    short: 'Summary',
    tip: 'The summary follows one part of the text. Find where it starts, then check that each word fits the grammar of the gap.',
  },
  'note-completion': {
    label: 'Note completion',
    short: 'Notes',
    tip: 'Use the headings to keep your place. Answers come in order, and plurals matter.',
  },
  'table-completion': {
    label: 'Table completion',
    short: 'Table',
    tip: 'Read across the row and down the column to see what kind of answer each gap needs before you look for it.',
  },
  'flow-chart-completion': {
    label: 'Flow-chart completion',
    short: 'Flow chart',
    tip: 'The steps follow the order of a process. Look for sequence words such as first, then, after and finally.',
  },
  'form-completion': {
    label: 'Form completion',
    short: 'Form',
    tip: 'Expect names spelt aloud, numbers, dates and prices. Speakers often correct themselves, so write the final version.',
  },
  'diagram-labelling': {
    label: 'Diagram labelling',
    short: 'Diagram',
    tip: 'Find the paragraph that describes the object, then follow its parts in order as you label them.',
  },
  'map-labelling': {
    label: 'Map labelling',
    short: 'Map',
    tip: 'Find the starting point first and follow the directions with your eyes. Listen for left, right, opposite and next to.',
  },
  'short-answer': {
    label: 'Short answer',
    short: 'Short answer',
    tip: 'The question words tell you what to look for (who, when, how many). Keep within the word limit.',
  },
};

export interface TypeSummary {
  type: QuestionType;
  label: string;
  short: string;
  correct: number;
  total: number;
  /** 0..1 */
  pct: number;
}

/** One row per question type in the result, in the standard type order. Weakest first when `sort` is 'weakest'. */
export function summarizeByType(result: MarkResult, sort: 'order' | 'weakest' = 'order'): TypeSummary[] {
  const rows = QUESTION_TYPES.flatMap((type) => {
    const tally = result.byType[type];
    if (!tally || tally.total === 0) return [];
    const meta = QUESTION_TYPE_META[type];
    return [{ type, label: meta.label, short: meta.short, correct: tally.correct, total: tally.total, pct: tally.correct / tally.total }];
  });
  if (sort === 'weakest') rows.sort((a, b) => a.pct - b.pct || b.total - a.total);
  return rows;
}
