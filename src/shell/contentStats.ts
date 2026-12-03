/**
 * "What's inside" numbers per section, from the content manifest: shown on the phone Practise sheet and on screens
 * that are still being built, so the size of the bank is always visible. Zero counts are left out, because content
 * arrives over time.
 */
import type { Manifest } from '@/content/manifest';
import type { NavId } from './nav';

export interface SectionStat {
  value: number;
  label: string;
}

type Counts = Record<string, number | undefined>;

function count(m: Partial<Manifest>, key: string, fallback = 0): number {
  const value = (m.counts as Counts | undefined)?.[key];
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

const len = (list: readonly unknown[] | undefined) => list?.length ?? 0;

/** The headline numbers for one section, biggest story first. */
export function sectionStats(id: NavId, m: Partial<Manifest>): SectionStat[] {
  const stats: SectionStat[] = (() => {
    switch (id) {
      case 'home':
      case 'path':
        return [
          { value: count(m, 'questions'), label: 'practice questions' },
          { value: count(m, 'vocabItems'), label: 'words to learn' },
          { value: count(m, 'modelAnswers'), label: 'model answers' },
        ];
      case 'listening':
        return [
          { value: count(m, 'listeningSets', len(m.listening)), label: 'recordings' },
          { value: count(m, 'listeningQuestions'), label: 'questions' },
          { value: count(m, 'listeningMinutes'), label: 'minutes of audio' },
        ];
      case 'reading':
        return [
          { value: count(m, 'readingSets', len(m.reading)), label: 'passages' },
          { value: count(m, 'readingQuestions'), label: 'questions' },
          { value: count(m, 'readingWords'), label: 'words to read' },
        ];
      case 'writing':
        return [
          { value: count(m, 'task2', len(m.task2)), label: 'essay questions' },
          { value: count(m, 'task1', len(m.task1)), label: 'Task 1 visuals' },
          { value: count(m, 'letters', len(m.letters)), label: 'letters' },
        ];
      case 'speaking':
        return [
          { value: count(m, 'part1Topics', len(m.part1)), label: 'Part 1 topics' },
          { value: count(m, 'cueCards', len(m.cueCards)), label: 'cue cards' },
          { value: count(m, 'part3Questions'), label: 'Part 3 questions' },
        ];
      case 'vocabulary':
        return [
          { value: count(m, 'vocabItems'), label: 'words' },
          { value: count(m, 'vocabDecks', len(m.vocabDecks)), label: 'decks' },
          { value: count(m, 'pronunciationItems'), label: 'pronunciation drills' },
        ];
      case 'grammar':
        return [
          { value: count(m, 'grammarLessons', len(m.grammar)), label: 'lessons' },
          { value: count(m, 'grammarExercises'), label: 'exercises' },
        ];
      case 'mock':
        return [
          { value: count(m, 'mockTests', len(m.mockTests)), label: 'full mock tests' },
          { value: count(m, 'questions'), label: 'questions in the bank' },
        ];
      case 'guide':
        return [
          { value: len(m.articles), label: 'articles' },
          { value: len(m.studyPlans), label: 'study plans' },
        ];
      default:
        return [];
    }
  })();
  return stats.filter((stat) => stat.value > 0);
}

/** "1,070" style formatting, British locale, safe where Intl is missing. */
export function formatCount(value: number): string {
  try {
    return value.toLocaleString('en-GB');
  } catch {
    return String(value);
  }
}
