/**
 * Tick and untick checklist items in the progress store's `done` map. `markDone` (the contract API) only adds;
 * unticking removes the key through the store's own `setState`, so every subscriber and the backup stay in step.
 * Keys used by this feature never start with an activity kind, so ticking them earns no XP (the linked activities do).
 */
import { useProgress } from '@/store';

export function setDone(key: string, on: boolean): void {
  const state = useProgress.getState();
  if (on) {
    state.markDone(key);
    return;
  }
  if (state.done[key] === undefined) return;
  useProgress.setState((s) => ({ done: Object.fromEntries(Object.entries(s.done).filter(([k]) => k !== key)) }));
}

/** Remove every key that starts with `prefix` (restart a plan, reset the test-day checklist). */
export function clearDone(prefix: string): void {
  const { done } = useProgress.getState();
  if (!Object.keys(done).some((k) => k.startsWith(prefix))) return;
  useProgress.setState((s) => ({ done: Object.fromEntries(Object.entries(s.done).filter(([k]) => !k.startsWith(prefix))) }));
}

/** The whole `done` map (a stable reference until something changes). */
export function useDoneMap(): Readonly<Record<string, number>> {
  return useProgress((s) => s.done);
}
