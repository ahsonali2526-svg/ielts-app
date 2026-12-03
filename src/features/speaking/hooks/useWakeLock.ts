/**
 * Keep the screen awake while `active` (a phone dimming mid-answer would be a poor test). Feature-detected: does
 * nothing where the Screen Wake Lock API is missing, blocked by a frame policy, or refused.
 */
import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}
interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let alive = true;
    const acquire = async () => {
      try {
        const api = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
        if (!api || document.visibilityState !== 'visible') return;
        const lock = await api.request('screen');
        if (alive) sentinel = lock;
        else void lock.release().catch(() => {});
      } catch {
        /* refused or unsupported: the test still works */
      }
    };
    // The lock drops when the tab is hidden; take it again when the learner comes back.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    try {
      document.addEventListener('visibilitychange', onVisible);
    } catch {
      /* no document events */
    }
    return () => {
      alive = false;
      try {
        document.removeEventListener('visibilitychange', onVisible);
      } catch {
        /* ignore */
      }
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
