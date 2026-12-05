/**
 * Spoken answers written down by the phone, for the Android app.
 *
 * A phone gives its microphone to either a recording or the speech recogniser, never both (Android's recogniser runs
 * in another app, and a second capture at the same time is silenced or refused). In the installed Android app the
 * learner therefore chooses how Speaking takes an answer (`captureMode`):
 *   'audio'  (the default) records the answer, so they can listen back; there is no transcript on the phone.
 *   'words'  the phone's own recogniser (native-recognition.ts) writes the answer down for feedback on the words;
 *            no audio is kept.
 * This module wraps the recogniser in the same shape as `createRecorder`, so a screen swaps one for the other with
 * no other change: the take has no audio (`blob` is empty, `url` is ''), plus the `transcript`.
 *
 * Everywhere else (browsers, computers, phones without a recogniser) there is no choice to make:
 * `prefersTranscript()` is false and Speaking records audio.
 */
import { phoneSpeech, onPhoneLevel } from './env';
import { createRecognizer, isRecognitionSupported } from './recognition';
import type { Recorder, RecorderError, RecorderOptions, RecorderState, Recording } from './recorder';
import { safeStorage } from '@/lib/storage';

export interface Transcription extends Recording {
  /** What the phone heard, final words only. */
  transcript: string;
}

export interface Transcriber extends Omit<Recorder, 'stop'> {
  stop(): Promise<Transcription>;
}

export type TranscriberResult = { ok: true; recorder: Transcriber } | { ok: false; error: RecorderError };

export interface TranscriberOptions extends Omit<RecorderOptions, 'onStop'> {
  /** The take is ready: after `stop()` or the time limit. Not called after `cancel()`. */
  onStop?: (take: Transcription) => void;
  /** Words so far (final and still being worked out), as they come in. */
  onText?: (final: string, interim: string) => void;
  /** The phone's recogniser failed (no connection, microphone taken ...): a friendly message to show. */
  onError?: (message: string) => void;
  lang?: string;
}

/** Notice for the learner in 'words' mode, shown where a recording would otherwise be. */
export const TRANSCRIPT_NOTE =
  'On this phone, Speaking writes down what you say so you get feedback on your words. It does not keep an audio recording.';

/** Notice for the learner in 'audio' mode on a phone that could write the answer down instead. */
export const AUDIO_NOTE = 'You can play your answer back. To get feedback on your words instead, choose Write my words (no recording is kept).';

/** How Speaking takes an answer in the Android app: a recording to play back, or the words written down. */
export type CaptureMode = 'audio' | 'words';

const CAPTURE_KEY = 'c9.speaking.capture';

/** The learner's choice on this device ('audio' until they pick 'words'). */
export function captureMode(): CaptureMode {
  try {
    return safeStorage.getItem(CAPTURE_KEY) === 'words' ? 'words' : 'audio';
  } catch {
    return 'audio';
  }
}

export function setCaptureMode(mode: CaptureMode): void {
  try {
    safeStorage.setItem(CAPTURE_KEY, mode);
  } catch {
    /* the choice lasts for this visit only */
  }
}

/** True inside the Android app once the phone has a recogniser: the learner may choose words instead of audio. */
export function canWriteDown(): boolean {
  return phoneSpeech.available && isRecognitionSupported();
}

const STOP_WAIT_MS = 2500;
const TICK_MS = 200;

/** True inside the Android app when the learner chose to have the phone write the answer down instead of recording. */
export function prefersTranscript(): boolean {
  return canWriteDown() && captureMode() === 'words';
}

const error = (code: RecorderError['code'], message: string): RecorderError => ({ code, message, embedded: false });

