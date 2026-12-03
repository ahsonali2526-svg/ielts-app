/**
 * The game layer: XP, daily activity, streak, badges and counters. Persisted under `c9.game`.
 *
 * Practice screens do not call this directly: `useProgress.getState().recordAttempt(...)` does. Everything that
 * happens to the game state goes through the pure `applyActivity` reducer below, which returns the new state plus
 * the celebrations to announce, so the rules can be tested without a store.
 */
import manifest from '@/content/generated/manifest.json';
import { dayKey } from '@/lib/dates';
import {
  addCounters, BADGE_GROUPS, BADGES, badgeById, badgePct, countersFor, dailyQuests, goalToday, isPerfect, levelFor, newBadges, questProgress, rollStreak, STREAK_RULES,
  type ActivityKind, type AttemptLike, type BadgeContext, type BadgeDef, type BadgeGroup, type DayStat, type Module, type Quest, type QuestProgress, type Streak,
} from '@/lib/gamification';
import { createPersisted, mapDict, num } from '@/lib/storage';
import { celebrate, type CelebrationInput } from './celebrate';
import { useProfile } from './profile';

export type { DayStat, Streak };

/** Today's own counters and the quests already paid out. Starts again on the first activity of a new day. */
export interface TodayTally {
  day: string | null;
  counters: Record<string, number>;
  quests: string[];
}

export interface GameData {
  xp: number;
  /** Day key -> what was done that day. */
  days: Record<string, DayStat>;
  streak: Streak;
  /** Badge id -> when it was earned (ms). */
  badges: Record<string, number>;
  /** All-time counters, e.g. "reading.sets", "vocab.reviews", "perfect" (see `countersFor` in lib/gamification). */
  counters: Record<string, number>;
  today: TodayTally;
}

export interface AddXpOptions {
  seconds?: number;
  kind?: ActivityKind;
  /** The finished attempt, so counters, quests and badges can see scores (passed by `recordAttempt`). */
  attempt?: AttemptLike & { first?: boolean };
  /** Current estimated band, for the band badges. */
  band?: number | null;
  /** Timestamp of the activity (defaults to now). */
  at?: number;
}

export interface GameState extends GameData {
  /** Award XP for a finished activity: rolls the streak, updates today, checks quests and badges, celebrates. */
  addXp: (amount: number, opts?: AddXpOptions) => void;
  /** Add to a counter (all-time and today); quests and badges are re-checked. Does not touch the streak. */
  bump: (counter: string, by?: number) => void;
  /**
   * Add to several counters at once. `practice: true` also counts the moment as practice for the streak, and `xp`
   * awards points without counting a finished activity (used for flashcards and for items marked as read).
   */
  track: (counters: Record<string, number>, opts?: { practice?: boolean; xp?: number; kind?: ActivityKind; at?: number }) => void;
}

export function initialGame(): GameData {
  return {
    xp: 0,
    days: {},
    streak: { current: 0, best: 0, lastDay: null, freezes: STREAK_RULES.startFreezes },
    badges: {},
    counters: {},
    today: { day: null, counters: {}, quests: [] },
  };
}

const counterDict = (value: unknown) => mapDict(value, (entry) => (typeof entry === 'number' && Number.isFinite(entry) ? entry : undefined));

/** Drop malformed entries and negative numbers from saved or imported game data. */
export function cleanGame<T extends GameData>(state: T): T {
  const streak = state.streak;
  return {
    ...state,
    xp: Math.max(0, Math.round(num(state.xp))),
    days: mapDict<DayStat>(state.days, (entry) => {
      if (typeof entry !== 'object' || entry === null) return undefined;
      const e = entry as Partial<DayStat>;
      return { xp: Math.max(0, num(e.xp)), seconds: Math.max(0, num(e.seconds)), activities: Math.max(0, num(e.activities)) };
    }),
    streak: {
      current: Math.max(0, Math.floor(num(streak.current))),
      best: Math.max(0, Math.floor(num(streak.best)), Math.floor(num(streak.current))),
      lastDay: typeof streak.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(streak.lastDay) ? streak.lastDay : null,
      freezes: Math.min(STREAK_RULES.maxFreezes, Math.max(0, Math.floor(num(streak.freezes)))),
    },
    badges: counterDict(state.badges),
    counters: counterDict(state.counters),
    today: {
      day: typeof state.today.day === 'string' ? state.today.day : null,
      counters: counterDict(state.today.counters),
      quests: state.today.quests.filter((id): id is string => typeof id === 'string'),
    },
  };
}

