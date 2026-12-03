import { useEffect, useRef } from 'react';
import { useProgress } from '@/store';
import type { MockAction, MockState } from '../logic/machine';
import { encodeState, progressKey } from '../logic/persist';

/**
 * Sends whole-second `tick`s measured from the wall clock while `active`, so a throttled background tab (one timer a
 * minute) still counts the right time. Fractions carry over between ticks.
 */
export function useSittingClock(active: boolean, dispatch: (action: MockAction) => void): void {
  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    let carry = 0;
    const tick = () => {
      const now = Date.now();
      carry += Math.max(0, now - last);
      last = now;
      const seconds = Math.floor(carry / 1000);
      if (seconds > 0) {
        carry -= seconds * 1000;
        dispatch({ type: 'tick', seconds });
      }
    };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [active, dispatch]);
}

/**
 * Keeps the sitting in `useProgress.inProgress["mock/<id>"]`: soon after each change (answers, stage), at least every
 * 15 seconds of clock, and when the page is hidden or closed. Returns `save` for a "Leave" button.
 */
export function useSittingSave(state: MockState, enabled: boolean): { save: () => void } {
  const latest = useRef(state);
  const on = useRef(enabled);
  useEffect(() => {
    latest.current = state;
    on.current = enabled;
  });
  const save = useRef(() => {
    if (!on.current) return;
    useProgress.getState().saveInProgress(progressKey(latest.current.testId), encodeState(latest.current));
  }).current;

  // Content changes (not the clock) save after a short pause; the clock alone saves every 15 seconds.
  const { remaining: _r, elapsed, spent: _s, notice: _n, ...content } = state;
  const fingerprint = JSON.stringify(content);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(save, 600);
    return () => window.clearTimeout(timer);
  }, [fingerprint, enabled, save]);
  const bucket = Math.floor(elapsed / 15);
  useEffect(() => {
    if (enabled && bucket > 0) save();
  }, [bucket, enabled, save]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [save]);
  return { save };
}
