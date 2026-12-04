/**
 * Small pure helpers behind the dashboard cards: skill statuses, the "What's inside" numbers, the word and tip of
 * the day, the greeting and sky for the hour, the hero band and attempt scores.
 */
import { addDays } from '@/lib/dates';
import { dailySeed } from '@/lib/random';
import { attemptPct, type ActivityKind, type Attempt, type BandEstimates } from '@/store';
import { countDone, readingFor, task1For } from './activities';
import type { Bank, HomeCtx } from './types';

/* ------------------------------------------------------------------ skills grid */

export type SkillCardKey = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar';

export interface SkillCard {
  skill: SkillCardKey;
  /** One line, e.g. "4 of 32 parts done". */
  status: string;
  value: number;
  /** 0 when the bank has nothing for this skill yet (no bar is drawn). */
  max: number;
  /** Estimated band for the four test skills, when there is one. */
  band: number | null;
  /** The band comes from the placement test (no practice in this skill yet): a lower-confidence estimate. */
  fromPlacement: boolean;
}

const n = (value: number) => value.toLocaleString('en-GB');

function progressLine(done: number, total: number, noun: string, verb = 'done'): string {
  if (total === 0) return 'New material on the way';
  if (done === 0) return `${n(total)} ${noun} to try`;
  return `${n(done)} of ${n(total)} ${noun} ${verb}`;
}

export function skillCards(ctx: Pick<HomeCtx, 'bank' | 'module' | 'best' | 'done' | 'srs' | 'bands'>): SkillCard[] {
  const { bank } = ctx;
  const listening = bank.listening.map((s) => s.id);
  const reading = readingFor(bank, ctx.module).map((s) => s.id);
  const writing = [...task1For(bank, ctx.module).items, ...bank.task2].map((t) => t.id);
  const speaking = [...bank.part1, ...bank.cueCards].map((t) => t.id);
  const grammar = bank.grammar.map((g) => g.id);
  const words = bank.counts.vocabItems ?? bank.vocabDecks.reduce((sum, d) => sum + d.count, 0);

  const doneL = countDone(ctx, 'listening', listening);
  const doneR = countDone(ctx, 'reading', reading);
  const doneW = countDone(ctx, 'writing', writing);
  const doneS = countDone(ctx, 'speaking', speaking);
  const doneG = countDone(ctx, 'grammar', grammar);
  const general = ctx.module === 'general';
  const placed = (skill: 'listening' | 'reading' | 'writing' | 'speaking') => ctx.bands[skill] !== null && (ctx.bands.fromPlacement ?? []).includes(skill);

  const words1 = (count: number) => `${n(count)} ${count === 1 ? 'word' : 'words'}`;
  let vocabStatus = `${n(words)} words to learn`;
  if (words === 0) vocabStatus = 'New material on the way';
  else if (ctx.srs.learned > 0) vocabStatus = `${words1(ctx.srs.learned)} learned`;
  else if (ctx.srs.total > 0) vocabStatus = `${words1(ctx.srs.total)} in your review`;

  return [
    { skill: 'listening', status: progressLine(doneL, listening.length, 'parts'), value: doneL, max: listening.length, band: ctx.bands.listening, fromPlacement: placed('listening') },
    { skill: 'reading', status: progressLine(doneR, reading.length, general ? 'sections' : 'passages'), value: doneR, max: reading.length, band: ctx.bands.reading, fromPlacement: placed('reading') },
    { skill: 'writing', status: doneW > 0 ? `${n(doneW)} ${doneW === 1 ? 'task' : 'tasks'} written` : progressLine(0, writing.length, 'tasks'), value: doneW, max: writing.length, band: ctx.bands.writing, fromPlacement: placed('writing') },
    { skill: 'speaking', status: doneS > 0 ? `${n(doneS)} ${doneS === 1 ? 'topic' : 'topics'} practised` : progressLine(0, speaking.length, 'topics'), value: doneS, max: speaking.length, band: ctx.bands.speaking, fromPlacement: placed('speaking') },
    { skill: 'vocabulary', status: vocabStatus, value: ctx.srs.total, max: words, band: null, fromPlacement: false },
    { skill: 'grammar', status: progressLine(doneG, grammar.length, 'lessons'), value: doneG, max: grammar.length, band: null, fromPlacement: false },
  ];
}