/** Number of grammar lessons in the content bank, for the "every grammar lesson" badge. */
function grammarLessonCount(): number {
  const list: unknown = (manifest as { grammar?: unknown }).grammar;
  return Array.isArray(list) ? list.length : 0;
}

/* ------------------------------------------------------------------ the reducer */

export interface ActivityInput {
  /** XP earned by the activity itself (quest bonuses are added on top). */
  xp?: number;
  seconds?: number;
  kind?: ActivityKind;
  attempt?: AttemptLike & { first?: boolean };
  /** Extra counters to add. */
  counters?: Record<string, number>;
  band?: number | null;
  /** True when this is real practice: the streak rolls and time-of-day badges can be earned. */
  practice: boolean;
}

export interface GameEnv {
  now: number;
  dailyGoalMin: number;
  module: Module;
  grammarLessons: number;
}

/** Everything a badge rule needs, from game data plus the bits the game store does not hold itself. */
export function badgeContext(game: GameData, extras: { band?: number | null; hour?: number | null; grammarLessons?: number; today?: string } = {}): BadgeContext {
  const day = extras.today ?? dayKey();
  return {
    xp: game.xp,
    level: levelFor(game.xp).level,
    streak: Math.max(game.streak.best, game.streak.current),
    counters: game.counters,
    today: game.today.day === day ? game.today.counters : {},
    hour: extras.hour ?? null,
    band: extras.band ?? null,
    totals: { grammarLessons: extras.grammarLessons ?? grammarLessonCount() },
  };
}

function badgeEvent(badge: BadgeDef): CelebrationInput {
  return { type: 'badge', badgeId: badge.id, tier: badge.tier, glyph: badge.glyph, title: badge.title, message: badge.description };
}

