/**
 * Today's plan: two to five timed blocks built from the learner's target band, test date and minutes a day, and
 * rebuilt every day from their results, so it adapts as bands, mistakes and history change.
 *
 *   const plan = buildDailyPlan({ ...homeCtx, today: '2026-12-04', testDate: '2026-12-20', dailyGoalMin: 30, mistakes });
 *
 * Rules, in order:
 *   - Words due for review come first (a short block).
 *   - The weakest skill against the target (an untried skill before any other) gets the biggest block, with a
 *     concrete unseen item of that skill for the learner's module.
 *   - A question type with repeated open mistakes gets a drill block (the hub filtered to that type).
 *   - Another skill rotates in, the one practised least recently, so all four get time each week. A skill left
 *     alone for a week takes the main slot when the minutes are too short to fit it in beside the weakest.
 *   - Within 21 days of the test a full mock comes round every few days; in the last two days the plan is light
 *     review only. Without a test date (or with one further off) a mock comes round every two weeks.
 *
 * The plan is built from the learner's state as it was at the start of the day (attempts, scores and mistakes from
 * earlier days), so it stays put while they work through it; today's attempts only tick blocks off. Pure and
 * deterministic: the same input gives the same plan, and any variety is seeded by the day.
 */
// The meta module alone: the questions index would pull the whole question UI into the dashboard chunk.
import { QUESTION_TYPE_META } from '@/engine/questions/meta';
import { addDays, daysBetween, daysUntil, dayKey, parseDay } from '@/lib/dates';
import { dailySeed } from '@/lib/random';
import { roundHalf } from '@/lib/scoring';
import { estimateBands, skillGaps, type ActivityKind, type Attempt, type BandEstimates, type BestEntry, type InProgress, type Skill } from '@/store';
import { nextActivity, nextDeck, nextListening, nextMock, task1For, touched } from './activities';
import type { Activity, Bank, HomeCtx } from './types';

/* ------------------------------------------------------------------ shapes */

export type PlanBlockKind = 'words' | 'skill' | 'weak-type' | 'rotation' | 'learn' | 'grammar' | 'mock' | 'review';

export interface PlanBlock {
  /** Stable within the day: 'words', 'main', 'type', 'rotation', 'learn', 'grammar', 'mock', 'warmup', 'article'. */
  id: string;
  kind: PlanBlockKind;
  /** What opens (its `kind` drives the colour and icon). */
  activity: Activity;
  title: string;
  /** Second line: what exactly it is. */
  detail: string;
  minutes: number;
  route: string;
  /** Why it is in today's plan, e.g. "Reading is furthest below your target". */
  why: string;
  /** Finished today. */
  done: boolean;
}

export type PlanPhase = 'normal' | 'mock' | 'final' | 'test-day';

export interface DailyPlan {
  day: string;
  phase: PlanPhase;
  blocks: PlanBlock[];
  /** Sum of the blocks' minutes. */
  minutes: number;
  /** The learner's daily goal in minutes. */
  budget: number;
  /** True when the plan runs past the goal (a skill's shortest item is longer than the goal, or a mock day). */
  over: boolean;
  /** Days to the test (null without a date or once it has passed). */
  daysLeft: number | null;
  /** One line for the card header, e.g. "Built for your 30-minute goal". */
  note: string;
  doneCount: number;
  complete: boolean;
}

/** An entry of the mistakes log, as much of it as the plan reads. */
export interface PlanMistake {
  kind: ActivityKind;
  tag?: string;
  at: number;
  resolved: boolean;
}

export interface PlanInput extends Pick<HomeCtx, 'bank' | 'module' | 'attempts' | 'best' | 'done' | 'inProgress' | 'srs' | 'targetBand'> {
  /** Today's local day key. */
  today: string;
  testDate: string | null;
  dailyGoalMin: number;
  mistakes: readonly PlanMistake[];
  /** Placement bands, used for a skill with no practice yet. */
  placement?: Partial<Record<Skill, number | null>> | null;
}

