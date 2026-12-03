/**
 * Small display rules shared by every progress tab: which skill colour an activity kind uses, friendly names for
 * modes and tags, how an attempt's score reads, and where tapping it goes. Pure, so it is unit tested.
 */
import type { QuestionType } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { isFlashcardSession, type ActivityKind } from '@/lib/gamification';
import { overallBand } from '@/lib/scoring';
import { attemptPct, routeFor, type Attempt } from '@/store';
import type { SkillKey } from '@/ui';

/** The UI kit names the games section `games`; the progress store calls the kind `game`. */
export function kindSkill(kind: ActivityKind): SkillKey {
  return kind === 'game' ? 'games' : kind;
}

const KIND_NOUN: Record<ActivityKind, string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  mock: 'Mock test',
  game: 'Game',
  guide: 'Guide',
};

/** Singular label for one activity ("Mock test", "Game"). */
export function kindLabel(kind: ActivityKind): string {
  return KIND_NOUN[kind];
}

/** "exam-mode" -> "Exam mode". */
export function prettify(text: string): string {
  const words = text.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

const MODES: Record<string, string> = {
  exam: 'Timed',
  timed: 'Timed',
  relaxed: 'Practice',
  practice: 'Practice',
  quiz: 'Quiz',
  review: 'Flashcard review',
  learn: 'New words',
  flashcards: 'Flashcards',
  task1: 'Task 1',
  task2: 'Task 2',
  letter: 'Letter',
  part1: 'Part 1',
  part2: 'Part 2',
  cue: 'Part 2',
  part3: 'Part 3',
  simulator: 'Full interview',
  listening: 'Listening section',
  reading: 'Reading section',
  writing: 'Writing section',
  speaking: 'Speaking section',
};

/** Friendly name for an attempt's `mode`, or `null` when there is nothing worth showing. */
export function modeLabel(mode: string | undefined): string | null {
  const key = (mode ?? '').trim().toLowerCase();
  if (!key) return null;
  return MODES[key] ?? prettify(key);
}

const TAGS: Record<string, string> = {
  meaning: 'Word meanings',
  gap: 'Gap fills',
  synonym: 'Synonyms',
  match: 'Word matching',
  confused: 'Confusing words',
  spelling: 'Spelling',
  paraphrase: 'Paraphrasing',
  'sentence-structure': 'Sentence structure',
  'modals-conditionals': 'Modals and conditionals',
  'passive-reporting': 'Passives and reporting',
  'nouns-articles': 'Nouns and articles',
  'adjectives-adverbs': 'Adjectives and adverbs',
  'word-formation': 'Word formation',
};

const isQuestionType = (tag: string): tag is QuestionType => Object.hasOwn(QUESTION_TYPE_META, tag);

/** Display name for a mistake tag: a question type, a grammar category, an exercise kind, or the tag tidied up. */
export function tagLabel(tag: string | undefined): string {
  const key = (tag ?? '').trim();
  if (!key) return 'Other';
  if (isQuestionType(key)) return QUESTION_TYPE_META[key].label;
  // Grammar categories that read well tidied up ("tenses", "clauses", "punctuation") need no entry in TAGS.
  return (Object.hasOwn(TAGS, key) ? TAGS[key] : undefined) ?? prettify(key);
}

/** How an attempt's result reads in a list. */
export type ScoreView =
  | { type: 'band'; band: number }
  | { type: 'pct'; pct: number; correct: number; total: number }
  | { type: 'cards'; known: number; total: number }
  | { type: 'done' };

const finiteBand = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(9, value) : null);

/** A full mock test may carry `detail.bands`; its overall band is worked out from the four sections. */
export function mockOverall(detail: Attempt['detail']): number | null {
  const bands = detail?.bands;
  if (typeof bands !== 'object' || bands === null) return null;
  const read = (skill: string) => finiteBand((bands as Record<string, unknown>)[skill]);
  const l = read('listening');
  const r = read('reading');
  const w = read('writing');
  const s = read('speaking');
  return l !== null && r !== null && w !== null && s !== null ? overallBand(l, r, w, s) : null;
}

export function attemptScore(a: Attempt): ScoreView {
  const band = finiteBand(a.band) ?? (a.kind === 'mock' ? mockOverall(a.detail) : null);
  if (band !== null) return { type: 'band', band };
  if (isFlashcardSession(a) && typeof a.total === 'number' && a.total > 0) return { type: 'cards', known: Math.max(0, Math.min(a.total, a.correct ?? 0)), total: a.total };
  const pct = attemptPct(a);
  if (pct !== null) return { type: 'pct', pct, correct: a.correct ?? 0, total: a.total ?? 0 };
  return { type: 'done' };
}

/** State colour for a percentage score: the same steps the result screens use. */
export function pctTone(pct: number): 'good' | 'info' | 'warn' | 'bad' {
  if (pct >= 0.8) return 'good';
  if (pct >= 0.6) return 'info';
  if (pct >= 0.4) return 'warn';
  return 'bad';
}

/** Where tapping an attempt goes: a mock test opens its result page, everything else reopens the item. */
export function reopenRoute(a: Pick<Attempt, 'id' | 'kind' | 'refId'>): string {
  if (a.kind === 'mock' && a.id) return `/mock/result/${encodeURIComponent(a.id)}`;
  return routeFor(a.kind, a.refId);
}

const NUMBER = new Intl.NumberFormat('en-GB');

/** "1,240". */
export function formatCount(value: number): string {
  return NUMBER.format(Number.isFinite(value) ? Math.round(value) : 0);
}

/** Clock time of a timestamp, "14:05". */
export function clockTime(at: number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Hours with at most one decimal: "3.5 h", "12 h". */
export function formatHours(seconds: number): string {
  const h = Math.max(0, seconds) / 3600;
  const rounded = h >= 10 ? Math.round(h) : Math.round(h * 10) / 10;
  return `${rounded} h`;
}
