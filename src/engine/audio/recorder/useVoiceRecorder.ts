/**
 * The VoiceRecorder's brain: asks for the microphone from the learner's tap, records with a live input level,
 * optionally transcribes live, and hands over the take. Drives the pure state machine in logic/recorder.ts.
 *
 * Clean-up rules (docs/handoff/speech.md 1.2): an AbortController cancels a pending permission prompt or a live
 * recorder when the screen closes or the route changes; the recogniser is aborted; object URLs of discarded takes
 * are revoked at once, the kept take's URL when it is replaced or the recorder unmounts.
 */
import { useCallback, useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import {
  AUDIO_NOTE,
  canRecogniseWhileRecording,
  canWriteDown,
  captureMode,
  createRecognizer,
  createRecorder,
  createTranscriber,
  isRecognitionSupported,
  prefersTranscript,
  recorderProblem,
  releaseRecording,
  setCaptureMode,
  type ActivityStats,
  type CaptureMode,
  type Recognizer,
  type Recorder,
  type Recording,
  type Transcriber,
  type Transcription,
  TRANSCRIPT_NOTE,
} from '@/lib/speech';
import { haptic, play } from '@/lib/sound';
import { useStopwatch } from '@/ui';
import { useLatestRef, useRouteChange } from '../hooks';
import { INITIAL_PHASE, isLive, recorderReducer, type RecorderPhase, type Take } from '../logic/recorder';

export interface VoiceRecording {
  /** Object URL of the take (absent when practising without recording). Valid while the VoiceRecorder is mounted. */
  url?: string;
  seconds: number;
  transcript?: string;
  blob?: Blob;
  /** Pause statistics from the input level (null when they could not be measured). */
  activity?: ActivityStats | null;
}

export interface VoiceRecorderOptions {
  maxSeconds: number;
  autoTranscribe?: boolean;
  onRecorded: (recording: VoiceRecording) => void;
}

export interface LiveTranscript {
  final: string;
  interim: string;
}

export interface RecorderActions {
  record: () => Promise<void>;
  stop: () => void;
  /** Give up while the permission prompt is open. */
  cancel: () => void;
  keep: () => void;
  practise: () => void;
  startPractice: () => void;
  finishPractice: () => void;
  /** Back to the idle microphone (from practice). */
  reset: () => void;
}

export interface VoiceRecorderModel {
  phase: RecorderPhase;
  /** Seconds recorded so far (one decimal). */
  seconds: number;
  maxSeconds: number;
  /** Whole seconds in "practise without recording". */
  practiceSeconds: number;
  live: LiveTranscript;
  /** A live transcript will run during recording. */
  canTranscribe: boolean;
  /** Recording looks possible on this device (permission is only known once asked). */
  recordable: boolean;
  /** Why there is no live transcript (unsupported, phone, network ...), when one was asked for. */
  transcriptNote: string | null;
  /**
   * In the Android app, where the phone gives its microphone to a recording or to its recogniser but not both: the
   * learner's choice between a recording to play back ('audio') and the words written down ('words'). Null where
   * there is no such choice.
   */
  capture: { mode: CaptureMode; choose: (mode: CaptureMode) => void } | null;
  /** Attach to the element whose `--level` CSS variable should follow the microphone (0..1). */
  meterRef: RefObject<HTMLDivElement | null>;
  actions: RecorderActions;
}

const NO_LIVE_TRANSCRIPT = 'Live transcripts need Chrome or Edge on a computer. Your recording works without one.';
const PHONE_TRANSCRIPT = 'Phones cannot transcribe and record at the same time, so the report shows your time.';

/** The note under the microphone for a set-up: why there is (or is not) a live transcript. */
function noteFor(autoTranscribe: boolean, viaTranscript: boolean, choosable: boolean): string | null {
  if (viaTranscript) return TRANSCRIPT_NOTE;
  if (!autoTranscribe || canRecogniseWhileRecording()) return null;
  if (choosable) return AUDIO_NOTE;
  return isRecognitionSupported() ? PHONE_TRANSCRIPT : NO_LIVE_TRANSCRIPT;
}

function initialPhase(viaTranscript: boolean): RecorderPhase {
  if (viaTranscript) return INITIAL_PHASE;
  const problem = recorderProblem();
  return problem ? { kind: 'error', issue: problem.code === 'cancelled' ? 'unknown' : problem.code, message: problem.message, embedded: problem.embedded } : INITIAL_PHASE;
}

export function useVoiceRecorder({ maxSeconds, autoTranscribe = false, onRecorded }: VoiceRecorderOptions): VoiceRecorderModel {
  const limit = Number.isFinite(maxSeconds) && maxSeconds > 0 ? maxSeconds : 120;
  const [phase, dispatch] = useReducer(recorderReducer, autoTranscribe && prefersTranscript(), initialPhase);
  const [seconds, setSeconds] = useState(0);
  const [live, setLive] = useState<LiveTranscript>({ final: '', interim: '' });
  // In the Android app the learner picks a recording to play back or the words written down (one microphone, one
  // user: the phone cannot do both at once). Recording is the default.
  const [choosable] = useState(() => autoTranscribe && canWriteDown());
  const [mode, setMode] = useState<CaptureMode>(() => (choosable ? captureMode() : 'audio'));
  const viaTranscript = choosable ? mode === 'words' : autoTranscribe && prefersTranscript();
  const canTranscribe = autoTranscribe && (viaTranscript || canRecogniseWhileRecording());
  const [recorderOk] = useState(() => recorderProblem() === null);
  const recordable = viaTranscript || recorderOk;
  const [transcriptNote, setTranscriptNote] = useState<string | null>(() => noteFor(autoTranscribe, viaTranscript, choosable));
  const { seconds: watchSeconds, start: startWatch, pause: pauseWatch, reset: resetWatch } = useStopwatch();
  const onRecordedRef = useLatestRef(onRecorded);

  const meterRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const mounted = useRef(true);
  const abort = useRef<AbortController | null>(null);
  const recorder = useRef<Recorder | Transcriber | null>(null);
  const recognizer = useRef<Recognizer | null>(null);
  const endWaiter = useRef<((text: string) => void) | null>(null);
  const current = useRef<Take | null>(null); // the take on screen, not yet kept
  const kept = useRef<Take | null>(null);

  const setLevel = (level: number) => meterRef.current?.style.setProperty('--level', level.toFixed(3));

  const stopRecognition = useCallback((): Promise<string> => {
    const r = recognizer.current;
    recognizer.current = null;
    if (!r) return Promise.resolve('');
    if (!r.listening) return Promise.resolve(r.transcript.trim());
    return new Promise((resolve) => {
      let done = false;
      const finish = (text: string) => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        endWaiter.current = null;
        resolve(text.trim());
      };
      // The recogniser delivers its last words, then ends; never wait for ever.
      const guard = setTimeout(() => finish(r.transcript), 2500);
      endWaiter.current = finish;
      try {
        r.stop();
      } catch {
        finish(r.transcript);
      }
    });
  }, []);

  const finishTake = useCallback(
    async (recording: Recording | Transcription) => {
      dispatch({ type: 'stopping' });
      recorder.current = null;
      const transcript = 'transcript' in recording ? recording.transcript : await stopRecognition();
      // Left the screen, or the route changed while the last words were coming in: nobody will see this take.
      if (!mounted.current || !isLive(phaseRef.current)) {
        releaseRecording(recording);
        return;
      }
      const take: Take = { url: recording.url, seconds: recording.seconds, blob: recording.blob, transcript, activity: recording.activity };
      current.current = take;
      setSeconds(recording.seconds);
      setLevel(0);
      dispatch({ type: 'stopped', take });
    },
    [stopRecognition],
  );

  const startRecognition = useCallback(() => {
    if (!canTranscribe || viaTranscript) return;
    const r = createRecognizer({
      onResult: ({ final, interim }) => setLive({ final, interim }),
      onError: (e) => setTranscriptNote(e.message),
      onEnd: (result) => endWaiter.current?.(result.final),
    });
    if (r.start()) recognizer.current = r;
  }, [canTranscribe, viaTranscript]);

  const releaseCurrent = () => {
    if (current.current && current.current !== kept.current) releaseRecording(current.current);
    current.current = null;
  };

  const record = useCallback(async () => {
    if (isLive(phaseRef.current)) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    releaseCurrent();
    setSeconds(0);
    setLive({ final: '', interim: '' });
    dispatch({ type: 'request' });
    play('tap');
    const shared = { maxSeconds: limit, signal: controller.signal, onLevel: setLevel, onTick: setSeconds };
    const result = viaTranscript
      ? await createTranscriber({
          ...shared,
          onStop: (take) => void finishTake(take),
          onText: (final, interim) => setLive({ final, interim }),
          onError: (message) => setTranscriptNote(message),
        })
      : await createRecorder({ ...shared, onStop: (take) => void finishTake(take) });
    // A newer request (or Cancel, or leaving the screen) took over while the prompt was open: this answer is stale
    // and must not touch the newer request's state.
    const stale = abort.current !== controller || controller.signal.aborted || !mounted.current;
    if (!result.ok) {
      if (!stale) dispatch({ type: 'failed', code: result.error.code, message: result.error.message, embedded: result.error.embedded });
      return;
    }
    if (stale) {
      result.recorder.cancel();
      return;
    }
    recorder.current = result.recorder;
    if (!result.recorder.start()) {
      recorder.current = null;
      dispatch({ type: 'failed', code: 'unknown', message: 'The microphone could not start. Please try again.', embedded: false });
      return;
    }
    haptic('tap');
    startRecognition(); // same tap as start(), as the recogniser prefers
    dispatch({ type: 'granted' });
  }, [limit, finishTake, startRecognition, viaTranscript]);

  const stop = useCallback(() => {
    const r = recorder.current;
    if (!r || phaseRef.current.kind !== 'recording') return;
    dispatch({ type: 'stopping' });
    void r.stop(); // onStop hands the take to finishTake
  }, []);

  const cancelLive = useCallback(() => {
    abort.current?.abort(); // cancels a pending prompt, or a live recorder through its signal
    abort.current = null;
    recorder.current?.cancel();
    recorder.current = null;
    recognizer.current?.abort();
    recognizer.current = null;
    setLevel(0);
  }, []);

  const keep = useCallback(() => {
    const p = phaseRef.current;
    if (p.kind !== 'recorded') return;
    if (kept.current && kept.current !== p.take) releaseRecording(kept.current);
    kept.current = p.take;
    current.current = null;
    dispatch({ type: 'keep' });
    play('complete');
    const { url, seconds: s, transcript, blob, activity } = p.take;
    onRecordedRef.current({ url: url || undefined, seconds: s, transcript: transcript || undefined, blob: blob ?? undefined, activity });
  }, [onRecordedRef]);

  const finishPractice = useCallback(() => {
    if (phaseRef.current.kind !== 'practice') return;
    pauseWatch();
    const s = Math.min(watchSeconds, limit);
    dispatch({ type: 'practise-done', seconds: s });
    play('complete');
    onRecordedRef.current({ seconds: s });
  }, [pauseWatch, watchSeconds, limit, onRecordedRef]);

  // The examiner's hard stop applies to practice without recording too.
  useEffect(() => {
    if (phase.kind === 'practice' && phase.running && watchSeconds >= limit) finishPractice();
  }, [phase, watchSeconds, limit, finishPractice]);

  useRouteChange(() => {
    if (isLive(phaseRef.current)) {
      cancelLive();
      dispatch({ type: 'reset' });
    }
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelLive();
      releaseRecording(current.current);
      releaseRecording(kept.current);
      current.current = null;
      kept.current = null;
    };
  }, [cancelLive]);

  const choose = useCallback(
    (next: CaptureMode) => {
      if (!choosable || isLive(phaseRef.current)) return;
      setCaptureMode(next);
      setMode(next);
      setTranscriptNote(noteFor(autoTranscribe, next === 'words', true));
      // A microphone problem belonged to the old choice: start again from the microphone with the new one.
      if (phaseRef.current.kind === 'error') dispatch({ type: 'reset' });
    },
    [choosable, autoTranscribe],
  );

  const actions: RecorderActions = {
    record,
    stop,
    cancel: () => {
      cancelLive();
      dispatch({ type: 'reset' });
    },
    keep,
    practise: () => {
      resetWatch(0);
      dispatch({ type: 'practise' });
    },
    startPractice: () => {
      startWatch();
      dispatch({ type: 'practise-start' });
    },
    finishPractice,
    reset: () => {
      resetWatch(0);
      dispatch({ type: 'reset' });
    },
  };

  const capture = choosable ? { mode, choose } : null;
  return { phase, seconds, maxSeconds: limit, practiceSeconds: watchSeconds, live, canTranscribe, recordable, transcriptNote, capture, meterRef, actions };
}
