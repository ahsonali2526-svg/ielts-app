/**
 * Spaced-repetition scheduler for vocabulary cards. Pure: same card, rating and time always give the same result.
 *
 * It is the SM-2 family as tuned by Anki, with the parameters from docs/research/vocab-grammar-learning.md
 * (sections 1.5, 1.6, 4.1 and 5.1):
 *   - ease starts at 2.5 and never drops below 1.3
 *   - Again: ease -0.20, the card lapses and is re-learned after a 10 minute step
 *   - Hard: ease -0.15, interval x 1.2      ("Hard" is a pass, not a fail)
 *   - Good: interval x ease
 *   - Easy: ease +0.15, interval x ease x 1.3
 *   - learning steps stay under one day: 1 minute, then 10 minutes
 *   - a card with an interval of 21 days or more counts as mastered ("mature")
 *   - due dates are spread by 5% once the interval reaches 3 days, so cards learned together do not all come back
 *     on the same day
 *   - with an exam date set, intervals are capped so no card disappears until after the test
 * The research brief recommends FSRS-6 as a later upgrade; the card shape in the architecture contract is SM-2
 * (`ease`, `interval`), so that is what ships.
 */

export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type Stage = 'learning' | 'review' | 'mastered';

export interface CardState {
  /** When the card should next be shown (ms timestamp). */
  due: number;
  /** Current interval in days; 0 while the card is in its short learning steps. */
  interval: number;
  /** Ease factor: how fast the interval grows. */
  ease: number;
  /** How many times the card has been graded. */
  reps: number;
  /** How many times a learned card was forgotten. */
  lapses: number;
  stage: Stage;
  /** When the card was last graded (ms timestamp). */
  lastAt: number;
}

export interface ScheduleOptions {
  /** Longest interval allowed, in days (see `maxIntervalFor`). */
  maxIntervalDays?: number;
}

export const RATINGS: readonly Rating[] = ['again', 'hard', 'good', 'easy'];

export const SRS = {
  easeStart: 2.5,
  easeMin: 1.3,
  easeMax: 3,
  againEase: -0.2,
  hardEase: -0.15,
  easyEase: 0.15,
  hardFactor: 1.2,
  easyBonus: 1.3,
  /** Minutes: first step for a brand-new card answered "again". */
  firstStepMin: 1,
  /** Minutes: "hard" on a new card, and the re-learning step after a lapse. */
  stepMin: 10,
  graduateGoodDays: 1,
  graduateEasyDays: 4,
  masteredDays: 21,
  maxIntervalDays: 365,
  fuzz: 0.05,
  fuzzFromDays: 3,
  leechLapses: 8,
  newPerDay: 10,
  newPerDayOptions: [5, 10, 15, 20],
} as const;

const MINUTE = 60_000;
const DAY = 86_400_000;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * With an exam close the interval cap can sit below 21 days; a card that has climbed all the way to the cap is then
 * as well known as the schedule can show, so it counts as mastered (never sooner than a 2 day interval). That
 * shortcut needs a passed review first: a word seen once and rated "easy" a few days before the test is not mastered.
 */
function stageFor(intervalDays: number, cap: number, graduating: boolean): Stage {
  if (intervalDays >= SRS.masteredDays) return 'mastered';
  if (!graduating && cap < SRS.masteredDays && intervalDays >= Math.max(2, cap)) return 'mastered';
  return intervalDays >= 1 ? 'review' : 'learning';
}

