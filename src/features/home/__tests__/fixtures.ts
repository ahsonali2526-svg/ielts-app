/** Small content bank and learner states for the dashboard's unit tests. */
import type { Attempt, QuestToday } from '@/store';
import type { Quest } from '@/lib/gamification';
import type { Bank, HomeCtx } from '../logic/types';

export function makeBank(over: Partial<Bank> = {}): Bank {
  return {
    counts: { questions: 120, vocabItems: 5, readingSets: 3, listeningSets: 2, modelAnswers: 0, grammarLessons: 2, articles: 2, mockTests: 2 },
    reading: [
      { id: 'ac-t01-p2', file: 'r/2.json', module: 'academic', test: 1, part: 2, title: 'Farming the Skyline', blurb: '', topic: 'cities', difficulty: 2, questions: 13, words: 900, types: [] },
      { id: 'ac-t01-p1', file: 'r/1.json', module: 'academic', test: 1, part: 1, title: 'The Story of the Pencil', blurb: '', topic: 'history', difficulty: 1, questions: 13, words: 900, types: [] },
      { id: 'gt-t01-s1', file: 'r/3.json', module: 'general', test: 1, part: 1, title: 'Evening courses', blurb: '', topic: 'education', difficulty: 1, questions: 14, words: 700, types: [] },
    ],
    listening: [
      { id: 'ls-t01-p2', file: 'l/2.json', test: 1, part: 2, title: 'A museum tour', blurb: '', topic: 'culture', questions: 10, words: 700, seconds: 300, types: [], accents: [], hasMap: false },
      { id: 'ls-t01-p1', file: 'l/1.json', test: 1, part: 1, title: 'Booking a hall', blurb: '', topic: 'society', questions: 10, words: 600, seconds: 280, types: [], accents: [], hasMap: false },
    ],
    vocabDecks: [
      { id: 'deck-a', file: 'v/a.json', title: 'Deck A', description: '', category: 'academic', count: 3, bands: {} },
      { id: 'deck-b', file: 'v/b.json', title: 'Deck B', description: '', category: 'topic', count: 2, bands: {} },
    ],
    grammar: [
      { id: 'present-perfect', file: 'g/1.json', title: 'Present perfect', category: 'tenses', level: 'foundation', summary: '', exercises: 12 },
      { id: 'inversion', file: 'g/2.json', title: 'Inversion', category: 'sentences', level: 'advanced', summary: '', exercises: 14 },
    ],
    task1: [{ id: 't1-bar-1', file: 'w/t1.json', visualType: 'bar', topic: 'education', title: 'Students by subject' }],
    letters: [{ id: 'lt-formal-1', file: 'w/lt.json', tone: 'formal', purpose: 'complain', topic: 'work', title: 'A broken heater' }],
    task2: [{ id: 't2-education-1', file: 'w/t2.json', essayType: 'opinion', topic: 'education', title: 'Exams or coursework', prompt: '' }],
    part1: [{ id: 'p1-work', file: 's/p1.json', topic: 'Work', frame: 'core', questions: 6 }],
    cueCards: [{ id: 'cc-person-1', file: 's/cc.json', category: 'person', title: 'Describe a teacher' }],
    articles: [
      { id: 'overview-what-is-ielts', file: 'a/1.json', section: 'overview', title: 'What IELTS is', summary: '', minutes: 3 },
      { id: 'overview-format', file: 'a/1.json', section: 'overview', title: 'The test format at a glance', summary: '', minutes: 4 },
    ],
    mockTests: [
      { id: 'academic-1', module: 'academic', number: 1, listening: [], reading: [], writingTask1: '', writingTask2: '', speakingPart1: [], cueCard: '' },
      { id: 'general-1', module: 'general', number: 1, listening: [], reading: [], writingTask1: '', writingTask2: '', speakingPart1: [], cueCard: '' },
    ],
    ...over,
  };
}

export const EMPTY_BANDS = { listening: null, reading: null, writing: null, speaking: null, overall: null };

export function makeCtx(over: Partial<HomeCtx> = {}): HomeCtx {
  return {
    bank: makeBank(),
    module: 'academic',
    attempts: [],
    best: {},
    done: {},
    drafts: {},
    inProgress: {},
    srs: { total: 0, learned: 0, due: 0, decks: new Set() },
    quests: [],
    bands: EMPTY_BANDS,
    targetBand: 7,
    ...over,
  };
}

let seq = 0;
export function attempt(over: Partial<Attempt> & Pick<Attempt, 'kind' | 'refId'>): Attempt {
  seq += 1;
  return { id: `a${seq}`, title: '', at: 1_700_000_000_000 + seq, seconds: 300, xp: 10, ...over };
}

export function quest(over: Partial<Quest> & Pick<Quest, 'id' | 'kind'>, progress: { value?: number; done?: boolean } = {}): QuestToday {
  const q: Quest = { title: over.id, target: 1, xp: 20, metric: 'activities', to: '/path', ...over };
  const value = progress.value ?? 0;
  const done = progress.done ?? value >= q.target;
  return { quest: q, value, target: q.target, pct: Math.min(1, value / q.target), done, claimed: done };
}
