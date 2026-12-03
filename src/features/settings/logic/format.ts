/**
 * Pure helpers for the Settings screen: band steps, plain-words notes under each control, and the content totals
 * shown in About. No React and no browser APIs, so every rule here is unit tested.
 */
import { roundHalf } from '@/lib/scoring';

/* ------------------------------------------------------------------ bands */

/** Lowest and highest band the steppers offer. Below 3 the scale is rarely a useful goal. */
export const BAND_MIN = 3;
export const BAND_MAX = 9;

/** One half-band step up (+1) or down (-1), kept on the half-band grid and inside the range. */
export function stepBand(value: number, direction: 1 | -1, min = BAND_MIN, max = BAND_MAX): number {
  const base = Number.isFinite(value) ? roundHalf(value) : min;
  return Math.min(max, Math.max(min, base + direction * 0.5));
}

/** "One band to climb", "Half a band to climb", "You are already there". `null` when the current band is unknown. */
export function bandGapNote(current: number | null, target: number): string | null {
  if (current === null || !Number.isFinite(current) || !Number.isFinite(target)) return null;
  const gap = roundHalf(target) - roundHalf(current);
  if (gap <= 0) return 'You are already at your target. Aim higher, or keep it steady.';
  if (gap === 0.5) return 'Half a band to climb.';
  const whole = Math.floor(gap);
  const words = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  const count = words[whole] ?? String(whole);
  const half = gap - whole === 0.5 ? ' and a half' : '';
  return `${count}${half} band${whole === 1 && !half ? '' : 's'} to climb.`;
}

/* ------------------------------------------------------------------ goals and dates */

const GOAL_WORDS: Record<number, string> = { 5: 'Light', 10: 'Steady', 20: 'Serious', 30: 'Intense' };

/** The word for a daily goal ("Steady"), or '' for a minute count the screen has no word for. */
export function goalWord(minutes: number): string {
  return GOAL_WORDS[minutes] ?? '';
}

/** "About 1 h 10 min a week". */
export function goalWeekNote(minutes: number): string {
  const week = Math.max(0, Math.round((Number.isFinite(minutes) ? minutes : 0) * 7));
  const h = Math.floor(week / 60);
  const m = week % 60;
  const text = h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
  return `About ${text} a week`;
}

/** Note beside the test date: days to go, or a gentle word when there is no date or it has passed. */
export function testDateNote(days: number | null): string {
  if (days === null) return 'Not booked yet? No problem. Add it when you know.';
  if (days < 0) return 'That date has passed. Add your next one when you book.';
  if (days === 0) return 'Your test is today. Good luck!';
  if (days === 1) return 'Your test is tomorrow. You have got this.';
  if (days < 14) return `${days} days to go.`;
  const weeks = Math.floor(days / 7);
  return `${days} days to go, about ${weeks} weeks.`;
}

/* ------------------------------------------------------------------ speech */

/** "0.85×" for the speech speed slider. */
export function rateText(rate: number): string {
  const r = Number.isFinite(rate) ? rate : 1;
  return `${r.toFixed(2)}×`;
}

/** Plain-words reading of a speech speed. */
export function rateWord(rate: number): string {
  if (!Number.isFinite(rate)) return 'Natural';
  if (rate < 0.85) return 'Slow and clear';
  if (rate < 0.95) return 'A little slower';
  if (rate <= 1.05) return 'Natural, close to the test';
  return 'Faster than the test';
}

/** How many voices there are for each accent, from whatever the voice detector made of each voice. */
export function countByAccent<A extends string>(voices: readonly { accent: A | null }[]): { total: number; byAccent: Partial<Record<A, number>> } {
  const byAccent: Partial<Record<A, number>> = {};
  for (const voice of voices) {
    if (voice.accent === null) continue;
    byAccent[voice.accent] = (byAccent[voice.accent] ?? 0) + 1;
  }
  return { total: voices.length, byAccent };
}

/** "12 English voices on this device", "1 English voice ...", or the no-voice sentence. */
export function voiceCountText(total: number): string {
  if (total <= 0) return 'No English voices on this device yet';
  return `${total.toLocaleString('en-GB')} English voice${total === 1 ? '' : 's'} on this device`;
}

/* ------------------------------------------------------------------ flashcards */