/** Deterministic value in [-1, 1) derived from the card and the review time. */
function jitter(card: CardState | undefined, intervalDays: number, now: number): number {
  let h = (Math.floor(now / 1000) ^ Math.imul(intervalDays + 1, 0x9e3779b1) ^ Math.imul((card?.reps ?? 0) + 7, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  return (h / 4294967296) * 2 - 1;
}

/**
 * Longest sensible interval for a learner with `daysToExam` days left: a quarter of the remaining time, between
 * 2 and 60 days, so every learned word is seen again before the test. Without a date the cap is a year.
 */
export function maxIntervalFor(daysToExam: number | null | undefined): number {
  if (daysToExam === null || daysToExam === undefined || !Number.isFinite(daysToExam) || daysToExam <= 0) return SRS.maxIntervalDays;
  return clamp(Math.round(daysToExam * 0.25), 2, 60);
}

/** The next state of a card after the learner rates it. `card` is `undefined` for a card never seen before. */
export function schedule(card: CardState | undefined, rating: Rating, now: number, options: ScheduleOptions = {}): CardState {
  const cap = clamp(Math.floor(options.maxIntervalDays ?? SRS.maxIntervalDays), 1, SRS.maxIntervalDays);
  const ease = card && Number.isFinite(card.ease) ? clamp(card.ease, SRS.easeMin, SRS.easeMax) : SRS.easeStart;
  const reps = (card?.reps ?? 0) + 1;
  const lapses = card?.lapses ?? 0;
  const prevInterval = card && Number.isFinite(card.interval) ? Math.max(0, card.interval) : 0;
  const learning = !card || card.stage === 'learning' || prevInterval < 1;

  const step = (minutes: number, nextEase: number, nextLapses: number): CardState => ({
    due: now + minutes * MINUTE,
    interval: 0,
    ease: nextEase,
    reps,
    lapses: nextLapses,
    stage: 'learning',
    lastAt: now,
  });

  const review = (days: number, nextEase: number): CardState => {
    const interval = clamp(Math.round(days), 1, cap);
    const spread = interval >= SRS.fuzzFromDays ? jitter(card, interval, now) * SRS.fuzz * interval * DAY : 0;
    return { due: Math.round(now + interval * DAY + spread), interval, ease: nextEase, reps, lapses, stage: stageFor(interval, cap, learning), lastAt: now };
  };

  if (learning) {
    switch (rating) {
      case 'again':
        return step(lapses > 0 ? SRS.stepMin : SRS.firstStepMin, ease, lapses);
      case 'hard':
        return step(SRS.stepMin, ease, lapses);
      case 'good':
        return review(SRS.graduateGoodDays, ease);
      case 'easy':
        return review(SRS.graduateEasyDays, ease);
    }
  }

  // A review that happens late still worked, so part of the extra wait is credited (as Anki does).
  const late = card ? Math.max(0, Math.floor((now - card.due) / DAY)) : 0;
  const hardDays = Math.max(prevInterval + 1, (prevInterval + late / 4) * SRS.hardFactor);
  const goodDays = Math.max(hardDays + 1, (prevInterval + late / 2) * ease);
  const easyDays = Math.max(goodDays + 1, (prevInterval + late) * ease * SRS.easyBonus);

  switch (rating) {
    case 'again':
      return step(SRS.stepMin, clamp(ease + SRS.againEase, SRS.easeMin, SRS.easeMax), lapses + 1);
    case 'hard':
      return review(hardDays, clamp(ease + SRS.hardEase, SRS.easeMin, SRS.easeMax));
    case 'good':
      return review(goodDays, ease);
    case 'easy':
      return review(easyDays, clamp(ease + SRS.easyEase, SRS.easeMin, SRS.easeMax));
  }
}

/** "1 min", "10 min", "3 h", "1 d", "4 d", "2 mo", "1 y". */
export function formatInterval(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(ms / DAY);
  if (days < 30) return `${days} d`;
  if (days < 365) return `${Math.round(days / 30)} mo`;
  return `${Math.round(days / 365)} y`;
}

/** What each button would do, for the labels on the flashcard rating buttons. */
export function previewIntervals(card: CardState | undefined, now: number, options: ScheduleOptions = {}): Record<Rating, string> {
  const label = (rating: Rating) => {
    const next = schedule(card, rating, now, options);
    return formatInterval(next.interval >= 1 ? next.interval * DAY : next.due - now);
  };
  return { again: label('again'), hard: label('hard'), good: label('good'), easy: label('easy') };
}

function sameLocalDayOrEarlier(due: number, now: number): boolean {
  const a = new Date(due);
  const b = new Date(now);
  const dueDay = a.getFullYear() * 10_000 + a.getMonth() * 100 + a.getDate();
  const today = b.getFullYear() * 10_000 + b.getMonth() * 100 + b.getDate();
  return dueDay <= today;
}

/**
 * Is the card ready to review? Cards in minute-long learning steps wait for their exact time; cards on day-long
 * intervals are due at any point on their due day, so a morning session picks up yesterday evening's cards.
 */
export function isDue(card: CardState, now: number): boolean {
  if (card.due <= now) return true;
  return card.interval >= 1 && sameLocalDayOrEarlier(card.due, now);
}

/** A card forgotten this often needs re-teaching (new example, mnemonic), not more drilling. */
export function isLeech(card: CardState): boolean {
  return card.lapses >= SRS.leechLapses;
}

/** Memory strength 0-4 for bars and dots: 0 new, 1 learning, 2 familiar, 3 strong, 4 mastered. */
export function cardStrength(card: CardState | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!card) return 0;
  if (card.stage === 'mastered') return 4;
  if (card.stage === 'learning' || card.interval < 1) return 1;
  return card.interval >= 7 ? 3 : 2;
}

export const STRENGTH_LABELS = ['New', 'Learning', 'Familiar', 'Strong', 'Mastered'] as const;
