/**
 * Vocabulary flashcards: one `CardState` per word (key `${deckId}/${itemId}`), a per-day review log and the
 * new-cards-per-day setting. Persisted under `c9.srs`. Scheduling itself lives in `@/lib/srs` (pure).
 *
 *   const next = useSrs.getState().grade('academic-core/analyse', 'good');
 *   const due = dueKeys(useSrs.getState().cards, Date.now(), 'academic-core');
 *
 * At the end of a flashcard session, also call `recordAttempt({ kind: 'vocabulary', mode: 'review', total: cards })`
 * so the session earns its XP; `grade` only keeps the streak alive and feeds the counters.
 */
import { dayKey, daysUntil } from '@/lib/dates';
import { isDue, maxIntervalFor, schedule, SRS, type CardState, type Rating, type Stage } from '@/lib/srs';
import { createPersisted, isPlainObject, mapDict, num } from '@/lib/storage';
import { useGame } from './game';
import { useProfile } from './profile';

export type { CardState, Rating, Stage };

export interface ReviewLogDay {
  /** Cards graded that day. */
  reviews: number;
  /** Cards seen for the first time that day. */
  fresh: number;
}

export interface SrsData {
  cards: Record<string, CardState>;
  /** Day key -> what was reviewed. */
  log: Record<string, ReviewLogDay>;
  newPerDay: number;
}

export interface SrsState extends SrsData {
  /** Rate a card and schedule its next review. Returns the card's new state (a repeat within a second is ignored). */
  grade: (key: string, rating: Rating) => CardState;
  /** Forget a card completely: it becomes new again. */
  forget: (key: string) => void;
  setNewPerDay: (n: number) => void;
}

export function initialSrs(): SrsData {
  return { cards: {}, log: {}, newPerDay: SRS.newPerDay };
}

const STAGES: readonly Stage[] = ['learning', 'review', 'mastered'];

function cleanCard(entry: unknown): CardState | undefined {
  if (!isPlainObject(entry) || typeof entry.due !== 'number' || !Number.isFinite(entry.due)) return undefined;
  const interval = Math.max(0, num(entry.interval));
  const stage = STAGES.includes(entry.stage as Stage) ? (entry.stage as Stage) : interval >= SRS.masteredDays ? 'mastered' : interval >= 1 ? 'review' : 'learning';
  return {
    due: entry.due,
    interval,
    ease: Math.min(SRS.easeMax, Math.max(SRS.easeMin, num(entry.ease, SRS.easeStart))),
    reps: Math.max(0, Math.floor(num(entry.reps))),
    lapses: Math.max(0, Math.floor(num(entry.lapses))),
    stage,
    lastAt: num(entry.lastAt),
  };
}

/** Grades of one card closer together than this count once (see `grade`). */
const REPEAT_GRADE_MS = 1000;

/** 0 is allowed: it pauses new cards so the learner can clear a review backlog. */
const clampNewPerDay = (n: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(50, Math.max(0, Math.round(n))) : SRS.newPerDay);

/** Drop malformed cards and log rows from saved or imported data. */
export function cleanSrs<T extends SrsData>(state: T): T {
  return {
    ...state,
    cards: mapDict(state.cards, cleanCard),
    log: mapDict<ReviewLogDay>(state.log, (entry) => (isPlainObject(entry) ? { reviews: Math.max(0, num(entry.reviews)), fresh: Math.max(0, num(entry.fresh)) } : undefined)),
    newPerDay: clampNewPerDay(state.newPerDay),
  };
}