/** Apply one activity (or counter change) to the game data. Pure: returns the new data and what to celebrate. */
export function applyActivity(data: GameData, input: ActivityInput, env: GameEnv): { data: GameData; events: CelebrationInput[] } {
  const day = dayKey(env.now);
  const events: CelebrationInput[] = [];
  const gained = Math.max(0, Math.round(num(input.xp)));
  const today: TodayTally = data.today.day === day ? data.today : { day, counters: {}, quests: [] };

  // 1. What this activity adds to the counters.
  let add: Record<string, number> = { ...(input.counters ?? {}) };
  if (input.attempt) {
    add = addCounters(add, countersFor({ ...input.attempt, seconds: input.seconds ?? input.attempt.seconds }));
  } else if (num(input.seconds) > 0) {
    add = addCounters(add, { seconds: Math.min(Math.round(num(input.seconds)), 3 * 60 * 60) });
  }

  // 2. Streak.
  let streak = data.streak;
  if (input.practice) {
    const roll = rollStreak(streak, day);
    streak = roll.streak;
    if (roll.change !== 'same') {
      if (roll.gap >= 7) add = addCounters(add, { comeback: 1 });
      if (roll.change === 'saved') {
        events.push({
          type: 'streak', days: streak.current, milestone: roll.milestone, frozen: true, freezes: streak.freezes,
          title: `${streak.current} day streak, saved`,
          message: roll.usedFreezes > 1 ? 'Your streak freezes covered the days you missed.' : 'A streak freeze covered the day you missed.',
        });
      } else if (roll.milestone) {
        events.push({
          type: 'streak', days: streak.current, milestone: true, frozen: false, freezes: streak.freezes,
          title: `${streak.current} day streak`,
          message: roll.earnedFreeze ? 'You also earned a streak freeze.' : 'Keep the sky clear: come back tomorrow.',
        });
      }
    }
  }

  let counters = addCounters(data.counters, add);
  let todayCounters = addCounters(today.counters, add);

  // 3. Today's totals (XP is added at the end, once quest bonuses are known).
  const before = data.days[day] ?? { xp: 0, seconds: 0, activities: 0 };
  const stat: DayStat = { xp: before.xp, seconds: before.seconds + num(add.seconds), activities: before.activities + num(add.activities) };
  let days = { ...data.days, [day]: stat };

  // 4. Daily goal: celebrated once a day even if the goal is changed later.
  if (!todayCounters['goal.met'] && stat.seconds > 0 && goalToday(days, env.dailyGoalMin, day).done) {
    todayCounters = addCounters(todayCounters, { 'goal.met': 1 });
    counters = addCounters(counters, { 'goal.days': 1 });
    events.push({ type: 'goal', minutes: env.dailyGoalMin, title: 'Daily goal reached', message: `${env.dailyGoalMin} minutes of practice today.` });
  }

  // 5. Daily quests pay out automatically the moment they are complete.
  let bonus = 0;
  const quests = today.quests.slice();
  for (const quest of dailyQuests(day, env.module)) {
    if (quests.includes(quest.id) || !questProgress(quest, [], todayCounters).done) continue;
    quests.push(quest.id);
    bonus += quest.xp;
    counters = addCounters(counters, { 'quests.done': 1 });
    todayCounters = addCounters(todayCounters, { 'quests.done': 1 });
    events.push({ type: 'xp', amount: quest.xp, source: 'quest', questId: quest.id, title: 'Quest complete', message: quest.title });
  }

  // 6. XP and level.
  const xp = data.xp + gained + bonus;
  stat.xp += gained + bonus;
  if (gained > 0) events.unshift({ type: 'xp', amount: gained, source: 'activity', kind: input.kind ?? input.attempt?.kind, title: `+${gained} XP` });
  if (input.attempt && isPerfect(input.attempt)) events.splice(gained > 0 ? 1 : 0, 0, { type: 'perfect', title: 'Perfect score', message: 'Every answer right.' });
  const level = levelFor(xp);
  if (level.level > levelFor(data.xp).level) events.push({ type: 'level', level: level.level, levelTitle: level.title, title: `Level ${level.level}`, message: level.title });

  // A plain counter bump is not practice: it must not make an otherwise empty day look active.
  if (!input.practice && !data.days[day] && stat.xp === 0 && stat.seconds === 0 && stat.activities === 0) days = data.days;

  // 7. Badges.
  const next: GameData = { xp, days, streak, badges: data.badges, counters, today: { day, counters: todayCounters, quests } };
  const earned = newBadges(
    badgeContext(next, { band: input.band ?? null, hour: input.practice ? new Date(env.now).getHours() : null, grammarLessons: env.grammarLessons, today: day }),
    data.badges,
  );
  if (earned.length > 0) {
    next.badges = { ...data.badges };
    for (const badge of earned) {
      next.badges[badge.id] = env.now;
      events.push(badgeEvent(badge));
    }
  }
  return { data: next, events };
}

/* ------------------------------------------------------------------ the store */

function pickData(state: GameData): GameData {
  return { xp: state.xp, days: state.days, streak: state.streak, badges: state.badges, counters: state.counters, today: state.today };
}

function env(at?: number): GameEnv {
  const { profile } = useProfile.getState();
  return { now: at ?? Date.now(), dailyGoalMin: profile.dailyGoalMin, module: profile.module, grammarLessons: grammarLessonCount() };
}

