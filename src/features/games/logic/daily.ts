/**
 * Daily challenge: ten mixed questions fixed for the day by `dailySeed(dayKey)`, one scored attempt a day, a
 * streak-style week of ticks and a shareable text summary. Pure.
 */
import type { ConfusedPair, Exercise, MistakeItem, ParaphraseItem, VocabItem } from '@/content';
import { fromConfused, fromMistakes, fromParaphrase, fromVocab, type PracticeExercise } from '@/engine/exercises';
import { addDays, lastNDays } from '@/lib/dates';
import { dailySeed, shuffle } from '@/lib/random';

export const DAILY_ID = 'daily-challenge';
export const DAILY_SIZE = 10;

export interface DailyPools {
  /** Items of the day's deck (the questions come from here). */
  vocab: readonly VocabItem[];
  /** Wider vocabulary pool for distractors. */
  vocabPool?: readonly VocabItem[];
  /** Exercises of the day's grammar lesson (mcq, gap and spot are used). */
  grammar: readonly Exercise[];
  mistakes: readonly MistakeItem[];
  confused: readonly ConfusedPair[];
  paraphrase: readonly ParaphraseItem[];
}

export type DailyArea = 'vocabulary' | 'grammar' | 'confused' | 'paraphrase';

export interface DailyQuestion {
  area: DailyArea;
  exercise: PracticeExercise;
}

/** How many of each area a full challenge asks. Missing areas are topped up from the others. */
export const DAILY_MIX: Record<DailyArea, number> = { vocabulary: 3, grammar: 3, confused: 2, paraphrase: 2 };

/** The day's ten questions. Same day, same pools: the same questions in the same order. */
export function dailyPlan(pools: DailyPools, day: string, size = DAILY_SIZE): DailyQuestion[] {
  const seed = (salt: string) => dailySeed(day, `${DAILY_ID}|${salt}`);
  const spare = size; // ask each generator for extra so missing areas can be topped up
  const grammarOwn = shuffle(
    pools.grammar.filter((e) => e.kind === 'mcq' || e.kind === 'gap' || e.kind === 'spot'),
    seed('grammar'),
  ) as PracticeExercise[];
  const grammar = [...grammarOwn.slice(0, 2), ...fromMistakes(pools.mistakes, { count: spare, seed: seed('mistakes') }), ...grammarOwn.slice(2)];
  const vocab = pools.vocab.length >= 4
    ? fromVocab([...pools.vocab], {
        count: spare,
        seed: seed('vocab'),
        pool: pools.vocabPool ? [...pools.vocabPool] : undefined,
        kinds: ['meaning-to-word', 'word-to-meaning', 'synonym'],
      })
    : [];
  const by: Record<DailyArea, PracticeExercise[]> = {
    vocabulary: vocab,
    grammar,
    confused: fromConfused(pools.confused, { count: spare, seed: seed('confused') }),
    paraphrase: fromParaphrase(pools.paraphrase, { count: spare, seed: seed('paraphrase') }),
  };
  const areas = Object.keys(DAILY_MIX) as DailyArea[];
  const picked: DailyQuestion[] = [];
  for (const area of areas) {
    for (const exercise of by[area].splice(0, DAILY_MIX[area])) picked.push({ area, exercise });
  }
  // Top up from whichever areas still have questions, round robin, so a thin bank still gives ten.
  for (let guard = 0; picked.length < size && guard < size * 4; guard += 1) {
    const area = areas[guard % areas.length];
    if (!area) break;
    const next = by[area].shift();
    if (next) picked.push({ area, exercise: next });
    if (areas.every((a) => by[a].length === 0)) break;
  }
  return shuffle(picked.slice(0, size), seed('order'));
}

/** Minimal attempt shape the daily helpers read (a subset of the store's Attempt). */
export interface DailyAttemptLike {
  kind: string;
  refId: string;
  at: number;
  mode?: string;
  correct?: number;
  total?: number;
}

/** Day keys on which a scored daily challenge was played. `dayOf` turns a timestamp into a local day key. */
export function dailyDays(attempts: readonly DailyAttemptLike[], dayOf: (ts: number) => string): Set<string> {
  const out = new Set<string>();
  for (const a of attempts) if (a.kind === 'game' && a.refId === DAILY_ID && a.mode !== 'practice') out.add(dayOf(a.at));
  return out;
}

/** Today's scored attempt, if any (attempts are newest first). */
export function todaysDaily<T extends DailyAttemptLike>(attempts: readonly T[], today: string, dayOf: (ts: number) => string): T | undefined {
  return attempts.find((a) => a.kind === 'game' && a.refId === DAILY_ID && a.mode !== 'practice' && dayOf(a.at) === today);
}

/** Days in a row with a daily challenge, ending today (or yesterday, while today is still open). */
export function dailyStreak(days: ReadonlySet<string>, today: string): number {
  let day = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(day) && n < 3660) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export interface DayTick {
  day: string;
  done: boolean;
  today: boolean;
}

/** The last `n` days, oldest first, for the calendar ticks. */
export function weekTicks(days: ReadonlySet<string>, today: string, n = 7): DayTick[] {
  return lastNDays(n, today).map((day) => ({ day, done: days.has(day), today: day === today }));
}

export interface ShareInput {
  day: string;
  correct: number;
  total: number;
  score: number;
  marks: readonly boolean[];
  streak: number;
}

/** Plain-text summary for sharing: no personal data, works in any chat app. */
export function shareText({ day, correct, total, score, marks, streak }: ShareInput): string {
  const row = marks.map((ok) => (ok ? '🟩' : '🟥')).join('');
  const lines = [
    `Cloud Nine IELTS · Daily challenge ${day}`,
    `${correct}/${total} correct · ${score.toLocaleString('en-GB')} points`,
    row,
  ];
  if (streak > 1) lines.push(`${streak}-day streak`);
  return lines.filter(Boolean).join('\n');
}
