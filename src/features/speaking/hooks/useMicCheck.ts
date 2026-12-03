/**
 * A quick microphone check before the simulator: asks for permission from the learner's tap, shows the live input
 * level for a few seconds, then releases the microphone. Says kindly what went wrong when it cannot work.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createRecorder, getSpeechSupport } from '@/lib/speech';

export type MicStatus = 'unknown' | 'checking' | 'ok' | 'problem';

export function useMicCheck(listenMs = 4000) {
  const [status, setStatus] = useState<MicStatus>(() => (getSpeechSupport().recorderProblem ? 'problem' : 'unknown'));
  const [message, setMessage] = useState<string | null>(() => getSpeechSupport().recorderProblem?.message ?? null);
  const [heard, setHeard] = useState(false);
  const meterRef = useRef<HTMLDivElement | null>(null);
  const controller = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const check = useCallback(async (): Promise<boolean> => {
    controller.current?.abort();
    if (timer.current) clearTimeout(timer.current);
    const ctrl = new AbortController();
    controller.current = ctrl;
    setStatus('checking');
    setHeard(false);
    const result = await createRecorder({
      maxSeconds: Math.ceil(listenMs / 1000) + 2,
      onLevel: (level) => {
        meterRef.current?.style.setProperty('--level', level.toFixed(3));
        if (level > 0.08) setHeard(true);
      },
      signal: ctrl.signal,
    });
    if (ctrl.signal.aborted) {
      if (result.ok) result.recorder.cancel();
      return false;
    }
    if (!result.ok) {
      if (result.error.code === 'cancelled') return false;
      setStatus('problem');
      setMessage(result.error.message);
      return false;
    }
    setStatus('ok');
    setMessage(null);
    const rec = result.recorder;
    timer.current = setTimeout(() => {
      rec.cancel();
      meterRef.current?.style.setProperty('--level', '0');
    }, listenMs);
    return true;
  }, [listenMs]);

  return { status, message, heard, meterRef, check };
}
