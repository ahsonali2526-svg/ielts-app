/**
 * Loading what one mock test needs from the content bank, and turning it into the machine's plan. Only the
 * sections being sat are loaded, so a Reading-only sitting never downloads the listening scripts.
 */
import {
  loadCueCard, loadLetter, loadListening, loadPart1, loadReading, loadTask1, loadTask2, manifest,
  type CueCard, type ListeningSet, type MockTestEntry, type ReadingSet, type SpeakingPart1, type WritingLetter,
  type WritingTask1, type WritingTask2,
} from '@/content';
import type { Module } from '@/store';
import { PART1_PER_TOPIC, type Scope, type SectionId } from './logic/constants';
import { sectionsFor, type MockPlan } from './logic/plan';

export type Task1Content = { kind: 'task1'; item: WritingTask1 } | { kind: 'letter'; item: WritingLetter };

export interface Part1Question {
  topic: string;
  /** Position of the topic (0-2), for "Topic 2 of 3". */
  topicIndex: number;
  /** First question of its topic: the examiner introduces the topic. */
  first: boolean;
  q: string;
  sample: string;
}

export interface MockContent {
  test: MockTestEntry;
  module: Module;
  listening: ListeningSet[];
  reading: ReadingSet[];
  task1: Task1Content | null;
  task2: WritingTask2 | null;
  part1: SpeakingPart1[];
  cueCard: CueCard | null;
}

async function loadTask1Content(id: string): Promise<Task1Content> {
  if (manifest.letters.some((l) => l.id === id)) return { kind: 'letter', item: await loadLetter(id) };
  return { kind: 'task1', item: await loadTask1(id) };
}

/** Load the content of the given sections. Rejects (with a friendly message) when a piece is missing. */
export async function loadMockContent(test: MockTestEntry, sections: readonly SectionId[]): Promise<MockContent> {
  const has = (s: SectionId) => sections.includes(s);
  const [listening, reading, task1, task2, part1, cueCard] = await Promise.all([
    has('listening') ? Promise.all(test.listening.map(loadListening)) : Promise.resolve([]),
    has('reading') ? Promise.all(test.reading.map(loadReading)) : Promise.resolve([]),
    has('writing') ? loadTask1Content(test.writingTask1) : Promise.resolve(null),
    has('writing') ? loadTask2(test.writingTask2) : Promise.resolve(null),
    has('speaking') ? Promise.all(test.speakingPart1.map(loadPart1)) : Promise.resolve([]),
    has('speaking') ? loadCueCard(test.cueCard) : Promise.resolve(null),
  ]).catch((error: unknown) => {
    throw new Error(`Part of this test is missing from the content bank (${error instanceof Error ? error.message : 'unknown'}).`);
  });
  return { test, module: test.module, listening, reading, task1, task2, part1, cueCard };
}

/** Part 1: up to four questions from each of the test's three topics, in order. */
export function part1Questions(content: Pick<MockContent, 'part1'>): Part1Question[] {
  return content.part1.flatMap((topic, topicIndex) =>
    topic.questions.slice(0, PART1_PER_TOPIC).map((q, i) => ({ topic: topic.topic, topicIndex, first: i === 0, q: q.q, sample: q.sample })),
  );
}

export function planFor(test: MockTestEntry, scope: Scope, content: MockContent): MockPlan {
  return {
    testId: test.id,
    scope,
    sections: sectionsFor(scope),
    listeningParts: content.listening.length,
    readingPassages: content.reading.length,
    part1Count: part1Questions(content).length,
    part3Count: content.cueCard?.part3.length ?? 0,
    followUps: content.cueCard?.followUps.length ?? 0,
  };
}

export function task1Kind(content: Pick<MockContent, 'task1' | 'module'>): 'writing-task1' | 'writing-letter' {
  return content.task1?.kind === 'letter' ? 'writing-letter' : 'writing-task1';
}
