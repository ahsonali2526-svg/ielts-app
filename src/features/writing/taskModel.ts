/**
 * One shape for the three task kinds (Academic Task 1, General Training letters, Task 2), so the task screen and
 * its steps can stay shared: loading, plan hints revealed one by one, tips, analyser options and labels.
 */
import { loadLetter, loadTask1, loadTask2, manifest, type WritingLetter, type WritingTask1, type WritingTask2 } from '@/content';
import type { AnalyzeOptions, SelfAssessKind, WritingTaskKind } from '@/engine/writing';
import { essayLabel, purposeLabel, TASK_META, toneLabel, visualLabel } from './labels';

export type LoadedTask =
  | { kind: 'task1'; item: WritingTask1 }
  | { kind: 'letter'; item: WritingLetter }
  | { kind: 'task2'; item: WritingTask2 };

export async function loadTask(kind: WritingTaskKind, id: string): Promise<LoadedTask> {
  if (kind === 'task1') return { kind, item: await loadTask1(id) };
  if (kind === 'letter') return { kind, item: await loadLetter(id) };
  return { kind, item: await loadTask2(id) };
}

/** The manifest list a task kind belongs to (for "next task" and counts). */
export function listFor(kind: WritingTaskKind): readonly { id: string; title: string }[] {
  return kind === 'task1' ? manifest.task1 : kind === 'letter' ? manifest.letters : manifest.task2;
}

/** The visual type (Task 1) or essay type (Task 2) that picks a structure and guide. */
export function subtypeOf(t: LoadedTask): string | undefined {
  return t.kind === 'task1' ? t.item.visualType : t.kind === 'task2' ? t.item.essayType : t.item.tone;
}

/** "Task 1 · Bar chart", "Letter · Formal complaint", "Task 2 · Opinion". */
export function eyebrowFor(t: LoadedTask): string {
  if (t.kind === 'task1') return `Task 1 · ${visualLabel(t.item.visualType)}`;
  if (t.kind === 'letter') return `Letter · ${toneLabel(t.item.tone)} ${purposeLabel(t.item.purpose).toLowerCase()}`;
  return `Task 2 · ${essayLabel(t.item.essayType)}`;
}

/** The question as one string (for the analyser's "copied from the question" check). */
export function promptTextOf(t: LoadedTask): string {
  return t.kind === 'letter' ? [t.item.situation, t.item.task, ...t.item.bullets].join('\n') : t.item.prompt;
}

export function analyzeOptionsOf(t: LoadedTask): AnalyzeOptions {
  if (t.kind === 'letter') return { prompt: promptTextOf(t), tone: t.item.tone };
  if (t.kind === 'task2') return { prompt: t.item.prompt, essayType: t.item.essayType };
  return { prompt: t.item.prompt };
}

export const selfAssessKindOf = (kind: WritingTaskKind): Exclude<SelfAssessKind, 'speaking'> =>
  kind === 'task1' ? 'writing-task1' : kind === 'letter' ? 'writing-letter' : 'writing-task2';

export interface HintPoint {
  label?: string;
  text: string;
}

export interface Hint {
  id: string;
  title: string;
  body?: string;
  points?: HintPoint[];
}

/** Plan hints in the order they are revealed: easiest nudge first, full plan last. */
export function hintsFor(t: LoadedTask): Hint[] {
  if (t.kind === 'task1') {
    const { plan } = t.item;
    return [
      { id: 'overview', title: 'The big picture', body: plan.overview },
      ...plan.keyFeatures.map((text, i) => ({ id: `feature-${i}`, title: `Key feature ${i + 1}`, body: text })),
      { id: 'grouping', title: 'How to group the details', body: plan.grouping },
    ];
  }
  if (t.kind === 'letter') {
    return t.item.plan.map((p, i) => ({ id: `para-${i}`, title: p.label, body: p.notes }));
  }
  const { ideas, plan } = t.item;
  return [
    ...ideas.map((g, i) => ({ id: `ideas-${i}`, title: g.heading, points: g.points.map((text) => ({ text })) })),
    { id: 'position', title: 'A position you could take', body: plan.position },
    { id: 'plan', title: 'A paragraph plan', points: plan.paragraphs.map((p) => ({ label: p.label, text: p.notes })) },
  ];
}

export interface TipList {
  title: string;
  items: readonly string[];
}

/** Task tips (Task 1, letters) or the typical ways to lose marks (Task 2). */
export function tipsFor(t: LoadedTask): TipList {
  if (t.kind === 'task2') return { title: 'Where people lose marks', items: t.item.pitfalls };
  return { title: t.kind === 'letter' ? 'Tips for this letter' : 'Tips for this task', items: t.item.tips };
}

export const minutesFor = (kind: WritingTaskKind): number => TASK_META[kind].minutes;
export const minWordsFor = (kind: WritingTaskKind): number => TASK_META[kind].minWords;
