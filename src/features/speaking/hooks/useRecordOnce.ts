/**
 * Save a finished speaking activity to progress exactly once per screen visit (ARCHITECTURE.md section 8), and
 * remember how long the learner has been on it so `seconds` is real practice time.
 */
import { useCallback, useRef, useState } from 'react';
import { useProgress, type Attempt } from '@/store';

export interface SpeakingAttempt {
  refId: string;
  title: string;
  band?: number;
  mode: string;
  correct?: number;
  total?: number;
  detail?: Record<string, unknown>;
  /** Override the measured time on screen. */
  seconds?: number;
}

export function useRecordOnce() {
  const started = useRef(Date.now());
  const [saved, setSaved] = useState<Attempt | null>(null);
  const done = useRef(false);

  const record = useCallback((a: SpeakingAttempt): Attempt | null => {
    if (done.current) return null;
    done.current = true;
    const seconds = a.seconds ?? Math.min(60 * 60, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
    try {
      const attempt = useProgress.getState().recordAttempt({ kind: 'speaking', seconds, ...a });
      setSaved(attempt);
      return attempt;
    } catch {
      done.current = false;
      return null;
    }
  }, []);

  /** Start the clock again (the learner chose "practise again" on the same screen). */
  const reset = useCallback(() => {
    started.current = Date.now();
    done.current = false;
    setSaved(null);
  }, []);

  return { record, saved, reset };
}
