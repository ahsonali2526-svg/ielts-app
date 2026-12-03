/**
 * Celebration bus: the game store announces happy moments here and the shell's overlay listens and shows them.
 * Nothing is persisted. Every event carries a ready-to-show `title` and `message`, so a listener can render any
 * event without knowing its type; the typed fields are there for richer treatments (confetti, badge art, counters).
 *
 *   celebrate({ type: 'perfect', title: 'Perfect score', message: 'Every answer right.' });
 *   useCelebration((event) => queue.push(event));           // in a component
 *   const stop = onCelebrate((event) => ...);               // outside React
 */
import { useEffect, useRef } from 'react';

export type CelebrationType = 'xp' | 'level' | 'badge' | 'streak' | 'goal' | 'perfect';

/**
 * What to pass to `celebrate`. Fields by type:
 * - xp:      `amount`, `kind?`, `source` ('activity' | 'quest'), `questId?`
 * - level:   `level`, `levelTitle`
 * - badge:   `badgeId`, `tier`, `glyph`
 * - streak:  `days`, `milestone`, `frozen` (a freeze saved the streak), `freezes` (left)
 * - goal:    `minutes` (the daily goal that was met)
 * - perfect: no extra fields
 */
export interface CelebrationInput {
  type: CelebrationType;
  title?: string;
  message?: string;
  amount?: number;
  kind?: string;
  source?: 'activity' | 'quest';
  questId?: string;
  level?: number;
  levelTitle?: string;
  badgeId?: string;
  tier?: string;
  glyph?: string;
  days?: number;
  milestone?: boolean;
  frozen?: boolean;
  freezes?: number;
  minutes?: number;
  /** Other modules may attach their own fields. */
  [extra: string]: unknown;
}

export interface CelebrationEvent extends CelebrationInput {
  id: string;
  at: number;
}

export type CelebrationListener = (event: CelebrationEvent) => void;

const listeners = new Set<CelebrationListener>();
let sequence = 0;

/** Announce a celebration to every listener. Returns the event that was sent. */
export function celebrate(input: CelebrationInput): CelebrationEvent {
  sequence += 1;
  const event: CelebrationEvent = { ...input, id: `c${sequence}`, at: Date.now() };
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      /* a broken listener must never undo the learner's progress */
    }
  }
  return event;
}

/** Subscribe outside React. Returns the unsubscribe function. */
export function onCelebrate(listener: CelebrationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Subscribe for the lifetime of a component. The latest `listener` is always the one called. */
export function useCelebration(listener: CelebrationListener): void {
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  }, [listener]);
  useEffect(() => onCelebrate((event) => latest.current(event)), []);
}