export const useSrs = createPersisted<SrsState>(
  'c9.srs',
  (set, get) => ({
    ...initialSrs(),

    grade: (key, rating) => {
      const now = Date.now();
      const state = get();
      const previous = state.cards[key];
      // A second grade for the same card this soon is a double tap on the rating button, not a second review.
      if (previous && now >= previous.lastAt && now - previous.lastAt < REPEAT_GRADE_MS) return previous;
      // With a test date set, intervals are capped so every word comes round again before the exam.
      const next = schedule(previous, rating, now, { maxIntervalDays: maxIntervalFor(daysUntil(useProfile.getState().profile.testDate, now)) });
      const day = dayKey(now);
      const row = state.log[day] ?? { reviews: 0, fresh: 0 };
      set({
        cards: { ...state.cards, [key]: next },
        log: { ...state.log, [day]: { reviews: row.reviews + 1, fresh: row.fresh + (previous ? 0 : 1) } },
      });

      const counters: Record<string, number> = { 'vocab.reviews': 1 };
      if (!previous) counters['vocab.new'] = 1;
      // "Learned" is counted once per word: the first time it leaves the learning steps.
      const graduatedBefore = previous !== undefined && (previous.stage !== 'learning' || previous.lapses > 0);
      if (!graduatedBefore && next.stage !== 'learning') counters['vocab.learned'] = 1;
      useGame.getState().track(counters, { practice: true, at: now });
      return next;
    },

    forget: (key) =>
      set((state) => {
        if (!(key in state.cards)) return state;
        const { [key]: _removed, ...cards } = state.cards;
        return { cards };
      }),

    setNewPerDay: (n) => set({ newPerDay: clampNewPerDay(n) }),
  }),
  { sanitize: cleanSrs },
);

/* ------------------------------------------------------------------ pure selectors */

/** Keys of the cards ready for review now, most overdue first. Pass a deck id to stay inside one deck. */
export function dueKeys(cards: Record<string, CardState>, now: number = Date.now(), deckId?: string): string[] {
  const prefix = deckId === undefined ? '' : `${deckId}/`;
  return Object.keys(cards)
    .filter((key) => key.startsWith(prefix) && isDue(cards[key] as CardState, now))
    .sort((a, b) => (cards[a] as CardState).due - (cards[b] as CardState).due);
}

export interface DeckStats {
  /** Never seen. */
  fresh: number;
  learning: number;
  review: number;
  mastered: number;
  /** Ready for review now. */
  due: number;
}

/** Where every word of a deck stands. `itemIds` are the deck's item ids (cards are keyed `${deckId}/${itemId}`). */
export function deckStats(cards: Record<string, CardState>, deckId: string, itemIds: readonly string[], now: number = Date.now()): DeckStats {
  const stats: DeckStats = { fresh: 0, learning: 0, review: 0, mastered: 0, due: 0 };
  for (const id of itemIds) {
    const card = cards[`${deckId}/${id}`];
    if (!card) {
      stats.fresh += 1;
      continue;
    }
    stats[card.stage] += 1;
    if (isDue(card, now)) stats.due += 1;
  }
  return stats;
}

export interface SrsSummary {
  /** Cards seen at least once. */
  total: number;
  learning: number;
  review: number;
  mastered: number;
  due: number;
}

/** Totals across every deck, for the dashboard. */
export function srsSummary(cards: Record<string, CardState>, now: number = Date.now()): SrsSummary {
  const summary: SrsSummary = { total: 0, learning: 0, review: 0, mastered: 0, due: 0 };
  for (const card of Object.values(cards)) {
    summary.total += 1;
    summary[card.stage] += 1;
    if (isDue(card, now)) summary.due += 1;
  }
  return summary;
}

/** How many new cards may still be introduced today under the daily limit. */
export function newLeftToday(log: Record<string, ReviewLogDay>, newPerDay: number, today: string = dayKey()): number {
  return Math.max(0, clampNewPerDay(newPerDay) - (log[today]?.fresh ?? 0));
}

/** Cards coming due on each of the next `days` days (index 0 is today and includes everything overdue). */
export function reviewForecast(cards: Record<string, CardState>, days = 7, now: number = Date.now()): { day: string; count: number }[] {
  const length = Math.max(1, Math.floor(days));
  const start = new Date(now);
  const keys = Array.from({ length }, (_, i) => dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
  const counts = new Map(keys.map((key) => [key, 0]));
  const first = keys[0] ?? dayKey(now);
  for (const card of Object.values(cards)) {
    const due = dayKey(card.due);
    const bucket = due < first ? first : due;
    const current = counts.get(bucket);
    if (current !== undefined) counts.set(bucket, current + 1);
  }
  return keys.map((day) => ({ day, count: counts.get(day) ?? 0 }));
}