export async function createTranscriber(options: TranscriberOptions): Promise<TranscriberResult> {
  const aborted = () => options.signal?.aborted === true;
  if (aborted()) return { ok: false, error: error('cancelled', 'Recording was cancelled.') };
  if (!canWriteDown()) {
    return { ok: false, error: error('unsupported', 'This phone cannot write down speech. You can still practise out loud.') };
  }
  const allowed = phoneSpeech.requestMic ? await phoneSpeech.requestMic() : true;
  if (aborted()) return { ok: false, error: error('cancelled', 'Recording was cancelled.') };
  if (!allowed) {
    return {
      ok: false,
      error: error('permission-denied', 'Microphone access is off. Allow the microphone for this app in your phone settings, then try again.'),
    };
  }

  const maxSeconds = Number.isFinite(options.maxSeconds) && options.maxSeconds > 0 ? options.maxSeconds : 120;
  let state: RecorderState = 'ready';
  let startedAt = 0;
  let endedAt = 0;
  let level = 0;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  let stopPromise: Promise<Transcription> | null = null;
  let endWaiter: ((text: string) => void) | null = null;

  const call = <T extends unknown[]>(fn: ((...args: T) => void) | undefined, ...args: T) => {
    try {
      fn?.(...args);
    } catch {
      /* a throwing callback must not leave the microphone open */
    }
  };

  const recognizer = createRecognizer({
    lang: options.lang,
    onResult: ({ final, interim }) => call(options.onText, final, interim),
    onError: (e) => call(options.onError, e.message),
    onEnd: (res) => endWaiter?.(res.final),
  });
  const unlisten = onPhoneLevel((value) => {
    level = value;
    call(options.onLevel, value);
  });

  const elapsed = () => (startedAt === 0 ? 0 : Math.min(maxSeconds, ((endedAt || Date.now()) - startedAt) / 1000));
  const round1 = (value: number) => Math.round(value * 10) / 10;
  const release = () => {
    clearInterval(ticker);
    clearTimeout(limitTimer);
    unlisten();
    level = 0;
    call(options.onLevel, 0);
    if (onAbort) options.signal?.removeEventListener('abort', onAbort);
  };
  const take = (transcript: string): Transcription => ({
    blob: new Blob([]),
    url: '',
    seconds: round1(elapsed()),
    mimeType: '',
    activity: null,
    transcript: transcript.trim(),
  });

  const finish = (): Promise<Transcription> => {
    if (stopPromise) return stopPromise;
    if (startedAt !== 0 && endedAt === 0) endedAt = Date.now();
    const wasRecording = state === 'recording';
    state = 'stopped';
    release();
    stopPromise = new Promise<Transcription>((resolve) => {
      if (!recognizer.listening) {
        resolve(take(recognizer.transcript));
        return;
      }
      let done = false;
      const end = (text: string) => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        endWaiter = null;
        resolve(take(text));
      };
      const guard = setTimeout(() => end(recognizer.transcript), STOP_WAIT_MS);
      endWaiter = end;
      try {
        recognizer.stop();
      } catch {
        end(recognizer.transcript);
      }
    }).then((result) => {
      if (wasRecording) call(options.onStop, result);
      return result;
    });
    return stopPromise;
  };

  const cancel = () => {
    if (state === 'cancelled') return;
    state = 'cancelled';
    release();
    try {
      recognizer.abort();
    } catch {
      /* already stopped */
    }
  };

  let onAbort: (() => void) | null = () => cancel();
  options.signal?.addEventListener('abort', onAbort);

  const transcriber: Transcriber = {
    get state() {
      return state;
    },
    mimeType: '',
    get seconds() {
      return round1(elapsed());
    },
    start() {
      if (state !== 'ready') return false;
      if (!recognizer.start()) {
        state = 'stopped';
        release();
        return false;
      }
      state = 'recording';
      startedAt = Date.now();
      ticker = setInterval(() => call(options.onTick, round1(elapsed())), TICK_MS);
      limitTimer = setTimeout(() => void finish(), maxSeconds * 1000);
      return true;
    },
    stop: finish,
    cancel,
    getLevel: () => level,
  };
  return { ok: true, recorder: transcriber };
}
