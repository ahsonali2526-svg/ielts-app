/**
 * Typing checks are saved as ordinary writing attempts (mode "typing", no band and no correct/total), so they earn
 * XP and count as practice time without touching the Writing band estimate or the accuracy averages.
 */
import type { Attempt } from '@/store';

export const TYPING_REF = 'typing-check';
export const TYPING_MODE = 'typing';

export interface TypingRecord {
  wpm: number;
  accuracy: number;
  at: number;
}

/** Every saved typing check, newest first (attempts are stored newest first). */
export function typingHistory(attempts: readonly Pick<Attempt, 'refId' | 'mode' | 'at' | 'detail'>[]): TypingRecord[] {
  return attempts.flatMap((a) => {
    if (a.refId !== TYPING_REF || a.mode !== TYPING_MODE) return [];
    const wpm = a.detail?.['wpm'];
    const accuracy = a.detail?.['accuracy'];
    if (typeof wpm !== 'number' || !Number.isFinite(wpm)) return [];
    return [{ wpm, accuracy: typeof accuracy === 'number' && Number.isFinite(accuracy) ? accuracy : 1, at: a.at }];
  });
}

/** The fastest saved check (ties go to the more accurate one), or `null`. */
export function bestTyping(attempts: readonly Pick<Attempt, 'refId' | 'mode' | 'at' | 'detail'>[]): TypingRecord | null {
  return typingHistory(attempts).reduce<TypingRecord | null>(
    (best, r) => (!best || r.wpm > best.wpm || (r.wpm === best.wpm && r.accuracy > best.accuracy) ? r : best),
    null,
  );
}
