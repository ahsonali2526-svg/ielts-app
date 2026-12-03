/**
 * Mock test constants: section order, official timings (docs/research/format.md section 2, computer-delivered) and
 * the plain-words copy the hub and the section intros share.
 */
import type { Module } from '@/store';

export type SectionId = 'listening' | 'reading' | 'writing' | 'speaking';
/** What a sitting covers: the whole test or one timed section. */
export type Scope = 'full' | SectionId;

export const SECTION_ORDER: readonly SectionId[] = ['listening', 'reading', 'writing', 'speaking'];

export const TIMING = {
  /** Reading time before each Listening part. The real figure is not published; coaching sources say 30-45 s. */
  listeningPreview: 30,
  /** Computer-delivered Listening: 2 minutes at the end to review typed answers. */
  listeningCheck: 120,
  reading: 60 * 60,
  writing: 60 * 60,
  speakingPrep: 60,
  speakingTalkMin: 60,
  speakingTalkMax: 120,
} as const;

/** Part 1 asks about three topics, three or four questions each (docs/research/speaking.md 1.2). */
export const PART1_PER_TOPIC = 4;

/** The real computer test flashes its clock at 10 and 5 minutes left. */
export const WARN_AT: readonly number[] = [10 * 60, 5 * 60];

export interface SectionInfo {
  id: SectionId;
  label: string;
  /** Minutes used for the hub timeline (Listening includes the 2-minute check; Speaking is the middle of 11-14). */
  minutes: number;
  time: string;
  shape: string;
  blurb: string;
  rules: readonly string[];
}

export function sectionInfo(id: SectionId, module: Module): SectionInfo {
  switch (id) {
    case 'listening':
      return {
        id,
        label: 'Listening',
        minutes: 32,
        time: '30 minutes, plus 2 to check',
        shape: '4 parts · 40 questions',
        blurb: 'Four recordings, from an everyday chat to a lecture. Each one plays once.',
        rules: [
          'Each recording plays once. You cannot pause or replay it.',
          'Before each part you get 30 seconds to read its questions.',
          'Type your answers as you listen. Spelling counts.',
          'At the end you get 2 minutes to check all 40 answers.',
        ],
      };
    case 'reading':
      return {
        id,
        label: 'Reading',
        minutes: 60,
        time: '60 minutes',
        shape: module === 'general' ? '3 sections · 40 questions' : '3 passages · 40 questions',
        blurb:
          module === 'general'
            ? 'Notices and adverts, then workplace texts, then one longer article.'
            : 'Three long passages from books, journals and magazines, each harder than the last.',
        rules: [
          'One clock for all three texts. There is no extra time to transfer answers.',
          'Move between texts and questions freely, in any order.',
          'Flag a question to come back to it. Unanswered questions score nothing, so always guess.',
          'Aim for about 20 minutes per text.',
        ],
      };
    case 'writing':
      return {
        id,
        label: 'Writing',
        minutes: 60,
        time: '60 minutes',
        shape: module === 'general' ? 'A letter and an essay' : 'A report and an essay',
        blurb: module === 'general' ? 'Write a letter of 150+ words, then an essay of 250+ words.' : 'Describe a visual in 150+ words, then write an essay of 250+ words.',
        rules: [
          'One clock for both tasks. Start with either one.',
          'Task 1 needs at least 150 words, Task 2 at least 250.',
          'Task 2 counts twice as much, so give it about 40 minutes.',
          'Spellcheck is off, as on the real computer test.',
        ],
      };
    case 'speaking':
      return {
        id,
        label: 'Speaking',
        minutes: 13,
        time: '11 to 14 minutes',
        shape: '3 parts · face to face',
        blurb: 'A friendly interview, a two-minute talk from a card, then a deeper discussion.',
        rules: [
          'Part 1: short answers about you and everyday topics.',
          'Part 2: one minute to plan, then talk for up to two minutes.',
          'Part 3: a longer discussion linked to your Part 2 topic.',
          'Answer out loud. Recording your talk is optional.',
        ],
      };
  }
}

export const SECTION_LABEL: Record<SectionId, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
};

export const MODULE_LABEL: Record<Module, string> = { academic: 'Academic', general: 'General Training' };

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === 'string' && (SECTION_ORDER as readonly string[]).includes(value);
}

export function isScope(value: unknown): value is Scope {
  return value === 'full' || isSectionId(value);
}
