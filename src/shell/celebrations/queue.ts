/**
 * Celebration queue: turns the stream of events from the celebrate bus into a calm sequence that never overlaps.
 *
 * - `chip`  (+XP from an activity): one floating chip. More XP while it is up merges into it ("+25" then "+10"
 *            reads "+35 XP") and restarts its timer.
 * - `modal` (level up, badge, daily goal): one at a time, in order, each waits for the learner to close the one
 *            before. A modal also waits for the chip to finish, so the two never stack.
 * - `toast` (streak milestone, perfect score, quest complete): held while any modal is queued or open, then
 *            released together (the toaster stacks them neatly).
 *
 * Duplicates (the same badge twice, the same level twice) are dropped, and a flood of modals (an imported backup can
 * unlock a dozen badges) is capped: the rest are counted in `overflow` and mentioned on the last modal.
 *
 * Pure reducer: the overlay drives it with `useReducer` and performs the side effects (timers, sounds, toasts).
 */
import type { CelebrationEvent } from '@/store';

export type Presentation = 'chip' | 'toast' | 'modal';

export interface XpChip {
  amount: number;
  /** Changes on every merge, so the UI can re-run its pop animation and restart the timer. */
  key: number;
}

export interface CelebrationQueueState {
  chip: XpChip | null;
  /** Modals waiting or showing; the first is the one on screen (when `visibleModal` says so). */
  modals: CelebrationEvent[];
  /** Toasts waiting for the modals to clear. */
  toasts: CelebrationEvent[];
  /** Recent dedupe keys (bounded). */
  seen: string[];
  /** Modals dropped by the cap, reported on the last one. */
  overflow: number;
  /** Monotonic counter for chip keys. */
  serial: number;
}

export type CelebrationAction =
  | { type: 'push'; event: CelebrationEvent }
  | { type: 'chipDone'; key: number }
  | { type: 'dismissModal'; id: string }
  | { type: 'toastsShown'; ids: string[] }
  | { type: 'reset' };

export const MAX_MODALS = 4;
const SEEN_LIMIT = 40;

export const initialQueue: CelebrationQueueState = { chip: null, modals: [], toasts: [], seen: [], overflow: 0, serial: 0 };

const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/** How an event is shown, or `null` when it is not worth showing (0 XP, an unknown event with no title). */
export function presentationOf(event: CelebrationEvent): Presentation | null {
  switch (event.type) {
    case 'xp':
      if (num(event.amount) <= 0) return null;
      return event.source === 'quest' ? 'toast' : 'chip';
    case 'level':
    case 'badge':
    case 'goal':
      return 'modal';
    case 'streak':
    case 'perfect':
      return 'toast';
    default:
      return typeof event.title === 'string' && event.title ? 'toast' : null;
  }
}

/** Events that should only ever show once per session, keyed by what they announce. */
export function dedupeKey(event: CelebrationEvent): string | null {
  switch (event.type) {
    case 'level':
      return `level:${num(event.level)}`;
    case 'badge':
      return typeof event.badgeId === 'string' ? `badge:${event.badgeId}` : null;
    case 'goal': {
      const day = new Date(num(event.at) || 0);
      return `goal:${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
    }
    case 'streak':
      return `streak:${num(event.days)}:${event.frozen === true ? 'f' : 'm'}`;
    case 'xp':
      return event.source === 'quest' && typeof event.questId === 'string' ? `quest:${event.questId}` : null;
    default:
      return null;
  }
}

function remember(seen: string[], key: string | null): string[] {
  if (!key) return seen;
  const next = [...seen, key];
  return next.length > SEEN_LIMIT ? next.slice(next.length - SEEN_LIMIT) : next;
}

export function celebrationReducer(state: CelebrationQueueState, action: CelebrationAction): CelebrationQueueState {
  switch (action.type) {
    case 'push': {
      const { event } = action;
      const presentation = presentationOf(event);
      if (!presentation) return state;
      const key = dedupeKey(event);
      if (key && state.seen.includes(key)) return state;
      const seen = remember(state.seen, key);
      if (presentation === 'chip') {
        const serial = state.serial + 1;
        return { ...state, seen, serial, chip: { amount: (state.chip?.amount ?? 0) + num(event.amount), key: serial } };
      }
      if (presentation === 'toast') return { ...state, seen, toasts: [...state.toasts, event] };
      if (state.modals.length >= MAX_MODALS) return { ...state, seen, overflow: state.overflow + 1 };
      return { ...state, seen, modals: [...state.modals, event] };
    }
    case 'chipDone':
      return state.chip && state.chip.key === action.key ? { ...state, chip: null } : state;
    case 'dismissModal': {
      if (state.modals[0]?.id !== action.id) return state;
      const modals = state.modals.slice(1);
      return { ...state, modals, overflow: modals.length === 0 ? 0 : state.overflow };
    }
    case 'toastsShown':
      return action.ids.length ? { ...state, toasts: state.toasts.filter((t) => !action.ids.includes(t.id)) } : state;
    case 'reset':
      return { ...initialQueue, seen: state.seen, serial: state.serial };
    default:
      return state;
  }
}

/** The modal to draw now: the head of the queue, once the XP chip has had its moment. */
export function visibleModal(state: CelebrationQueueState): CelebrationEvent | null {
  return state.chip ? null : (state.modals[0] ?? null);
}

/** Toasts that may be shown now (none while a modal is queued or open). */
export function releasableToasts(state: CelebrationQueueState): CelebrationEvent[] {
  return state.modals.length === 0 ? state.toasts : [];
}
