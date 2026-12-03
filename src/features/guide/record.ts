/**
 * Recording guide activity (ARCHITECTURE.md section 8). Reading is a read-only activity: the first time only, one
 * `recordAttempt({ kind: 'guide' })` gives the small reading XP, counts towards the guide badges and quests, adds
 * the reading time to today's goal and sets `done['guide/<id>']`. `markDone` follows for the contract; it is a
 * no-op by then, so XP is never paid twice.
 */
import { useProgress } from '@/store';
import { guideKey } from './logic';

/** Record a guide item once. Returns true when this call recorded it, false when it was already done. */
export function recordGuideOnce(refId: string, title: string, seconds: number, mode = 'read'): boolean {
  if (!refId) return false;
  const key = guideKey(refId);
  const state = useProgress.getState();
  if (state.done[key] !== undefined) return false;
  state.recordAttempt({ kind: 'guide', refId, title, seconds: Math.max(0, Math.round(seconds)), mode });
  useProgress.getState().markDone(key);
  return true;
}
