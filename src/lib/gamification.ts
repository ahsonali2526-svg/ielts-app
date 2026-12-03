/**
 * Game rules: XP, levels, streaks, daily goal, daily quests and badges. Everything here is pure (no stores, no
 * clock, no storage) so the rules are easy to test and to tune. The stores in src/store apply them.
 *
 * Design notes from docs/research/vocab-grammar-learning.md (1.7, 4.7, 5.4): points are tied to learning actions,
 * streaks come with freezes because a broken streak demotivates more than a missed day, there are no lives and no
 * random rewards, and progress is shown as mastery as well as points.
 */
import { addDays, dayKey, daysBetween, startOfWeek, weekdayLabel } from './dates';
import { dailySeed, shuffle } from './random';

export type ActivityKind = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'game' | 'guide';
export type Module = 'academic' | 'general';

export const ACTIVITY_KINDS: readonly ActivityKind[] = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'game', 'guide'];

export function isActivityKind(value: unknown): value is ActivityKind {
  return typeof value === 'string' && (ACTIVITY_KINDS as readonly string[]).includes(value);
}

/** The parts of an attempt the game rules look at. A full `Attempt` fits. */
export interface AttemptLike {
  kind: ActivityKind;
  refId?: string;
  correct?: number;
  total?: number;
  seconds?: number;
  mode?: string;
  band?: number;
  detail?: Record<string, unknown>;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const positive = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0);

/* ------------------------------------------------------------------ XP */

/**
 * The whole XP table:
 *
 * | Activity                                         | XP                                              |
 * |--------------------------------------------------|-------------------------------------------------|
 * | Any finished activity                            | 10 base                                         |
 * | Writing task                                     | 30 base (long, effortful)                       |
 * | Speaking session                                 | 20 base                                         |
 * | Mock test (or one of its sections)               | 40 base                                         |
 * | Each correct answer                              | +2 (first 80 answers count)                     |
 * | Each correct answer in a game                    | +1 (first 20 count)                             |
 * | Score of 90% or more, 5 questions or more        | +20 bonus                                       |
 * | Guide article or lesson read                     | 5                                               |
 * | Flashcard session                                | 1 per card, at most 30 per session              |
 * | Daily quest completed                            | the quest's own XP (10 to 30)                   |
 */
export const XP_RULES = {
  base: 10,
  writingBase: 30,
  speakingBase: 20,
  mockBase: 40,
  perCorrect: 2,
  correctCap: 80,
  gamePerCorrect: 1,
  gameCorrectCap: 20,
  bonus: 20,
  bonusPct: 0.9,
  bonusMinTotal: 5,
  read: 5,
  flashcard: 1,
  flashcardCap: 30,
} as const;

/** Words in a vocabulary attempt's `mode` (or `refId`) that mark a self-rated flashcard session, not a marked quiz. */
const FLASHCARD_HINT = /(^|[^a-z])(review|learn|flashcards?|cards|srs)([^a-z]|$)/i;

/** Self-rated flashcard sessions (`mode: 'review' | 'learn' | 'flashcards'`) earn per card and never count as "perfect". */
export function isFlashcardSession(a: AttemptLike): boolean {
  if (a.kind !== 'vocabulary') return false;
  return FLASHCARD_HINT.test(a.mode ?? '') || (a.mode === undefined && FLASHCARD_HINT.test(a.refId ?? ''));
}

/** A marked set of 5 or more questions with every answer right. */
export function isPerfect(a: AttemptLike): boolean {
  const total = positive(a.total);
  return !isFlashcardSession(a) && total >= 5 && positive(a.correct) >= total;
}

/** XP earned by one finished activity (see the table above). */
export function xpFor(a: AttemptLike): number {
  const correct = Math.floor(positive(a.correct));
  const total = Math.floor(positive(a.total));
  if (a.kind === 'guide') return XP_RULES.read;
  if (isFlashcardSession(a)) return clamp(Math.max(total, correct) * XP_RULES.flashcard, 1, XP_RULES.flashcardCap);
  const base = a.kind === 'mock' ? XP_RULES.mockBase : a.kind === 'writing' ? XP_RULES.writingBase : a.kind === 'speaking' ? XP_RULES.speakingBase : XP_RULES.base;
  const answers = a.kind === 'game' ? Math.min(correct, XP_RULES.gameCorrectCap) * XP_RULES.gamePerCorrect : Math.min(correct, XP_RULES.correctCap) * XP_RULES.perCorrect;
  const bonus = total >= XP_RULES.bonusMinTotal && correct / total >= XP_RULES.bonusPct ? XP_RULES.bonus : 0;
  return base + answers + bonus;
}

/* ------------------------------------------------------------------ levels */

export interface LevelDef {
  level: number;
  title: string;
  /** XP needed to reach this level. */
  xp: number;
  /** Altitude in metres, for the climb graphic: Cloud Nine floats at 9,000 m. */
  altitude: number;
}