/** New words a day, as the slider shows it. */
export function newWordsText(n: number): string {
  return n <= 0 ? 'Paused' : `${n} a day`;
}

/** How long the whole word bank would take at this pace, in plain words. */
export function wordBankNote(newPerDay: number, bankSize: number): string {
  if (newPerDay <= 0) return 'New words are paused. Your reviews still come round as usual.';
  if (bankSize <= 0) return `You will meet ${newPerDay} new words each day.`;
  const days = Math.ceil(bankSize / newPerDay);
  const bank = bankSize.toLocaleString('en-GB');
  let span: string;
  if (days <= 13) span = `${days} day${days === 1 ? '' : 's'}`;
  else if (days < 60) span = `${Math.round(days / 7)} weeks`;
  else if (days < 730) span = `${Math.round(days / 30.4)} months`;
  else span = `${(days / 365).toFixed(1).replace(/\.0$/, '')} years`;
  return `At this pace you would meet all ${bank} words in about ${span}.`;
}

/* ------------------------------------------------------------------ reset */

/** The word the learner types to confirm a reset. */
export const RESET_WORD = 'RESET';

/** Forgiving match: case and surrounding spaces do not matter. */
export function matchesResetWord(input: string): boolean {
  return input.trim().toUpperCase() === RESET_WORD;
}

/* ------------------------------------------------------------------ content totals */

export interface CountTile {
  key: string;
  label: string;
  value: number;
}

/**
 * Labels for `manifest.counts`, in the order About shows them. The first `HEADLINE_COUNT` make the headline grid.
 * Keys the build adds later still show up (with a label made from the key), so new content is never hidden.
 */
const COUNT_LABELS: readonly (readonly [string, string])[] = [
  ['questions', 'practice questions'],
  ['vocabItems', 'words and phrases'],
  ['readingSets', 'reading passages'],
  ['listeningSets', 'listening recordings'],
  ['grammarExercises', 'grammar exercises'],
  ['modelAnswers', 'model answers'],
  ['mockTests', 'full mock tests'],
  ['cueCards', 'speaking cue cards'],
  ['task2', 'essay questions'],
  ['task1', 'Task 1 charts and maps'],
  ['letters', 'letter tasks'],
  ['bandSamples', 'band sample essays'],
  ['grammarLessons', 'grammar lessons'],
  ['vocabDecks', 'word decks'],
  ['part1Topics', 'Part 1 topics'],
  ['part1Questions', 'Part 1 questions'],
  ['part3Questions', 'Part 3 questions'],
  ['readingQuestions', 'reading questions'],
  ['listeningQuestions', 'listening questions'],
  ['listeningMinutes', 'minutes of listening'],
  ['readingWords', 'words of reading'],
  ['articles', 'guide articles'],
  ['faqs', 'answers to common questions'],
  ['myths', 'myths explained'],
  ['tips', 'quick tips'],
  ['confusedPairs', 'confusing word pairs'],
  ['spellingWords', 'spelling words'],
  ['paraphrases', 'paraphrase drills'],
  ['mistakes', 'common mistakes'],
  ['pronunciationItems', 'pronunciation items'],
  ['studyPlans', 'study plans'],
];

/** Counts that repeat another tile's number in a less useful way. */
const HIDDEN_COUNTS = new Set(['uniqueVocabTerms']);

export const HEADLINE_COUNT = 8;

/** "listeningMinutes" -> "listening minutes". */
export function humaniseKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Known totals first in a fixed order, then any new ones; zero, negative and non-numbers are left out. */
export function countTiles(counts: Readonly<Record<string, unknown>> | null | undefined): CountTile[] {
  if (!counts) return [];
  const usable = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
  const known = new Set(COUNT_LABELS.map(([key]) => key));
  const tiles: CountTile[] = [];
  for (const [key, label] of COUNT_LABELS) {
    const value = counts[key];
    if (usable(value)) tiles.push({ key, label, value });
  }
  for (const key of Object.keys(counts).sort()) {
    const value = counts[key];
    if (known.has(key) || HIDDEN_COUNTS.has(key) || !usable(value)) continue;
    tiles.push({ key, label: humaniseKey(key), value });
  }
  return tiles;
}

/** 32211 -> "32,211"; 1.5 -> "1.5". */
export function formatCount(value: number): string {
  return value.toLocaleString('en-GB', { maximumFractionDigits: 1 });
}