/** One line for each of the secondary cards (mock tests, games, guide, tools). */
export function exploreLines(ctx: Pick<HomeCtx, 'bank' | 'module' | 'best' | 'done'>): { mock: string; games: string; guide: string; tools: string } {
  const mocks = ctx.bank.mockTests.filter((m) => m.module === ctx.module).length || ctx.bank.mockTests.length;
  const articles = ctx.bank.articles.length;
  const read = countDone(ctx, 'guide', ctx.bank.articles.map((a) => a.id));
  return {
    mock: mocks > 0 ? `${n(mocks)} full timed ${mocks === 1 ? 'test' : 'tests'}` : 'Timed tests on the way',
    games: 'Quick rounds that teach',
    guide: articles === 0 ? 'Strategies and tips' : read > 0 ? `${n(read)} of ${n(articles)} articles read` : `${n(articles)} short articles`,
    tools: 'Band calculator and more',
  };
}

/* ------------------------------------------------------------------ what's inside */

export interface InsideNumber {
  key: string;
  value: number;
  label: string;
  route: string;
}

const INSIDE: readonly { key: string; label: string; route: string }[] = [
  { key: 'questions', label: 'practice questions', route: '/reading' },
  { key: 'vocabItems', label: 'words to learn', route: '/vocabulary' },
  { key: 'readingSets', label: 'reading passages', route: '/reading' },
  { key: 'listeningSets', label: 'listening recordings', route: '/listening' },
  { key: 'modelAnswers', label: 'model answers', route: '/writing/samples' },
  { key: 'grammarLessons', label: 'grammar lessons', route: '/grammar' },
  { key: 'articles', label: 'guide articles', route: '/guide' },
  { key: 'mockTests', label: 'full mock tests', route: '/mock' },
];

/** Headline numbers from `manifest.counts`, in a friendly order; anything missing or zero is left out. */
export function insideNumbers(counts: Record<string, number>): InsideNumber[] {
  return INSIDE.flatMap(({ key, label, route }) => {
    const value = counts[key];
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? [{ key, value, label, route }] : [];
  });
}

/* ------------------------------------------------------------------ word and tip of the day */

/** Which deck and which position in it holds today's word: every word in the bank gets its turn. */
export function wordOfDayRef(decks: Bank['vocabDecks'], day: string): { deckId: string; index: number } | null {
  const usable = decks.filter((d) => d.count > 0);
  const total = usable.reduce((sum, d) => sum + d.count, 0);
  if (total === 0) return null;
  let at = dailySeed(day, 'word-of-the-day') % total;
  for (const deck of usable) {
    if (at < deck.count) return { deckId: deck.id, index: at };
    at -= deck.count;
  }
  return null;
}

/** The item at `index`, wrapping round when the deck turned out shorter than the manifest said; undefined when empty. */
export function wordAt<T>(items: readonly T[], index: number): T | undefined {
  if (items.length === 0 || !Number.isFinite(index)) return undefined;
  return items[((Math.trunc(index) % items.length) + items.length) % items.length];
}

/** Today's tip (`offset` steps through the rest of the pack, for "Another tip"). */
export function tipOfDay<T>(items: readonly T[], day: string, offset = 0): T | undefined {
  if (items.length === 0) return undefined;
  const start = dailySeed(day, 'tip-of-the-day') % items.length;
  return items[(((start + offset) % items.length) + items.length) % items.length];
}

/* ------------------------------------------------------------------ time of day */

export function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  if (hour >= 18) return 'Good evening';
  return 'Hello';
}

export interface MoodInput {
  isNew: boolean;
  goalDone: boolean;
  streak: number;
  doneToday: boolean;
  atRisk: boolean;
}

/** The friendly line under the greeting, and how Nimbus looks while saying it. */
export function heroMessage(m: MoodInput): { text: string; mood: 'wave' | 'cheer' | 'proud' | 'happy' | 'think' } {
  if (m.isNew) return { text: 'Welcome aboard. Three small steps will get you started.', mood: 'wave' };
  if (m.goalDone) return { text: m.streak >= 2 ? `Goal reached and ${m.streak} days in a row. Lovely work!` : 'Daily goal reached. Lovely work!', mood: 'cheer' };
  if (m.doneToday && m.streak >= 2) return { text: `That's ${m.streak} days in a row. Keep it going!`, mood: 'proud' };
  if (m.atRisk && m.streak >= 2) return { text: `Practise today to keep your ${m.streak}-day streak alive.`, mood: 'think' };
  if (m.doneToday) return { text: 'Good start today. A little more and your goal is done.', mood: 'happy' };
  return { text: 'Ready for today? Your next step is waiting below.', mood: 'happy' };
}