/* ------------------------------------------------------------------ constants */

const SKILLS: readonly Skill[] = ['listening', 'reading', 'writing', 'speaking'];
const SKILL_LABEL: Record<Skill, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };
const DAY_MS = 86_400_000;
const MAX_BLOCKS = 5;
/** Within this many days of the test, full mocks come round every few days. */
export const MOCK_WINDOW = 21;
/** The last days before the test are light review only. */
export const LIGHT_DAYS = 2;
/** Mock cadence without a near test date. */
export const GENTLE_MOCK_EVERY = 14;
/** A question type needs this many open mistakes before it gets a drill block. */
export const TYPE_MIN_OPEN = 2;
/** A skill untouched for this many days is "left alone this week". */
const STALE_DAYS = 6;
const MOCK_MINUTES = 165;

/* ------------------------------------------------------------------ small helpers */

const fmt = (band: number) => band.toFixed(1);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** Does this attempt count as practice in `skill`? (A full mock counts for all four.) */
function practises(a: Pick<Attempt, 'kind' | 'mode'>, skill: Skill): boolean {
  return a.kind === skill || (a.kind === 'mock' && (!a.mode || a.mode === skill));
}

const isFullMock = (a: Pick<Attempt, 'kind' | 'mode'>) => a.kind === 'mock' && !a.mode;