export const useGame = createPersisted<GameState>(
  'c9.game',
  (set, get) => {
    const run = (input: ActivityInput, at?: number) => {
      const result = applyActivity(pickData(get()), input, env(at));
      set(result.data);
      for (const event of result.events) celebrate(event);
    };
    return {
      ...initialGame(),
      addXp: (amount, opts = {}) => {
        // Called without an attempt (the contract allows it), this still counts as one finished activity.
        const attempt = opts.attempt ?? (opts.kind ? { kind: opts.kind } : undefined);
        const counters = !attempt && (amount > 0 || num(opts.seconds) > 0) ? { activities: 1 } : undefined;
        run({ xp: amount, seconds: opts.seconds, kind: opts.kind, attempt, counters, band: opts.band, practice: true }, opts.at);
      },
      bump: (counter, by = 1) => run({ counters: { [counter]: by }, practice: false }),
      track: (counters, opts = {}) => run({ counters, xp: opts.xp, kind: opts.kind, practice: opts.practice === true }, opts.at),
    };
  },
  { sanitize: cleanGame },
);

/* ------------------------------------------------------------------ selectors */

export interface QuestToday extends QuestProgress {
  quest: Quest;
  /** The bonus XP has been paid. */
  claimed: boolean;
}

/** Today's three quests with live progress. */
export function questsToday(game: Pick<GameData, 'today'>, module: Module, today: string = dayKey()): QuestToday[] {
  const live = game.today.day === today;
  return dailyQuests(today, module).map((quest) => {
    const claimed = live && game.today.quests.includes(quest.id);
    const progress = questProgress(quest, [], live ? game.today.counters : {});
    return claimed ? { quest, value: quest.target, target: quest.target, pct: 1, done: true, claimed } : { quest, ...progress, claimed };
  });
}

export interface EarnedBadge {
  badge: BadgeDef;
  at: number;
}

/** Earned badges, newest first. */
export function earnedBadges(badges: Record<string, number>): EarnedBadge[] {
  const out: EarnedBadge[] = [];
  for (const [id, at] of Object.entries(badges)) {
    const badge = badgeById(id);
    if (badge) out.push({ badge, at });
  }
  return out.sort((a, b) => b.at - a.at);
}

export interface BadgeShelfItem {
  badge: BadgeDef;
  /** When it was earned (ms), or `null` while locked. */
  earnedAt: number | null;
  value: number;
  target: number;
  /** 0..1 (1 once earned). Use this for bars: level and band badges do not start their scale at 0. */
  pct: number;
}

export interface BadgeShelfGroup {
  group: BadgeGroup;
  /** Section heading, e.g. "Streaks". */
  title: string;
  earned: number;
  items: BadgeShelfItem[];
}

function shelfItem(badge: BadgeDef, badges: Record<string, number>, ctx: BadgeContext): BadgeShelfItem {
  const at = badges[badge.id];
  if (at !== undefined) return { badge, earnedAt: at, value: 1, target: 1, pct: 1 };
  const progress = badge.progress(ctx);
  return { badge, earnedAt: null, value: progress.value, target: progress.target, pct: badgePct(progress) };
}

/**
 * Every badge for the achievements screen, grouped in `BADGE_GROUPS` order, with when it was earned or how far
 * along it is. Build `ctx` with `badgeContext(useGame.getState(), { band })`.
 */
export function badgeShelf(badges: Record<string, number>, ctx: BadgeContext): BadgeShelfGroup[] {
  return (Object.keys(BADGE_GROUPS) as BadgeGroup[])
    .map((group) => {
      const items = BADGES.filter((badge) => badge.group === group).map((badge) => shelfItem(badge, badges, ctx));
      return { group, title: BADGE_GROUPS[group], earned: items.filter((item) => item.earnedAt !== null).length, items };
    })
    .filter((group) => group.items.length > 0);
}

/** The locked badges the learner is closest to, for an "Almost there" card. Only badges with some progress count. */
export function closestBadges(badges: Record<string, number>, ctx: BadgeContext, limit = 3): BadgeShelfItem[] {
  return BADGES.map((badge) => shelfItem(badge, badges, ctx))
    .filter((item) => item.earnedAt === null && item.pct > 0 && item.pct < 1)
    .sort((a, b) => b.pct - a.pct || a.target - a.value - (b.target - b.value))
    .slice(0, Math.max(0, limit));
}
