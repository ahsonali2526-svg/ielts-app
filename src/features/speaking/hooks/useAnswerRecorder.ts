/**
 * Exam-style answer recording for the simulator: one take per answer, no review or re-record (like the real test).
 * `begin` opens the microphone and records until `finish` (or the time limit, which calls `onLimit` so the examiner
 * can move on). Where the microphone is unavailable it falls back to timing the answer ("practise aloud"), so the
 * interview always continues. Built on @/lib/speech; cleans up on unmount (docs/handoff/speech.md 1.2).
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  canRecogniseWhileRecording, createRecognizer, createRecorder, createTranscriber, prefersTranscript, releaseRecording,
  type ActivityStats, type Recognizer, type Recorder, type Transcriber,
} from '@/lib/speech';

export type AnswerMode = 'record' | 'practise';
export type AnswerStatus = 'idle' | 'starting' | 'recording' | 'practising' | 'stopping';

export interface AnswerResult {
  seconds: number;
  blob: Blob | null;
  transcript: string;
  activity: ActivityStats | null;
  recorded: boolean;
}

export interface AnswerRecorder {
  status: AnswerStatus;
  /** Seconds into the current answer. */
  seconds: number;
  /** Live transcript (final and interim words), where the browser can transcribe while recording. */
  live: string;
  /** Why recording stopped working (the interview carries on, timing answers instead). */
  problem: string | null;
  /** True once recording has failed and every later answer is timed only. */
  practiseOnly: boolean;
  /** Element whose `--level` CSS variable follows the microphone (0..1). */
  meterRef: RefObject<HTMLDivElement | null>;
  begin: (maxSeconds: number, onLimit: () => void) => Promise<void>;
  finish: () => Promise<AnswerResult>;
  cancel: () => void;
}

const EMPTY: AnswerResult = { seconds: 0, blob: null, transcript: '', activity: null, recorded: false };