export function typeLabel(tag: string): string {
  const meta = (QUESTION_TYPE_META as Record<string, { label: string } | undefined>)[tag];
  if (meta) return meta.label;
  const words = tag.replace(/[-_]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The words block is always short. A fixed length keeps the plan steady while the due count falls during the day. */
export const WORDS_MINUTES = 5;

/** How long an activity takes, in whole minutes. */
export function activityMinutes(a: Activity, bank: Bank): number {
  switch (a.kind) {
    case 'reading':
      return 20;
    case 'listening': {
      const set = bank.listening.find((s) => s.id === a.id);
      return set ? Math.max(6, Math.round(set.seconds / 60) + 4) : 10;
    }
    case 'writing':
      return a.route.includes('/task2/') ? 40 : 20;
    case 'speaking':
      return 5;
    case 'vocabulary':
      return 5;
    case 'grammar':
      return 10;
    case 'guide': {
      const article = bank.articles.find((x) => x.id === a.id);
      return article ? Math.max(2, article.minutes) : 5;
    }
    case 'mock':
      return MOCK_MINUTES;
    case 'game':
      return 5;
  }
}

/* ------------------------------------------------------------------ the learner as they were this morning */

interface Morning {
  dayStart: number;
  dayEnd: number;
  before: Attempt[];
  todays: Attempt[];
  bands: BandEstimates;
  /** Skills whose band comes from the placement test (no practice estimate yet): lower confidence. */
  placed: Set<Skill>;
  /** Skills with practice before today. */
  tried: Set<Skill>;
  /** Last day (key) each skill was practised before today. */
  lastDay: Partial<Record<Skill, string>>;
  /** State for picking items: only what existed before today. */
  pickCtx: Pick<HomeCtx, 'bank' | 'module' | 'best' | 'done' | 'inProgress' | 'srs'>;
}

function morningOf(input: PlanInput): Morning {
  const start = parseDay(input.today)?.getTime() ?? 0;
  const end = parseDay(addDays(input.today, 1))?.getTime() ?? start + DAY_MS;
  const before = input.attempts.filter((a) => a.at < start);
  const todays = input.attempts.filter((a) => a.at >= start && a.at < end);

  const practice = estimateBands(before, input.module);
  // Practice comes first; the placement test fills a skill with no practice estimate yet.
  const bands: BandEstimates = { listening: practice.listening, reading: practice.reading, writing: practice.writing, speaking: practice.speaking, overall: practice.overall };
  const placed = new Set<Skill>();
  for (const skill of SKILLS) {
    const seeded = input.placement?.[skill];
    if (bands[skill] === null && typeof seeded === 'number' && Number.isFinite(seeded) && seeded > 0) {
      bands[skill] = Math.min(9, roundHalf(seeded));
      placed.add(skill);
    }
  }

  const tried = new Set<Skill>();
  const lastDay: Partial<Record<Skill, string>> = {};
  for (const a of before) {
    for (const skill of SKILLS) {
      if (!practises(a, skill)) continue;
      tried.add(skill);
      const day = dayKey(a.at);
      const prev = lastDay[skill];
      if (prev === undefined || day > prev) lastDay[skill] = day;
    }
  }

  // Items touched before today: anything attempted before today keeps its score; today's work is left out so the
  // items picked this morning stay picked.
  const earlierKeys = new Set(before.map((a) => `${a.kind}/${a.refId}`));
  const best: Record<string, BestEntry> = {};
  for (const [key, entry] of Object.entries(input.best)) if (entry.at < start || earlierKeys.has(key)) best[key] = entry;
  const done: Record<string, number> = {};
  for (const [key, at] of Object.entries(input.done)) if (at < start) done[key] = at;
  const inProgress: Record<string, InProgress> = {};
  for (const [key, entry] of Object.entries(input.inProgress)) if (entry.at < start) inProgress[key] = entry;

  return { dayStart: start, dayEnd: end, before, todays, bands, placed, tried, lastDay, pickCtx: { bank: input.bank, module: input.module, best, done, inProgress, srs: input.srs } };
}

/* ------------------------------------------------------------------ choosing */

interface MainChoice {
  skill: Skill;
  why: string;
}

/** The weakest skill against the target, an untried one first (the weakest placement band among those). */
export function weakestSkill(bands: BandEstimates, tried: ReadonlySet<Skill>, targetBand: number, placed: ReadonlySet<Skill> = new Set()): MainChoice {
  const target = Number.isFinite(targetBand) ? targetBand : 7;
  const untried = SKILLS.filter((s) => !tried.has(s));
  if (untried.length > 0) {
    const gapOf = (s: Skill) => (bands[s] === null ? Infinity : target - (bands[s] ?? 0));
    const skill = [...untried].sort((a, b) => gapOf(b) - gapOf(a) || SKILLS.indexOf(a) - SKILLS.indexOf(b))[0] ?? 'listening';
    const band = bands[skill];
    return { skill, why: band === null ? `You have not tried ${SKILL_LABEL[skill]} yet` : `Your first ${SKILL_LABEL[skill]} practice; your placement test put it at about ${fmt(band)}` };
  }
  const gaps = skillGaps(bands, target);
  const top = gaps[0];
  const skill = top?.skill ?? 'listening';
  if (!top || top.band === null) return { skill, why: `${SKILL_LABEL[skill]} still needs an estimate` };
  const source = placed.has(skill) ? ' (from your placement test)' : '';
  if ((top.gap ?? 0) > 0) return { skill, why: `${SKILL_LABEL[skill]} is furthest below your target: about ${fmt(top.band)}${source} against ${fmt(target)}` };
  return { skill, why: `Every skill is at your target; ${SKILL_LABEL[skill]} is the one to keep sharp` };
}

/** Other skills in rotation order: untried first, then least recently practised, ties settled by the day. */
function rotationOrder(m: Morning, today: string, exclude: ReadonlySet<Skill>): Skill[] {
  const seed = dailySeed(today, 'plan-rotation');
  const tie = (s: Skill) => (SKILLS.indexOf(s) + seed) % SKILLS.length;
  const age = (s: Skill) => {
    const last = m.lastDay[s];
    return last === undefined ? Infinity : daysBetween(last, today);
  };
  return SKILLS.filter((s) => !exclude.has(s)).sort((a, b) => {
    const ua = m.tried.has(a) ? 1 : 0;
    const ub = m.tried.has(b) ? 1 : 0;
    return ua - ub || age(b) - age(a) || tie(a) - tie(b);
  });
}

function rotationWhy(m: Morning, skill: Skill, today: string): string {
  if (!m.tried.has(skill)) return `Time to try ${SKILL_LABEL[skill]}`;
  const last = m.lastDay[skill];
  const days = last === undefined ? 0 : daysBetween(last, today);
  if (days >= 7) return `${SKILL_LABEL[skill]} has had no practice for a week`;
  if (days >= 3) return `${SKILL_LABEL[skill]} has had no practice for ${days} days`;
  return 'Keeps all four skills moving this week';
}

/** A concrete item of `skill` that fits in `room` minutes when one does (Writing falls back to the shorter task). */
function pickItem(m: Morning, skill: Skill, room: number): { activity: Activity; minutes: number } {
  const activity = nextActivity(m.pickCtx, skill);
  const minutes = activityMinutes(activity, m.pickCtx.bank);
  if (skill === 'writing' && minutes > room) {
    const t1 = task1For(m.pickCtx.bank, m.pickCtx.module);
    const item = t1.items.find((i) => !touched(m.pickCtx, 'writing', i.id)) ?? t1.items[0];
    if (item) {
      const letter = t1.kind === 'letter';
      const short: Activity = { kind: 'writing', id: item.id, title: item.title, route: `/writing/${letter ? 'letter' : 'task1'}/${item.id}`, meta: letter ? 'Task 1 letter · 20 min' : 'Task 1 report · 20 min' };
      return { activity: short, minutes: activityMinutes(short, m.pickCtx.bank) };
    }
  }
  return { activity, minutes };
}

/** Open mistakes from before today, by skill and question type, most open first. Reading and Listening only. */
export function openTypes(mistakes: readonly PlanMistake[], before = Infinity): { skill: 'reading' | 'listening'; tag: string; open: number }[] {
  const counts = new Map<string, { skill: 'reading' | 'listening'; tag: string; open: number }>();
  for (const x of mistakes) {
    if (x.resolved || !x.tag || x.at >= before || (x.kind !== 'reading' && x.kind !== 'listening')) continue;
    const key = `${x.kind}|${x.tag}`;
    const row = counts.get(key) ?? { skill: x.kind, tag: x.tag, open: 0 };
    row.open += 1;
    counts.set(key, row);
  }
  return [...counts.values()].sort((a, b) => b.open - a.open || a.skill.localeCompare(b.skill) || a.tag.localeCompare(b.tag));
}

/** The question type to drill: the most open mistakes (at least two) on a type the bank has sets for. */
function weakType(input: PlanInput, m: Morning): { skill: 'reading' | 'listening'; tag: string; open: number } | undefined {
  const readingTypes = new Set(input.bank.reading.filter((r) => r.module === input.module || !input.bank.reading.some((x) => x.module === input.module)).flatMap((r) => r.types as string[]));
  const listeningTypes = new Set(input.bank.listening.flatMap((s) => s.types as string[]));
  return openTypes(input.mistakes, m.dayStart).find((row) => row.open >= TYPE_MIN_OPEN && (row.skill === 'reading' ? readingTypes : listeningTypes).has(row.tag));
}

/* ------------------------------------------------------------------ blocks */

type Draft = Omit<PlanBlock, 'done'>;

function block(id: string, kind: PlanBlockKind, activity: Activity, minutes: number, why: string, detail = activity.meta): Draft {
  return { id, kind, activity, title: activity.title, detail, minutes, route: activity.route, why };
}

const isReview = (a: Pick<Attempt, 'kind' | 'mode' | 'refId'>) => a.kind === 'vocabulary' && (a.mode === 'review' || a.refId === 'review');

/** Words due for review, or a review already done today (so the block stays, ticked, once nothing is due). */
function wordsBlock(input: PlanInput, m: Morning): Draft | undefined {
  const due = input.srs.due;
  if (due <= 0 && !m.todays.some(isReview)) return undefined;
  const activity: Activity = { kind: 'vocabulary', id: 'review', title: 'Review your words', route: '/vocabulary/review', meta: due > 0 ? `${plural(due, 'word')} due` : 'All caught up' };
  const why = due > 0 ? `${plural(due, 'word is', 'words are')} due today; a quick review stops them slipping` : 'Reviews keep new words from slipping';
  return block('words', 'words', activity, WORDS_MINUTES, why);
}

function learnBlock(input: PlanInput): Draft | undefined {
  const deck = nextDeck(input);
  if (!deck) return undefined;
  const activity: Activity = { kind: 'vocabulary', id: deck.id, title: 'Learn 10 new words', route: `/vocabulary/learn/${deck.id}`, meta: `${deck.title} · flashcards` };
  return block('learn', 'learn', activity, 5, 'Ten new words a day keeps your vocabulary growing');
}

function grammarBlock(m: Morning): Draft | undefined {
  const activity = nextActivity(m.pickCtx, 'grammar');
  if (!activity.id) return undefined;
  return block('grammar', 'grammar', activity, activityMinutes(activity, m.pickCtx.bank), 'Grammar range lifts both Writing and Speaking');
}

function mainBlock(m: Morning, choice: MainChoice, room: number): Draft {
  const { activity, minutes } = pickItem(m, choice.skill, room);
  return block('main', 'skill', { ...activity }, minutes, choice.why);
}

function typeBlock(row: { skill: 'reading' | 'listening'; tag: string; open: number }): Draft {
  const label = typeLabel(row.tag);
  const route = `/${row.skill}?type=${encodeURIComponent(row.tag)}`;
  const activity: Activity = { kind: row.skill, id: '', title: `Drill ${label}`, route, meta: `${SKILL_LABEL[row.skill]} sets with this question type` };
  return block('type', 'weak-type', activity, row.skill === 'reading' ? 20 : 10, `${plural(row.open, 'open mistake')} on ${label}`);
}

/* ------------------------------------------------------------------ phases */

/** Days since the last full mock before today, or null when there has been none. */
function daysSinceMock(m: Morning, today: string): number | null {
  const last = m.before.find(isFullMock);
  return last ? daysBetween(dayKey(last.at), today) : null;
}

/** How often a full mock comes round, in days, for the days left (null: no mock days in this phase). */
export function mockCadence(daysLeft: number | null): number {
  if (daysLeft === null || daysLeft > MOCK_WINDOW) return GENTLE_MOCK_EVERY;
  return daysLeft <= 10 ? 3 : 4;
}

function isMockDay(input: PlanInput, m: Morning, daysLeft: number | null): boolean {
  if (!nextMock(m.pickCtx).id) return false;
  const near = daysLeft !== null && daysLeft <= MOCK_WINDOW;
  // Without a near test date, a mock waits until every skill has been tried at least once.
  if (!near && SKILLS.some((s) => !m.tried.has(s))) return false;
  let since = daysSinceMock(m, input.today);
  // Never sat one: near the test, today is the day; otherwise the first comes after two weeks of practice.
  if (since === null) {
    if (near) return true;
    const first = m.before[m.before.length - 1];
    since = first ? daysBetween(dayKey(first.at), input.today) : 0;
  }
  return since >= mockCadence(daysLeft);
}

function testDayArticle(m: Morning): Activity | undefined {
  const list = m.pickCtx.bank.articles.filter((a) => a.section === 'test-day');
  const article = list.find((a) => m.pickCtx.done[`guide/${a.id}`] === undefined) ?? list[0];
  if (!article) return undefined;
  return { kind: 'guide', id: article.id, title: article.title, route: `/guide/article/${article.id}`, meta: `${article.minutes} min read` };
}

function lightPlan(input: PlanInput, m: Morning, daysLeft: number, budget: number): Draft[] {
  const out: Draft[] = [];
  const testDay = daysLeft === 0;
  const words = wordsBlock(input, m);
  if (words) out.push(words);
  const used = () => out.reduce((s, b) => s + b.minutes, 0);
  const article = testDayArticle(m);
  if (article) {
    const why = testDay ? 'A calm read before you go in' : 'Know exactly what happens on the day';
    out.push(block('article', 'review', article, activityMinutes(article, m.pickCtx.bank), why));
  }
  if (!testDay) {
    const warm = nextListening(m.pickCtx);
    const minutes = activityMinutes(warm, m.pickCtx.bank);
    if (warm.id && (used() + minutes <= budget || out.length < 2)) {
      out.splice(out.length > 0 && out[0]?.id === 'words' ? 1 : 0, 0, block('warmup', 'review', warm, minutes, 'One short part keeps your ear in, without tiring you out'));
    }
  }
  if (out.length === 0) {
    const learn = learnBlock(input);
    if (learn) out.push(learn);
  }
  return out;
}

function normalPlan(input: PlanInput, m: Morning, budget: number, main: MainChoice): Draft[] {
  const out: Draft[] = [];
  const used = () => out.reduce((s, b) => s + b.minutes, 0);
  const room = () => budget - used();
  const fits = (d: Draft | undefined): d is Draft => d !== undefined && d.minutes <= room() && out.length < MAX_BLOCKS;

  const words = wordsBlock(input, m);
  if (words) out.push(words);
  out.push(mainBlock(m, main, room()));

  const row = weakType(input, m);
  if (row) {
    const t = typeBlock(row);
    if (fits(t)) out.push(t);
  }

  const inPlan = new Set<Skill>(out.flatMap((b) => (SKILLS as readonly string[]).includes(b.activity.kind) ? [b.activity.kind as Skill] : []));
  for (const skill of rotationOrder(m, input.today, inPlan)) {
    const { activity, minutes } = pickItem(m, skill, room());
    const d = block('rotation', 'rotation', activity, minutes, rotationWhy(m, skill, input.today));
    if (fits(d)) {
      out.push(d);
      break;
    }
  }

  if (!words) {
    const learn = learnBlock(input);
    if (fits(learn)) out.push(learn);
  }
  const grammar = grammarBlock(m);
  if (fits(grammar)) out.push(grammar);

  // At least two blocks: a short one goes in even when the goal is already used up.
  if (out.length < 2) {
    const extra = (words ? undefined : learnBlock(input)) ?? grammarBlock(m);
    if (extra) out.push(extra);
  }
  return out;
}

/** A skill left alone for a week that today's plan does not reach, if any (the oldest first). */
function staleSkill(m: Morning, today: string, blocks: readonly Draft[]): Skill | undefined {
  const inPlan = new Set(blocks.map((b) => b.activity.kind as string));
  return SKILLS.filter((s) => m.tried.has(s) && !inPlan.has(s))
    .map((s) => ({ s, age: daysBetween(m.lastDay[s] ?? today, today) }))
    .filter((x) => x.age >= STALE_DAYS)
    .sort((a, b) => b.age - a.age || SKILLS.indexOf(a.s) - SKILLS.indexOf(b.s))[0]?.s;
}

/* ------------------------------------------------------------------ done-marking */

function blockMatches(b: Draft, a: Attempt): boolean {
  switch (b.kind) {
    case 'words':
      return isReview(a);
    case 'learn':
      return a.kind === 'vocabulary' && !isReview(a);
    case 'mock':
      return isFullMock(a);
    case 'grammar':
      return a.kind === 'grammar';
    default:
      if (b.activity.kind === 'guide') return a.kind === 'guide' && a.refId === b.activity.id;
      return SKILLS.includes(b.activity.kind as Skill) ? practises(a, b.activity.kind as Skill) && !isFullMock(a) : a.kind === b.activity.kind;
  }
}

/**
 * Ticks blocks finished today. Each of today's attempts ticks one block at most: one that opened exactly that item
 * first, then any block it fits (so a passage picked from the hub still counts). Read-only items (an article, a
 * lesson) also count when they were marked done today.
 */
export function markDone(blocks: readonly Draft[], todays: readonly Attempt[], done: Record<string, number>, dayStart: number, dayEnd: number): PlanBlock[] {
  const result = blocks.map((b) => {
    const key = b.activity.id ? `${b.activity.kind}/${b.activity.id}` : '';
    const read = key !== '' && (b.activity.kind === 'guide' || b.activity.kind === 'grammar') && (done[key] ?? -1) >= dayStart && (done[key] ?? Infinity) < dayEnd;
    return { ...b, done: read };
  });
  const used = new Set<string>();
  // Oldest first, so the first thing done today ticks the first block it fits.
  const pool = [...todays].sort((a, b) => a.at - b.at);
  const claim = (exact: boolean) => {
    for (const b of result) {
      if (b.done) continue;
      const hit = pool.find((a) => !used.has(a.id) && blockMatches(b, a) && (!exact || (b.activity.id !== '' && a.refId === b.activity.id)));
      if (hit) {
        used.add(hit.id);
        b.done = true;
      }
    }
  };
  claim(true);
  claim(false);
  return result;
}

/* ------------------------------------------------------------------ the plan */

export function buildDailyPlan(input: PlanInput): DailyPlan {
  const m = morningOf(input);
  const budget = Math.max(5, Math.round(Number.isFinite(input.dailyGoalMin) ? input.dailyGoalMin : 10));
  const raw = daysUntil(input.testDate, input.today);
  const daysLeft = raw !== null && raw >= 0 ? raw : null;

  let phase: PlanPhase = 'normal';
  let drafts: Draft[];
  if (daysLeft !== null && daysLeft <= LIGHT_DAYS) {
    phase = daysLeft === 0 ? 'test-day' : 'final';
    drafts = lightPlan(input, m, daysLeft, budget);
  } else if (isMockDay(input, m, daysLeft)) {
    phase = 'mock';
    const mock = nextMock(m.pickCtx);
    const why =
      daysLeft !== null && daysLeft <= MOCK_WINDOW
        ? `Your test is in ${plural(daysLeft, 'day')}: a full timed mock every ${mockCadence(daysLeft)} days builds stamina`
        : 'A full mock every two weeks shows how far you have come';
    const words = wordsBlock(input, m);
    drafts = [...(words ? [words] : []), block('mock', 'mock', mock, MOCK_MINUTES, why)];
  } else {
    const weakest = weakestSkill(m.bands, m.tried, input.targetBand, m.placed);
    drafts = normalPlan(input, m, budget, weakest);
    const stale = staleSkill(m, input.today, drafts);
    if (stale && m.tried.has(weakest.skill)) {
      drafts = normalPlan(input, m, budget, { skill: stale, why: rotationWhy(m, stale, input.today) });
    }
  }

  const blocks = markDone(drafts, m.todays, input.done, m.dayStart, m.dayEnd);
  const minutes = blocks.reduce((s, b) => s + b.minutes, 0);
  const doneCount = blocks.filter((b) => b.done).length;
  return {
    day: input.today,
    phase,
    blocks,
    minutes,
    budget,
    over: minutes > budget,
    daysLeft,
    note: planNote(phase, daysLeft, budget),
    doneCount,
    complete: blocks.length > 0 && doneCount === blocks.length,
  };
}

function planNote(phase: PlanPhase, daysLeft: number | null, budget: number): string {
  if (phase === 'test-day') return "It's test day. Light review only";
  if (phase === 'final') return `Your test is in ${plural(daysLeft ?? 0, 'day')}. Light review only`;
  if (phase === 'mock') return 'Mock day: sit a full test in one go if you can';
  return `Built for your ${budget}-minute goal`;
}