const LEVEL_TITLES = [
  'Ground Crew', 'Runway', 'Lift-off', 'Treetops', 'Kite Flyer', 'Hilltop', 'Hot-air Balloon', 'Low Cloud', 'Glider', 'Mountain Peak',
  'Tailwind', 'Cruising Altitude', 'Above the Clouds', 'Jet Stream', 'Sky High', 'Stratosphere', 'Silver Lining', 'Aurora', 'Cloud Eight', 'Cloud Nine',
] as const;

const ALTITUDES = [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 3700, 4400, 5100, 5800, 6500, 7200, 7800, 8300, 8700, 9000] as const;

/** 20 levels. Each one needs 50 XP more than the one before: 100, 150, 200 ... so early levels come quickly. */
export const LEVELS: readonly LevelDef[] = LEVEL_TITLES.map((title, i) => ({ level: i + 1, title, xp: 25 * i * (i + 3), altitude: ALTITUDES[i] ?? 0 }));

export interface LevelInfo {
  level: number;
  title: string;
  /** XP at which this level started. */
  floor: number;
  /** XP at which the next level starts; `null` at the top level. */
  next: number | null;
  /** 0..1 of the way through this level (1 at the top level). */
  progress: number;
  altitude: number;
}

export function levelFor(xp: number): LevelInfo {
  const points = positive(xp);
  let index = 0;
  for (let i = 0; i < LEVELS.length; i += 1) if (points >= (LEVELS[i]?.xp ?? Infinity)) index = i;
  const current = LEVELS[index] ?? { level: 1, title: LEVEL_TITLES[0], xp: 0, altitude: 0 };
  const following = LEVELS[index + 1];
  const progress = following ? clamp((points - current.xp) / (following.xp - current.xp), 0, 1) : 1;
  return { level: current.level, title: current.title, floor: current.xp, next: following ? following.xp : null, progress, altitude: current.altitude };
}

/* ------------------------------------------------------------------ streak */

export interface Streak {
  current: number;
  best: number;
  lastDay: string | null;
  freezes: number;
}

export const STREAK_RULES = {
  /** One freeze is earned every time the streak reaches a multiple of this many days. */
  freezeEvery: 7,
  maxFreezes: 2,
  /** New learners start with one freeze so a single early slip does not cost them their first streak. */
  startFreezes: 1,
  milestones: [3, 7, 14, 21, 30, 50, 60, 100, 150, 200, 365],
} as const;

export interface StreakRoll {
  streak: Streak;
  /** same: already counted today. started: first day or a restart after a break. extended: next day in a row. saved: a freeze covered the gap. */
  change: 'same' | 'started' | 'extended' | 'saved';
  /** Calendar days since the last active day (0 for the first ever activity). */
  gap: number;
  usedFreezes: number;
  earnedFreeze: boolean;
  /** The new streak length is one worth celebrating. */
  milestone: boolean;
  /** A streak of 2 or more days was lost. */
  broken: boolean;
}

/** Apply "the learner was active on `todayKey`" to a streak, with full detail about what happened. */
export function rollStreak(streak: Streak, todayKey: string): StreakRoll {
  const same: StreakRoll = { streak, change: 'same', gap: 0, usedFreezes: 0, earnedFreeze: false, milestone: false, broken: false };
  const gap = streak.lastDay ? daysBetween(streak.lastDay, todayKey) : 0;
  // Same day, or the clock went backwards (travel, a changed system date): never punish that.
  if (streak.lastDay && gap <= 0) return same;

  const missed = streak.lastDay ? gap - 1 : 0;
  let current = 1;
  let freezes = clamp(Math.floor(positive(streak.freezes)), 0, STREAK_RULES.maxFreezes);
  let change: StreakRoll['change'] = 'started';
  let usedFreezes = 0;
  if (streak.lastDay && missed === 0) {
    current = streak.current + 1;
    change = 'extended';
  } else if (streak.lastDay && missed <= freezes && streak.current > 0) {
    // Each missed day uses one freeze; the frozen days do not add to the count.
    current = streak.current + 1;
    freezes -= missed;
    usedFreezes = missed;
    change = 'saved';
  }
  const earnedFreeze = current % STREAK_RULES.freezeEvery === 0 && freezes < STREAK_RULES.maxFreezes;
  if (earnedFreeze) freezes += 1;
  return {
    streak: { current, best: Math.max(positive(streak.best), current), lastDay: todayKey, freezes },
    change,
    gap,
    usedFreezes,
    earnedFreeze,
    milestone: (STREAK_RULES.milestones as readonly number[]).includes(current),
    broken: change === 'started' && streak.current >= 2,
  };
}

/** The streak after an activity on `todayKey`: consecutive local days, freezes cover missed days, 7-day runs earn one. */
export function nextStreak(streak: Streak, todayKey: string): Streak {
  return rollStreak(streak, todayKey).streak;
}

export interface StreakStatus {
  /** The number to show: 0 once the streak is lost, even before the next activity resets the stored value. */
  count: number;
  doneToday: boolean;
  /** Still alive, but only if the learner practises today. */
  atRisk: boolean;
  freezes: number;
}