export function useAnswerRecorder({ mode, transcribe = true }: { mode: AnswerMode; transcribe?: boolean }): AnswerRecorder {
  const [status, setStatusState] = useState<AnswerStatus>('idle');
  const [seconds, setSeconds] = useState(0);
  const [live, setLive] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [practiseOnly, setPractiseOnly] = useState(mode === 'practise');
  const meterRef = useRef<HTMLDivElement | null>(null);

  const statusRef = useRef<AnswerStatus>('idle');
  const forced = useRef(mode === 'practise');
  // Recording failed once: every later answer is timed only, whatever the chosen mode.
  const failed = useRef(false);
  const controller = useRef<AbortController | null>(null);
  // In the Android app, when the learner chose "Write my words", the phone writes the answer down instead of
  // recording it (one microphone, one user); by default it records, as everywhere else.
  const recorder = useRef<Recorder | Transcriber | null>(null);
  const recognizer = useRef<Recognizer | null>(null);
  const endWaiter = useRef<((text: string) => void) | null>(null);
  const onLimitRef = useRef<() => void>(() => {});
  const finishing = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const mounted = useRef(true);

  const setStatus = (s: AnswerStatus) => {
    statusRef.current = s;
    if (mounted.current) setStatusState(s);
  };
  const setLevel = (level: number) => meterRef.current?.style.setProperty('--level', level.toFixed(3));

  useEffect(() => {
    forced.current = mode === 'practise' || failed.current;
    setPractiseOnly(forced.current);
  }, [mode]);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const teardown = useCallback(() => {
    stopTimer();
    controller.current?.abort();
    controller.current = null;
    try {
      recorder.current?.cancel();
    } catch {
      /* already released */
    }
    recorder.current = null;
    try {
      recognizer.current?.abort();
    } catch {
      /* already stopped */
    }
    recognizer.current = null;
    endWaiter.current = null;
    setLevel(0);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      teardown();
    };
  }, [teardown]);

  const startPractice = (maxSeconds: number) => {
    stopTimer();
    startedAt.current = Date.now();
    setStatus('practising');
    let fired = false;
    timer.current = setInterval(() => {
      const elapsed = (Date.now() - startedAt.current) / 1000;
      if (mounted.current) setSeconds(Math.min(maxSeconds, Math.floor(elapsed)));
      if (elapsed >= maxSeconds && !fired) {
        fired = true;
        onLimitRef.current();
      }
    }, 250);
  };

  const fallBack = (message: string, maxSeconds: number) => {
    failed.current = true;
    forced.current = true;
    if (mounted.current) {
      setProblem(message);
      setPractiseOnly(true);
    }
    startPractice(maxSeconds);
  };

  const begin = useCallback(async (maxSeconds: number, onLimit: () => void) => {
    teardown();
    onLimitRef.current = onLimit;
    finishing.current = false;
    setSeconds(0);
    setLive('');
    if (forced.current) {
      startPractice(maxSeconds);
      return;
    }
    setStatus('starting');
    const ctrl = new AbortController();
    controller.current = ctrl;
    const viaTranscript = transcribe && prefersTranscript();
    const options = {
      maxSeconds,
      onLevel: setLevel,
      onTick: (s: number) => {
        if (mounted.current) setSeconds(s);
      },
      onStop: () => {
        // The time limit (or an unplugged microphone): let the interview move on.
        if (!finishing.current && controller.current === ctrl) onLimitRef.current();
      },
      signal: ctrl.signal,
    };
    const result = viaTranscript
      ? await createTranscriber({
          ...options,
          onText: (final, interim) => {
            if (mounted.current) setLive(`${final} ${interim}`.trim());
          },
        })
      : await createRecorder(options);
    if (!mounted.current || ctrl.signal.aborted) {
      if (result.ok) result.recorder.cancel();
      return;
    }
    if (!result.ok) {
      if (result.error.code !== 'cancelled') fallBack(result.error.message, maxSeconds);
      return;
    }
    recorder.current = result.recorder;
    if (!result.recorder.start()) {
      recorder.current = null;
      fallBack('The microphone could not start, so your answers are being timed instead.', maxSeconds);
      return;
    }
    setStatus('recording');
    if (!viaTranscript && transcribe && canRecogniseWhileRecording()) {
      const r = createRecognizer({
        onResult: ({ final, interim }) => {
          if (mounted.current) setLive(`${final} ${interim}`.trim());
        },
        onEnd: (res) => endWaiter.current?.(res.final),
      });
      if (r.start()) recognizer.current = r;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teardown, transcribe]);

  const stopRecognition = (): Promise<string> => {
    const r = recognizer.current;
    recognizer.current = null;
    if (!r) return Promise.resolve('');
    if (!r.listening) return Promise.resolve(r.transcript.trim());
    return new Promise((resolve) => {
      let done = false;
      const end = (text: string) => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        endWaiter.current = null;
        resolve(text.trim());
      };
      const guard = setTimeout(() => end(r.transcript), 2500);
      endWaiter.current = end;
      try {
        r.stop();
      } catch {
        end(r.transcript);
      }
    });
  };

  const finish = useCallback(async (): Promise<AnswerResult> => {
    const s = statusRef.current;
    finishing.current = true;
    if (s === 'practising') {
      stopTimer();
      const secs = Math.round((Date.now() - startedAt.current) / 1000);
      setStatus('idle');
      return { ...EMPTY, seconds: secs };
    }
    if (s === 'starting') {
      teardown();
      setStatus('idle');
      return EMPTY;
    }
    const rec = recorder.current;
    if (s !== 'recording' || !rec) {
      setStatus('idle');
      return EMPTY;
    }
    setStatus('stopping');
    const take = await rec.stop();
    recorder.current = null;
    controller.current = null;
    const transcript: string = 'transcript' in take && typeof take.transcript === 'string' ? take.transcript : await stopRecognition();
    setLevel(0);
    const blob = take.blob.size > 0 ? take.blob : null;
    // The screen makes its own URL from the blob; the recorder's own one is not needed.
    releaseRecording(take);
    setStatus('idle');
    return { seconds: take.seconds, blob, transcript, activity: take.activity, recorded: blob !== null };
  }, [teardown]);

  const cancel = useCallback(() => {
    finishing.current = true;
    teardown();
    setStatus('idle');
    setSeconds(0);
  }, [teardown]);

  return { status, seconds, live, problem, practiseOnly, meterRef, begin, finish, cancel };
}
