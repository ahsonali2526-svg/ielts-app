import { useCallback, useEffect, useRef } from 'react';
import { useProgress } from '@/store';
import { saveSession, type ReadMode } from '../session';

interface AutosaveInput {
  /** Progress key, `reading/<id>`. */
  progressKey: string;
  setId: string;
  enabled: boolean;
  answers: Readonly<Record<number, string>>;
  seconds: number;
  mode: ReadMode;
  flagged: ReadonlySet<number>;
}

/**
 * Keeps a running passage safe: answers and flags shortly after each change, the clock every 15 seconds, and
 * everything when the tab is hidden, the page closes or the screen unmounts. Nothing is saved for a run with no
 * answers and under half a minute on the clock, so opening a passage by mistake does not mark it "in progress".
 * `stop()` ends saving for good (call it before recording the attempt, which clears the saved run).
 */
export function useAutosave({ progressKey, setId, enabled, answers, seconds, mode, flagged }: AutosaveInput) {
  const latest = useRef({ enabled, answers, seconds, mode, flagged });
  const stopped = useRef(false);
  useEffect(() => {
    latest.current = { enabled, answers, seconds, mode, flagged };
  }, [enabled, answers, seconds, mode, flagged]);

  const save = useCallback(() => {
    const s = latest.current;
    if (stopped.current || !s.enabled) return;
    if (Object.keys(s.answers).length === 0 && s.seconds < 30) return;
    useProgress.getState().saveInProgress(progressKey, { answers: s.answers, elapsed: s.seconds });
    saveSession(setId, { mode: s.mode, flagged: [...s.flagged] });
  }, [progressKey, setId]);

  const stop = useCallback(() => {
    stopped.current = true;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(save, 400);
    return () => window.clearTimeout(timer);
  }, [answers, flagged, mode, enabled, save]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setInterval(save, 15_000);
    return () => window.clearInterval(timer);
  }, [enabled, save]);

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [save]);

  return { save, stop };
}