/** What to display for a stored streak on `todayKey`. */
export function streakStatus(streak: Streak, todayKey: string): StreakStatus {
  const freezes = clamp(Math.floor(positive(streak.freezes)), 0, STREAK_RULES.maxFreezes);
  if (!streak.lastDay || streak.current <= 0) return { count: 0, doneToday: false, atRisk: false, freezes };
  const gap = daysBetween(streak.lastDay, todayKey);
  if (gap <= 0) return { count: streak.current, doneToday: true, atRisk: false, freezes };
  const alive = gap - 1 <= freezes;
  return { count: alive ? streak.current : 0, doneToday: false, atRisk: alive, freezes };
}

/* ------------------------------------------------------------------ days, goal, week */

export interface DayStat {
  xp: number;
  seconds: number;
  activities: number;
}

export interface GoalStatus {
  /** Seconds practised today. */
  seconds: number;
  /** Seconds needed to meet the goal. */
  target: number;
  /** 0..1, capped at 1. */
  pct: number;
  done: boolean;
}

export function goalToday(days: Record<string, DayStat>, dailyGoalMin: number, todayKey: string = dayKey()): GoalStatus {
  const seconds = positive(days[todayKey]?.seconds);
  const target = Math.max(60, Math.round(positive(dailyGoalMin) * 60));
  return { seconds, target, pct: clamp(seconds / target, 0, 1), done: seconds >= target };
}

export interface WeekDay extends DayStat {
  day: string;
  /** "Mon" ... "Sun". */
  label: string;
  /** The learner practised that day (the day has an entry, even if it was only a few flashcards). */
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
}

/** The current week, Monday to Sunday, for the week strip on the dashboard. */
export function weekActivity(days: Record<string, DayStat>, todayKey: string = dayKey()): WeekDay[] {
  const monday = startOfWeek(todayKey);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const stat = days[day];
    const xp = positive(stat?.xp);
    const seconds = positive(stat?.seconds);
    const activities = positive(stat?.activities);
    return { day, label: weekdayLabel(day), xp, seconds, activities, active: stat !== undefined, isToday: day === todayKey, isFuture: daysBetween(todayKey, day) > 0 };
  });
}

/** Lifetime totals from the day log. */
export function lifetimeTotals(days: Record<string, DayStat>): { activeDays: number; seconds: number; xp: number; activities: number } {
  let activeDays = 0;
  let seconds = 0;
  let xp = 0;
  let activities = 0;
  for (const stat of Object.values(days)) {
    activeDays += 1;
    seconds += positive(stat.seconds);
    xp += positive(stat.xp);
    activities += positive(stat.activities);
  }
  return { activeDays, seconds, xp, activities };
}

