/**
 * The small "Saved" toast every setting shows. Changes are written by the stores at once; this only tells the
 * learner. One toast id is reused, so a run of quick changes (dragging a slider, typing a name) updates one toast
 * in place instead of stacking several, and typing waits for a short pause before saying anything.
 */
import { toast } from '@/ui';

export const SAVED_TOAST_ID = 'settings-saved';
const SAVED_MS = 1800;

/** Show "Saved" now, with an optional detail such as "Theme: Dark". */
export function notifySaved(detail?: string): void {
  toast.success('Saved', { id: SAVED_TOAST_ID, description: detail, duration: SAVED_MS });
}

/**
 * A debounced `notifySaved` for continuous input. `schedule(detail)` restarts the wait; `flush()` says it now if
 * something is waiting (call it on blur); `cancel()` drops it (call it on unmount).
 */
export function createSaveNotifier(delayMs = 700, notify: (detail?: string) => void = notifySaved) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiting: { detail?: string } | null = null;
  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    schedule(detail?: string) {
      waiting = { detail };
      clear();
      timer = setTimeout(() => {
        timer = null;
        const next = waiting;
        waiting = null;
        if (next) notify(next.detail);
      }, delayMs);
    },
    flush() {
      if (!waiting) return;
      clear();
      const next = waiting;
      waiting = null;
      notify(next.detail);
    },
    cancel() {
      clear();
      waiting = null;
    },
  };
}

export type SaveNotifier = ReturnType<typeof createSaveNotifier>;
