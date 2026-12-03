/** Display labels for the writing content model (visual types, letter tones and purposes, essay types, topics). */
import type { WritingTaskKind } from '@/engine/writing';

/** Sentence-case a slug: "car-park" -> "Car park". */
export function humanise(slug: string): string {
  const text = slug.replace(/-/g, ' ').trim();
  return text ? `${text[0]?.toUpperCase() ?? ''}${text.slice(1)}` : '';
}

export const VISUAL_ORDER = ['line', 'bar', 'pie', 'table', 'mixed', 'process', 'map'] as const;
const VISUAL_LABELS: Record<string, string> = {
  line: 'Line graph', bar: 'Bar chart', pie: 'Pie chart', table: 'Table', mixed: 'Mixed charts', process: 'Process', map: 'Maps',
};
export const visualLabel = (v: string): string => VISUAL_LABELS[v] ?? humanise(v);

export const TONE_ORDER = ['formal', 'semi-formal', 'informal'] as const;
const TONE_LABELS: Record<string, string> = { formal: 'Formal', 'semi-formal': 'Semi-formal', informal: 'Informal' };
export const toneLabel = (t: string): string => TONE_LABELS[t] ?? humanise(t);

export const PURPOSE_ORDER = [
  'complaint', 'request', 'apology', 'invitation', 'application', 'advice', 'thanks', 'explanation', 'suggestion', 'arrangement', 'information',
] as const;
export const purposeLabel = (p: string): string => humanise(p);

export const ESSAY_ORDER = ['opinion', 'discussion', 'advantages-disadvantages', 'problem-solution', 'two-part', 'positive-negative'] as const;
const ESSAY_LABELS: Record<string, string> = {
  opinion: 'Opinion', discussion: 'Discussion', 'advantages-disadvantages': 'Advantages and disadvantages',
  'problem-solution': 'Problem and solution', 'two-part': 'Two-part question', 'positive-negative': 'Positive or negative',
};
/** Chip-sized names (the long ones do not fit a phone chip row). */
const ESSAY_SHORT: Record<string, string> = {
  opinion: 'Opinion', discussion: 'Discussion', 'advantages-disadvantages': 'Pros and cons',
  'problem-solution': 'Problem and solution', 'two-part': 'Two-part', 'positive-negative': 'Positive or negative',
};
export const essayLabel = (e: string): string => ESSAY_LABELS[e] ?? humanise(e);
export const essayShort = (e: string): string => ESSAY_SHORT[e] ?? humanise(e);

export const topicLabel = (t: string): string => humanise(t);

export interface TaskMeta {
  /** Short name: "Task 1", "Letter", "Task 2". */
  label: string;
  /** Which part of the test: "Academic Task 1". */
  long: string;
  minutes: number;
  minWords: number;
  /** Route segment under /writing. */
  segment: 'task1' | 'letter' | 'task2';
  /** Hub tab that lists this kind. */
  tab: 'task1' | 'letters' | 'task2';
}

export const TASK_META: Record<WritingTaskKind, TaskMeta> = {
  task1: { label: 'Task 1', long: 'Academic Task 1', minutes: 20, minWords: 150, segment: 'task1', tab: 'task1' },
  letter: { label: 'Letter', long: 'General Training Task 1', minutes: 20, minWords: 150, segment: 'letter', tab: 'letters' },
  task2: { label: 'Task 2', long: 'Task 2 essay', minutes: 40, minWords: 250, segment: 'task2', tab: 'task2' },
};

export const taskRoute = (kind: WritingTaskKind, id: string): string => `/writing/${TASK_META[kind].segment}/${encodeURIComponent(id)}`;
export const sampleRoute = (id: string): string => `/writing/samples/${encodeURIComponent(id)}`;
export const hubRoute = (tab: string): string => `/writing?tab=${tab}`;