export interface HeatCell extends DayStat {
  day: string;
  /** Shade: 0 no practice, 1 some, 2 half the daily goal, 3 goal met, 4 twice the goal. */
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

/**
 * A practice calendar for a heatmap: `weeks` columns, oldest first, each holding Monday to Sunday and ending with
 * the current week. Each day's `level` compares its minutes with the daily goal, so the colours mean the same thing
 * for a 5 minute and a 30 minute learner.
 */
export function activityHeatmap(days: Record<string, DayStat>, weeks = 12, todayKey: string = dayKey(), dailyGoalMin = 10): HeatCell[][] {
  const count = clamp(Math.floor(positive(weeks)) || 1, 1, 104);
  const goal = Math.max(60, Math.round(positive(dailyGoalMin) * 60));
  const first = addDays(startOfWeek(todayKey), -7 * (count - 1));
  return Array.from({ length: count }, (_, w) =>
    Array.from({ length: 7 }, (_, d): HeatCell => {
      const day = addDays(first, w * 7 + d);
      const stat = days[day];
      const seconds = positive(stat?.seconds);
      const level = !stat ? 0 : seconds >= goal * 2 ? 4 : seconds >= goal ? 3 : seconds >= goal / 2 ? 2 : 1;
      return { day, xp: positive(stat?.xp), seconds, activities: positive(stat?.activities), level, isToday: day === todayKey, isFuture: daysBetween(todayKey, day) > 0 };
    }),
  );
}

/* ------------------------------------------------------------------ counters */

/** Longest time one activity may add to the day (a tab left open over lunch is not three hours of study). */
const MAX_ACTIVITY_SECONDS = 3 * 60 * 60;

/** `mode` values that mark a mock attempt as a single section rather than a full test. */
export const MOCK_SECTIONS = ['listening', 'reading', 'writing', 'speaking'] as const;

/**
 * The counters one finished activity adds to. The same keys are kept twice by the game store: for all time
 * (`counters`, used by badges) and for today (`today.counters`, used by quests).
 *
 *   activities, seconds, correct, answers, perfect, `<kind>.sets`, `<kind>.pass80`, `<kind>.unique`, writing.words,
 *   guide.read, mock.full
 *
 * Counters that come from elsewhere: vocab.reviews, vocab.new, vocab.learned (flashcards), `<kind>.read` and
 * `<kind>.unique` for items marked as read, goal.days, comeback, quests.done.
 */
export function countersFor(a: AttemptLike & { first?: boolean }): Record<string, number> {
  const out: Record<string, number> = { activities: 1, [`${a.kind}.sets`]: 1 };
  const seconds = Math.min(Math.round(positive(a.seconds)), MAX_ACTIVITY_SECONDS);
  if (seconds > 0) out.seconds = seconds;
  if (a.first) out[`${a.kind}.unique`] = 1;
  if (a.kind === 'guide') out['guide.read'] = 1;
  // A mock attempt with a section `mode` is one timed section; anything else is a whole test.
  if (a.kind === 'mock' && !(MOCK_SECTIONS as readonly string[]).includes(a.mode ?? '')) out['mock.full'] = 1;
  if (a.kind === 'writing') {
    const words = Math.floor(positive(a.detail?.words));
    if (words > 0) out['writing.words'] = words;
  }
  if (isFlashcardSession(a)) return out;
  const correct = Math.floor(positive(a.correct));
  const total = Math.floor(positive(a.total));
  if (correct > 0) out.correct = correct;
  if (total > 0) out.answers = total;
  if (total >= 3 && correct / total >= 0.8) out[`${a.kind}.pass80`] = 1;
  if (isPerfect(a)) out.perfect = 1;
  return out;
}

/** Add `add` into a copy of `base`. */
export function addCounters(base: Record<string, number>, add: Record<string, number>): Record<string, number> {
  const out = { ...base };
  for (const [key, by] of Object.entries(add)) {
    if (Number.isFinite(by) && by !== 0) out[key] = positive(out[key]) + by;
  }
  return out;
}

/** Counters for a list of attempts (e.g. everything done today). */
export function tallyAttempts(attempts: readonly AttemptLike[]): Record<string, number> {
  return attempts.reduce<Record<string, number>>((acc, a) => addCounters(acc, countersFor(a)), {});
}

/* ------------------------------------------------------------------ daily quests */

export type QuestKind = ActivityKind | 'any';

export interface Quest {
  id: string;
  title: string;
  /** The skill it belongs to (for icon and colour); 'any' for quests that any practice counts towards. */
  kind: QuestKind;
  target: number;
  xp: number;
  /** Counter the quest watches (see `countersFor`), or the derived metrics 'minutes' and 'skills'. */
  metric: string;
  /** Route that lets the learner work on it. */
  to: string;
}

interface QuestDef extends Quest {
  tier: 'quick' | 'core' | 'stretch';
  /** Title used for General Training learners when it differs. */
  generalTitle?: string;
}

const QUEST_POOL: readonly QuestDef[] = [
  { id: 'flashcards-20', tier: 'quick', kind: 'vocabulary', title: 'Review 20 flashcards', metric: 'vocab.reviews', target: 20, xp: 20, to: '/vocabulary/review' },
  { id: 'new-words-10', tier: 'quick', kind: 'vocabulary', title: 'Learn 10 new words', metric: 'vocab.new', target: 10, xp: 20, to: '/vocabulary' },
  { id: 'play-game', tier: 'quick', kind: 'game', title: 'Play a word game', metric: 'game.sets', target: 1, xp: 15, to: '/games' },
  { id: 'read-guide', tier: 'quick', kind: 'guide', title: 'Read a guide article', metric: 'guide.read', target: 1, xp: 10, to: '/guide' },
  { id: 'speak-once', tier: 'quick', kind: 'speaking', title: 'Record a speaking answer', metric: 'speaking.sets', target: 1, xp: 20, to: '/speaking' },
  { id: 'correct-20', tier: 'quick', kind: 'any', title: 'Answer 20 questions correctly', metric: 'correct', target: 20, xp: 20, to: '/path' },

  { id: 'reading-set', tier: 'core', kind: 'reading', title: 'Finish a reading passage', generalTitle: 'Finish a reading section', metric: 'reading.sets', target: 1, xp: 25, to: '/reading' },
  { id: 'listening-set', tier: 'core', kind: 'listening', title: 'Complete a listening part', metric: 'listening.sets', target: 1, xp: 25, to: '/listening' },
  { id: 'grammar-80', tier: 'core', kind: 'grammar', title: 'Score 80% or more on a grammar set', metric: 'grammar.pass80', target: 1, xp: 25, to: '/grammar' },
  { id: 'minutes-15', tier: 'core', kind: 'any', title: 'Practise for 15 minutes', metric: 'minutes', target: 15, xp: 20, to: '/path' },
  { id: 'two-skills', tier: 'core', kind: 'any', title: 'Practise two different skills', metric: 'skills', target: 2, xp: 20, to: '/path' },
  { id: 'activities-3', tier: 'core', kind: 'any', title: 'Finish 3 activities', metric: 'activities', target: 3, xp: 20, to: '/path' },

  { id: 'write-150', tier: 'stretch', kind: 'writing', title: 'Write 150 words or more', generalTitle: 'Write a letter of 150 words or more', metric: 'writing.words', target: 150, xp: 30, to: '/writing' },
  { id: 'perfect-set', tier: 'stretch', kind: 'any', title: 'Get every answer right in one set', metric: 'perfect', target: 1, xp: 30, to: '/path' },
  { id: 'reading-80', tier: 'stretch', kind: 'reading', title: 'Score 80% or more on a reading passage', generalTitle: 'Score 80% or more on a reading section', metric: 'reading.pass80', target: 1, xp: 30, to: '/reading' },
  { id: 'listening-80', tier: 'stretch', kind: 'listening', title: 'Score 80% or more on a listening part', metric: 'listening.pass80', target: 1, xp: 30, to: '/listening' },
  { id: 'correct-40', tier: 'stretch', kind: 'any', title: 'Answer 40 questions correctly', metric: 'correct', target: 40, xp: 30, to: '/path' },
];

/** How many quests exist in the pool (for copy such as "3 of 17 quests today"). */
export const QUEST_POOL_SIZE = QUEST_POOL.length;

/**
 * Today's three quests: one quick win, one core task and one stretch, the same all day for a given day key and
 * different skills where possible. The learner's module (pass it, or the whole profile) only changes the wording.
 */
export function dailyQuests(day: string, who: Module | { module: Module } = 'academic'): Quest[] {
  const module: Module = typeof who === 'string' ? who : who.module;
  const chosen: QuestDef[] = [];
  for (const tier of ['quick', 'core', 'stretch'] as const) {
    const candidates = shuffle(QUEST_POOL.filter((q) => q.tier === tier), dailySeed(day, `quests:${tier}`));
    const fresh = candidates.find((q) => !chosen.some((c) => c.metric === q.metric || (c.kind !== 'any' && c.kind === q.kind)));
    const quest = fresh ?? candidates[0];
    if (quest) chosen.push(quest);
  }
  return chosen.map((q) => ({ id: q.id, title: module === 'general' && q.generalTitle ? q.generalTitle : q.title, kind: q.kind, target: q.target, xp: q.xp, metric: q.metric, to: q.to }));
}

/** Read a quest metric from a set of counters. */
export function metricValue(metric: string, counters: Record<string, number>): number {
  if (metric === 'minutes') return Math.floor(positive(counters.seconds) / 60);
  if (metric === 'skills') return ACTIVITY_KINDS.filter((kind) => positive(counters[`${kind}.sets`]) > 0).length;
  return positive(counters[metric]);
}

export interface QuestProgress {
  value: number;
  target: number;
  /** 0..1 */
  pct: number;
  done: boolean;
}

/**
 * Progress on a quest. Pass today's attempts, today's counters (the game store's `today.counters`, or flashcard
 * numbers such as `{ 'vocab.reviews': 12 }`), or both: for each counter the larger figure wins, so nothing is
 * counted twice.
 */
export function questProgress(quest: Quest, todaysAttempts: readonly AttemptLike[] = [], counters: Record<string, number> = {}): QuestProgress {
  const merged = tallyAttempts(todaysAttempts);
  for (const [key, value] of Object.entries(counters)) merged[key] = Math.max(positive(merged[key]), positive(value));
  const value = Math.min(metricValue(quest.metric, merged), quest.target);
  return { value, target: quest.target, pct: quest.target > 0 ? clamp(value / quest.target, 0, 1) : 1, done: value >= quest.target };
}

/* ------------------------------------------------------------------ badges */

export type BadgeGlyph =
  | 'flame' | 'star' | 'book' | 'headphones' | 'pen' | 'mic' | 'cards' | 'puzzle' | 'trophy' | 'rocket' | 'sun' | 'moon' | 'target'
  | 'crown' | 'bolt' | 'medal' | 'compass' | 'mountain' | 'heart' | 'clock' | 'gamepad' | 'shield' | 'sparkles' | 'calendar' | 'graduation';

export type BadgeTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export type BadgeGroup =
  | 'start' | 'streak' | 'xp' | 'level' | 'vocabulary' | 'reading' | 'listening' | 'writing' | 'speaking' | 'grammar' | 'accuracy' | 'mock'
  | 'habit' | 'band' | 'games' | 'guide' | 'quests' | 'time';

/** Section headings for the achievements screen, in display order. */
export const BADGE_GROUPS: Record<BadgeGroup, string> = {
  start: 'Getting started',
  streak: 'Streaks',
  habit: 'Habits',
  xp: 'Experience',
  level: 'Levels',
  vocabulary: 'Vocabulary',
  reading: 'Reading',
  listening: 'Listening',
  writing: 'Writing',
  speaking: 'Speaking',
  grammar: 'Grammar',
  accuracy: 'Accuracy',
  mock: 'Mock tests',
  band: 'Band scores',
  games: 'Games',
  guide: 'Exam know-how',
  quests: 'Quests',
  time: 'Study time',
};

/** Everything a badge rule may look at. Build it with `badgeContext` from `@/store`. */
export interface BadgeContext {
  xp: number;
  level: number;
  /** Longest streak so far, in days. */
  streak: number;
  /** All-time counters (see `countersFor`). */
  counters: Record<string, number>;
  /** Today's counters. */
  today: Record<string, number>;
  /** Local hour (0-23) of the activity that just finished; `null` when nothing just finished. */
  hour: number | null;
  /** Current estimated band, if there is one. */
  band: number | null;
  totals: { grammarLessons: number };
}

/** How far along a locked badge is. Show `value` / `target` as text; draw bars with `badgePct`. */
export interface BadgeProgress {
  value: number;
  target: number;
  /**
   * Where the scale starts when it is not 0: level badges start at level 1 and band badges two bands below the
   * target, so a brand-new learner's bars start empty instead of a fifth full.
   */
  from?: number;
}

export interface BadgeDef {
  id: string;
  title: string;
  /** How to earn it, as a short sentence. */
  description: string;
  glyph: BadgeGlyph;
  tier: BadgeTier;
  group: BadgeGroup;
  earned: (ctx: BadgeContext) => boolean;
  /** How far along the learner is, for progress bars on locked badges. */
  progress: (ctx: BadgeContext) => BadgeProgress;
}

/** 0..1 of the way from the start of a badge's scale to its target. */
export function badgePct(progress: BadgeProgress): number {
  const from = positive(progress.from);
  const span = progress.target - from;
  return span > 0 ? clamp((progress.value - from) / span, 0, 1) : progress.value >= progress.target ? 1 : 0;
}

type Meta = Pick<BadgeDef, 'id' | 'title' | 'description' | 'glyph' | 'tier' | 'group'>;

/** A badge earned when a number reaches a target. `from` is where its progress bar starts (see `BadgeProgress`). */
function reach(meta: Meta, read: (ctx: BadgeContext) => number, target: number, from = 0): BadgeDef {
  return {
    ...meta,
    earned: (ctx) => positive(read(ctx)) >= target,
    progress: (ctx) => {
      const value = Math.min(positive(read(ctx)), target);
      return from > 0 ? { value, target, from } : { value, target };
    },
  };
}

/** A badge earned when something is true at the moment an activity finishes. */
function when(meta: Meta, test: (ctx: BadgeContext) => boolean): BadgeDef {
  return { ...meta, earned: test, progress: (ctx) => ({ value: test(ctx) ? 1 : 0, target: 1 }) };
}

const counter = (key: string) => (ctx: BadgeContext) => positive(ctx.counters[key]);
const FOUR_SKILLS: readonly ActivityKind[] = ['listening', 'reading', 'writing', 'speaking'];

export const BADGES: readonly BadgeDef[] = [
  reach({ id: 'first-flight', group: 'start', tier: 'bronze', glyph: 'rocket', title: 'First Flight', description: 'Finish your first activity.' }, counter('activities'), 1),

  reach({ id: 'streak-3', group: 'streak', tier: 'bronze', glyph: 'flame', title: 'Warm Breeze', description: 'Practise 3 days in a row.' }, (c) => c.streak, 3),
  reach({ id: 'streak-7', group: 'streak', tier: 'silver', glyph: 'flame', title: 'Week of Sunshine', description: 'Practise 7 days in a row.' }, (c) => c.streak, 7),
  reach({ id: 'streak-14', group: 'streak', tier: 'silver', glyph: 'flame', title: 'Fortnight Flyer', description: 'Practise 14 days in a row.' }, (c) => c.streak, 14),
  reach({ id: 'streak-30', group: 'streak', tier: 'gold', glyph: 'flame', title: 'Month Aloft', description: 'Practise 30 days in a row.' }, (c) => c.streak, 30),
  reach({ id: 'streak-60', group: 'streak', tier: 'gold', glyph: 'flame', title: 'Trade Winds', description: 'Practise 60 days in a row.' }, (c) => c.streak, 60),
  reach({ id: 'streak-100', group: 'streak', tier: 'diamond', glyph: 'flame', title: 'Century Streak', description: 'Practise 100 days in a row.' }, (c) => c.streak, 100),

  when({ id: 'early-bird', group: 'habit', tier: 'bronze', glyph: 'sun', title: 'Early Bird', description: 'Finish an activity before 8 in the morning.' }, (c) => c.hour !== null && c.hour >= 4 && c.hour < 8),
  when({ id: 'night-owl', group: 'habit', tier: 'bronze', glyph: 'moon', title: 'Night Owl', description: 'Finish an activity after 10 at night.' }, (c) => c.hour !== null && (c.hour >= 22 || c.hour < 4)),
  when({ id: 'four-winds', group: 'habit', tier: 'silver', glyph: 'compass', title: 'Four Winds', description: 'Practise Listening, Reading, Writing and Speaking in one day.' }, (c) => FOUR_SKILLS.every((kind) => positive(c.today[`${kind}.sets`]) > 0)),
  reach({ id: 'goal-7', group: 'habit', tier: 'silver', glyph: 'calendar', title: 'On Target', description: 'Meet your daily goal on 7 days.' }, counter('goal.days'), 7),
  reach({ id: 'goal-30', group: 'habit', tier: 'gold', glyph: 'calendar', title: 'Clockwork', description: 'Meet your daily goal on 30 days.' }, counter('goal.days'), 30),
  reach({ id: 'comeback', group: 'habit', tier: 'bronze', glyph: 'heart', title: 'Welcome Back', description: 'Return to practice after a week or more away.' }, counter('comeback'), 1),

  reach({ id: 'xp-500', group: 'xp', tier: 'bronze', glyph: 'bolt', title: 'Spark', description: 'Earn 500 XP.' }, (c) => c.xp, 500),
  reach({ id: 'xp-2000', group: 'xp', tier: 'silver', glyph: 'star', title: 'Bright Star', description: 'Earn 2,000 XP.' }, (c) => c.xp, 2000),
  reach({ id: 'xp-5000', group: 'xp', tier: 'gold', glyph: 'star', title: 'Shooting Star', description: 'Earn 5,000 XP.' }, (c) => c.xp, 5000),
  reach({ id: 'xp-10000', group: 'xp', tier: 'diamond', glyph: 'sparkles', title: 'Constellation', description: 'Earn 10,000 XP.' }, (c) => c.xp, 10000),

  // Everyone starts at level 1, so the level bars start there too.
  reach({ id: 'level-5', group: 'level', tier: 'bronze', glyph: 'mountain', title: 'Off the Ground', description: 'Reach level 5.' }, (c) => c.level, 5, 1),
  reach({ id: 'level-10', group: 'level', tier: 'silver', glyph: 'mountain', title: 'Summit View', description: 'Reach level 10.' }, (c) => c.level, 10, 1),
  reach({ id: 'level-15', group: 'level', tier: 'gold', glyph: 'mountain', title: 'Thin Air', description: 'Reach level 15.' }, (c) => c.level, 15, 1),
  reach({ id: 'level-20', group: 'level', tier: 'diamond', glyph: 'crown', title: 'On Cloud Nine', description: 'Reach level 20, the top of the sky.' }, (c) => c.level, 20, 1),

  reach({ id: 'words-25', group: 'vocabulary', tier: 'bronze', glyph: 'cards', title: 'Word Collector', description: 'Learn 25 words with flashcards.' }, counter('vocab.learned'), 25),
  reach({ id: 'words-100', group: 'vocabulary', tier: 'silver', glyph: 'cards', title: 'Wordsmith', description: 'Learn 100 words with flashcards.' }, counter('vocab.learned'), 100),
  reach({ id: 'words-300', group: 'vocabulary', tier: 'gold', glyph: 'cards', title: 'Lexicon Builder', description: 'Learn 300 words with flashcards.' }, counter('vocab.learned'), 300),
  reach({ id: 'words-750', group: 'vocabulary', tier: 'gold', glyph: 'cards', title: 'Walking Thesaurus', description: 'Learn 750 words with flashcards.' }, counter('vocab.learned'), 750),
  reach({ id: 'words-1500', group: 'vocabulary', tier: 'diamond', glyph: 'cards', title: 'Living Dictionary', description: 'Learn 1,500 words with flashcards.' }, counter('vocab.learned'), 1500),

  reach({ id: 'reading-1', group: 'reading', tier: 'bronze', glyph: 'book', title: 'Page Turner', description: 'Finish a reading set.' }, counter('reading.sets'), 1),
  reach({ id: 'reading-10', group: 'reading', tier: 'silver', glyph: 'book', title: 'Bookworm', description: 'Finish 10 reading sets.' }, counter('reading.sets'), 10),
  reach({ id: 'reading-30', group: 'reading', tier: 'gold', glyph: 'book', title: 'Avid Reader', description: 'Finish 30 reading sets.' }, counter('reading.sets'), 30),

  reach({ id: 'listening-1', group: 'listening', tier: 'bronze', glyph: 'headphones', title: 'All Ears', description: 'Finish a listening set.' }, counter('listening.sets'), 1),
  reach({ id: 'listening-10', group: 'listening', tier: 'silver', glyph: 'headphones', title: 'Sharp Listener', description: 'Finish 10 listening sets.' }, counter('listening.sets'), 10),
  reach({ id: 'listening-30', group: 'listening', tier: 'gold', glyph: 'headphones', title: 'Golden Ears', description: 'Finish 30 listening sets.' }, counter('listening.sets'), 30),

  reach({ id: 'writing-1', group: 'writing', tier: 'bronze', glyph: 'pen', title: 'First Draft', description: 'Write your first essay, report or letter.' }, counter('writing.sets'), 1),
  reach({ id: 'writing-10', group: 'writing', tier: 'silver', glyph: 'pen', title: 'Fluent Pen', description: 'Write 10 essays, reports or letters.' }, counter('writing.sets'), 10),
  reach({ id: 'writing-25', group: 'writing', tier: 'gold', glyph: 'pen', title: 'Essay Architect', description: 'Write 25 essays, reports or letters.' }, counter('writing.sets'), 25),

  reach({ id: 'speaking-1', group: 'speaking', tier: 'bronze', glyph: 'mic', title: 'Ice Breaker', description: 'Finish a speaking session.' }, counter('speaking.sets'), 1),
  reach({ id: 'speaking-10', group: 'speaking', tier: 'silver', glyph: 'mic', title: 'Confident Voice', description: 'Finish 10 speaking sessions.' }, counter('speaking.sets'), 10),
  reach({ id: 'speaking-25', group: 'speaking', tier: 'gold', glyph: 'mic', title: 'Smooth Talker', description: 'Finish 25 speaking sessions.' }, counter('speaking.sets'), 25),

  reach({ id: 'grammar-5', group: 'grammar', tier: 'bronze', glyph: 'puzzle', title: 'Rule Finder', description: 'Complete 5 different grammar lessons.' }, counter('grammar.unique'), 5),
  reach({ id: 'grammar-20', group: 'grammar', tier: 'silver', glyph: 'puzzle', title: 'Grammar Guru', description: 'Complete 20 different grammar lessons.' }, counter('grammar.unique'), 20),
  {
    id: 'grammar-all', group: 'grammar', tier: 'gold', glyph: 'graduation', title: 'Grammar Graduate', description: 'Complete every grammar lesson.',
    earned: (c) => c.totals.grammarLessons > 0 && positive(c.counters['grammar.unique']) >= c.totals.grammarLessons,
    progress: (c) => ({ value: Math.min(positive(c.counters['grammar.unique']), Math.max(1, c.totals.grammarLessons)), target: Math.max(1, c.totals.grammarLessons) }),
  },

  reach({ id: 'perfect-1', group: 'accuracy', tier: 'silver', glyph: 'target', title: 'Bullseye', description: 'Get every answer right in a set of 5 or more questions.' }, counter('perfect'), 1),
  reach({ id: 'perfect-10', group: 'accuracy', tier: 'gold', glyph: 'target', title: 'Sharpshooter', description: 'Get a perfect score 10 times.' }, counter('perfect'), 10),
  reach({ id: 'correct-500', group: 'accuracy', tier: 'silver', glyph: 'bolt', title: 'Quick Thinker', description: 'Answer 500 questions correctly.' }, counter('correct'), 500),
  reach({ id: 'correct-2000', group: 'accuracy', tier: 'gold', glyph: 'bolt', title: 'Answer Machine', description: 'Answer 2,000 questions correctly.' }, counter('correct'), 2000),

  reach({ id: 'mock-1', group: 'mock', tier: 'silver', glyph: 'medal', title: 'Dress Rehearsal', description: 'Finish a mock test or one of its timed sections.' }, counter('mock.sets'), 1),
  reach({ id: 'mock-5', group: 'mock', tier: 'gold', glyph: 'trophy', title: 'Test Veteran', description: 'Complete 5 full mock tests.' }, counter('mock.full'), 5),

  // A band-5 learner is not "71% of the way" to band 7: these bars cover the last two bands only.
  reach({ id: 'band-7', group: 'band', tier: 'gold', glyph: 'shield', title: 'Band 7 Club', description: 'Reach an estimated band of 7 or higher.' }, (c) => c.band ?? 0, 7, 5),
  reach({ id: 'band-8', group: 'band', tier: 'diamond', glyph: 'crown', title: 'Band 8 Elite', description: 'Reach an estimated band of 8 or higher.' }, (c) => c.band ?? 0, 8, 6),

  reach({ id: 'games-1', group: 'games', tier: 'bronze', glyph: 'gamepad', title: 'Player One', description: 'Play your first game.' }, counter('game.sets'), 1),
  reach({ id: 'games-20', group: 'games', tier: 'silver', glyph: 'gamepad', title: 'Arcade Regular', description: 'Play 20 games.' }, counter('game.sets'), 20),

  reach({ id: 'guide-5', group: 'guide', tier: 'bronze', glyph: 'graduation', title: 'Well Briefed', description: 'Read 5 guide articles.' }, counter('guide.unique'), 5),
  reach({ id: 'guide-15', group: 'guide', tier: 'silver', glyph: 'graduation', title: 'Exam Insider', description: 'Read 15 guide articles.' }, counter('guide.unique'), 15),

  reach({ id: 'quests-10', group: 'quests', tier: 'bronze', glyph: 'sparkles', title: 'Quest Seeker', description: 'Complete 10 daily quests.' }, counter('quests.done'), 10),
  reach({ id: 'quests-50', group: 'quests', tier: 'gold', glyph: 'sparkles', title: 'Quest Master', description: 'Complete 50 daily quests.' }, counter('quests.done'), 50),

  reach({ id: 'time-5h', group: 'time', tier: 'silver', glyph: 'clock', title: 'Five Hour Flight', description: 'Practise for 5 hours in total.' }, counter('seconds'), 5 * 3600),
  reach({ id: 'time-20h', group: 'time', tier: 'gold', glyph: 'clock', title: 'Long Haul', description: 'Practise for 20 hours in total.' }, counter('seconds'), 20 * 3600),
];

const BADGE_INDEX = new Map(BADGES.map((badge) => [badge.id, badge]));

export function badgeById(id: string): BadgeDef | undefined {
  return BADGE_INDEX.get(id);
}

/** Badges that `ctx` earns and that are not in `owned` yet. */
export function newBadges(ctx: BadgeContext, owned: Record<string, number>): BadgeDef[] {
  return BADGES.filter((badge) => owned[badge.id] === undefined && badge.earned(ctx));
}