/** The hero sky: night in the dark theme; in the light theme a bright day sky around midday and dawn colours otherwise. */
export function skyVariantFor(hour: number, dark: boolean): 'dawn' | 'day' | 'night' {
  if (dark) return 'night';
  return hour >= 10 && hour < 17 ? 'day' : 'dawn';
}

/** "49 days to your test", "Your test is tomorrow", ... or null when there is no date or it has passed. */
export function testCountdown(days: number | null): string | null {
  if (days === null || days < 0) return null;
  if (days === 0) return "It's test day. You've got this!";
  if (days === 1) return 'Your test is tomorrow';
  return `${n(days)} days to your test`;
}

/* ------------------------------------------------------------------ bands and scores */

export interface HeroBand {
  band: number | null;
  /** Caption under the gauge number. */
  label: string;
  /** How many of the four skills the figure rests on. */
  skills: number;
  /** How many of those come from the placement test rather than practice (lower confidence). */
  fromPlacement: number;
}

/**
 * The overall estimate, or, until all four skills have one, the mean of the skills measured so far. When some of
 * the skills come from the placement test the label says so.
 */
export function heroBand(bands: BandEstimates): HeroBand {
  const known = [bands.listening, bands.reading, bands.writing, bands.speaking].filter((b): b is number => b !== null);
  const placed = (bands.fromPlacement ?? []).filter((s) => bands[s] !== null).length;
  const suffix = placed === 0 ? '' : placed >= known.length ? ', from your placement test' : ', partly from placement';
  if (bands.overall !== null) return { band: bands.overall, label: `Estimated overall${suffix}`, skills: 4, fromPlacement: placed };
  if (known.length === 0) return { band: null, label: 'Estimated overall', skills: 0, fromPlacement: 0 };
  const mean = known.reduce((sum, b) => sum + b, 0) / known.length;
  return { band: Math.round(mean * 2) / 2, label: `Estimate from ${known.length} ${known.length === 1 ? 'skill' : 'skills'}${suffix}`, skills: known.length, fromPlacement: placed };
}

export interface AttemptScore {
  /** "11/13", "Band 6.5", or "" when the activity was not scored. */
  text: string;
  /** 0..100 for marked sets. */
  pct: number | null;
  band: number | null;
}

export function attemptScore(a: Pick<Attempt, 'correct' | 'total' | 'band'>): AttemptScore {
  const pct = attemptPct(a);
  if (pct !== null) return { text: `${a.correct ?? 0}/${a.total ?? 0}`, pct: Math.round(pct * 100), band: typeof a.band === 'number' ? a.band : null };
  if (typeof a.band === 'number' && Number.isFinite(a.band)) return { text: `Band ${a.band.toFixed(1)}`, pct: null, band: a.band };
  return { text: '', pct: null, band: null };
}

/** Kinds of activity as the learner says them. */
export const KIND_LABEL: Record<ActivityKind, string> = {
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

/** Activity kind -> the skill key used by the art and colour scopes ('game' is 'games'). */
export function skillOf(kind: ActivityKind | 'any' | null): 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'games' | 'guide' | 'brand' {
  if (kind === null || kind === 'any') return 'brand';
  return kind === 'game' ? 'games' : kind;
}

/* ------------------------------------------------------------------ daily challenge */

/**
 * Id of the games' daily challenge (`DAILY_ID` in features/games/logic/daily.ts). Mirrored here so the dashboard
 * does not pull the exercise engine into its chunk.
 */
export const DAILY_CHALLENGE_ID = 'daily-challenge';

export interface DailyChallengeStatus {
  /** Today's scored go, when played (replays are practice and do not count). */
  result: { correct: number; total: number } | null;
  /** Days in a row with a daily challenge, ending today (or yesterday while today is still open). */
  streak: number;
}

export function dailyChallengeStatus(attempts: readonly Pick<Attempt, 'kind' | 'refId' | 'at' | 'mode' | 'correct' | 'total'>[], today: string, dayOf: (ts: number) => string): DailyChallengeStatus {
  const scored = attempts.filter((a) => a.kind === 'game' && a.refId === DAILY_CHALLENGE_ID && a.mode !== 'practice');
  const days = new Set(scored.map((a) => dayOf(a.at)));
  const mine = scored.find((a) => dayOf(a.at) === today);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day) && streak < 3660) {
    streak += 1;
    day = addDays(day, -1);
  }
  return { result: mine ? { correct: mine.correct ?? 0, total: mine.total ?? 10 } : null, streak };
}
