/**
 * Microphone recording with a live input level, on getUserMedia + MediaRecorder + an AnalyserNode.
 *
 * `createRecorder` never throws and never rejects: it resolves with either a recorder or a typed error that says
 * why the microphone is unavailable (no support, not a secure page, blocked by the embedding page, permission
 * refused, no microphone, microphone busy), each with a friendly message ready to show.
 *
 * Whatever happens (stop, cancel, the time limit, an unplugged microphone, an error) the tracks are stopped and the
 * AudioContext is closed, so the browser's recording indicator always goes out.
 *
 * Things worth knowing when building UI on top:
 *   - a recorder is single-use: create a new one for each take (this also re-checks permission cheaply)
 *   - Chrome's WebM files carry no duration, so `<audio>.duration` is Infinity: show `recording.seconds` instead
 *   - on phones the microphone cannot be shared with speech recognition: see `canRecogniseWhileRecording()`
 *   - call `URL.revokeObjectURL(recording.url)` (or `releaseRecording`) when the take is discarded
 */
import { isEmbedded } from './env';
import { analyseActivity, type ActivityStats } from './fluency';

export type RecorderErrorCode =
  | 'unsupported'
  | 'insecure-context'
  | 'blocked-by-policy'
  | 'permission-denied'
  | 'no-microphone'
  | 'microphone-busy'
  /** The caller aborted `options.signal` (usually: the screen closed while the permission prompt was up). */
  | 'cancelled'
  | 'unknown';

export interface RecorderError {
  code: RecorderErrorCode;
  /** Friendly, ready to show. */
  message: string;
  /** True when the app is running inside another page's frame (the host may need to allow the microphone). */
  embedded: boolean;
}

export interface Recording {
  blob: Blob;
  /** Object URL for an <audio> element; '' when the browser cannot make one. */
  url: string;
  /** Length of the take in seconds (one decimal). */
  seconds: number;
  mimeType: string;
  /**
   * Pause statistics from the input level alone (works offline, no transcript). null when the meter was unavailable
   * or could not sample steadily (the tab was in the background, where timers are throttled).
   */
  activity: ActivityStats | null;
}

export type RecorderState = 'ready' | 'recording' | 'stopped' | 'cancelled';

export interface Recorder {
  readonly state: RecorderState;
  /** The container the browser is recording in, e.g. "audio/webm;codecs=opus". */
  readonly mimeType: string;
  /** Seconds recorded so far. */
  readonly seconds: number;
  /**
   * Begin recording. The level meter already runs from creation, so the learner can check their microphone first.
   * Returns false when recording could not begin (the recorder is then `stopped` and the microphone released).
   */
  start(): boolean;
  /** Finish and get the take. Safe to call more than once: later calls return the same take. */
  stop(): Promise<Recording>;
  /** Throw the take away and release the microphone. */
  cancel(): void;
  /** Current input level 0..1, for callers who would rather poll (for example in requestAnimationFrame). */
  getLevel(): number;
}

export type RecorderResult = { ok: true; recorder: Recorder } | { ok: false; error: RecorderError };

export interface RecorderOptions {
  /** Recording stops by itself after this many seconds (then `onStop` fires). */
  maxSeconds: number;
  /** Live input level 0..1, about 20 times a second, from the moment the microphone opens. */
  onLevel?: (level: number) => void;
  /** Elapsed seconds (one decimal) while recording, about five times a second. */
  onTick?: (seconds: number) => void;
  /** The take is ready: after `stop()`, the time limit, or the microphone disappearing. Not called after `cancel()`. */
  onStop?: (recording: Recording) => void;
  /**
   * Abort to give up, typically from a React effect's cleanup. While the permission prompt is still open,
   * `createRecorder` then resolves with the `cancelled` error and releases the microphone the moment it opens;
   * afterwards aborting acts like `recorder.cancel()`. Without this, a screen closed mid-prompt leaves the mic on.
   */
  signal?: AbortSignal;
}

const MESSAGES: Record<RecorderErrorCode, string> = {
  unsupported: 'This browser cannot record audio. You can still practise out loud and time yourself.',
  'insecure-context': 'Recording needs a secure (https) page. Open the app over https to use your microphone.',
  'blocked-by-policy': 'The page this app is embedded in does not allow the microphone. Open the app in its own tab to record.',
  'permission-denied': 'Microphone access is off. Allow it in your browser settings for this site, then try again.',
  'no-microphone': 'No microphone was found. Plug one in or check your device settings, then try again.',
  'microphone-busy': 'Your microphone is busy in another app. Close that app, then try again.',
  cancelled: 'Recording was cancelled.',
  unknown: 'The microphone could not start. Please try again.',
};

const LEVEL_INTERVAL_MS = 50;
const TIMESLICE_MS = 1000;
const AUDIO_BITS = 64_000;
const TICK_EVERY = 4; // level samples per onTick call (200 ms)
const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/aac',
  'audio/wav',
];

/* ------------------------------------------------------------------ support checks */

function recorderError(code: RecorderErrorCode): RecorderError {
  return { code, message: MESSAGES[code], embedded: isEmbedded() };
}

/** null = the browser cannot tell us; true = the embedding page forbids the microphone. */
function blockedByPolicy(): boolean | null {
  try {
    type Policy = { allowsFeature?: (feature: string) => boolean };
    const doc = document as Document & { permissionsPolicy?: Policy; featurePolicy?: Policy };
    const policy = doc.permissionsPolicy ?? doc.featurePolicy;
    if (policy && typeof policy.allowsFeature === 'function') return !policy.allowsFeature('microphone');
  } catch {
    /* unknown */
  }
  return null;
}

type RecorderCtor = typeof MediaRecorder;

function getRecorderCtor(): RecorderCtor | null {
  try {
    return typeof window !== 'undefined' && typeof window.MediaRecorder === 'function' ? window.MediaRecorder : null;
  } catch {
    return null;
  }
}

/** Why recording cannot work here, or null when it looks possible (permission is only known after asking). */
export function recorderProblem(): RecorderError | null {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return recorderError('unsupported');
    if (window.isSecureContext === false) return recorderError('insecure-context');
    if (blockedByPolicy() === true) return recorderError('blocked-by-policy');
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') return recorderError('unsupported');
    if (!getRecorderCtor()) return recorderError('unsupported');
    return null;
  } catch {
    return recorderError('unsupported');
  }
}

export function isRecorderSupported(): boolean {
  return recorderProblem() === null;
}

export type MicPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

/** Whether the learner has already answered the microphone prompt. 'unknown' where the browser will not say. */
export async function queryMicPermission(): Promise<MicPermission> {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return 'unknown';
    const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return status.state === 'granted' || status.state === 'denied' || status.state === 'prompt' ? status.state : 'unknown';
  } catch {
    return 'unknown'; // Firefox and Safari reject the "microphone" name
  }
}

/** The first recording format this browser supports ('' = let the browser choose). */
export function pickMimeType(): string {
  const Ctor = getRecorderCtor();
  if (!Ctor || typeof Ctor.isTypeSupported !== 'function') return '';
  for (const type of MIME_CANDIDATES) {
    try {
      if (Ctor.isTypeSupported(type)) return type;
    } catch {
      /* try the next one */
    }
  }
  return '';
}

function mapMediaError(error: unknown): RecorderErrorCode {
  const name = typeof error === 'object' && error !== null && 'name' in error ? String((error as { name: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return blockedByPolicy() === true ? 'blocked-by-policy' : 'permission-denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'no-microphone';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'microphone-busy';
    case 'TypeError':
    case 'NotSupportedError':
      return 'unsupported';
    default:
      return 'unknown';
  }
}

/** Free the memory behind a take's object URL. */
export function releaseRecording(recording: Pick<Recording, 'url'> | null | undefined): void {
  try {
    if (recording?.url) URL.revokeObjectURL(recording.url);
  } catch {
    /* nothing to free */
  }
}

/* ------------------------------------------------------------------ level meter */

interface Meter {
  read(): number;
  resume(): void;
  close(): void;
}

function createMeter(stream: MediaStream): Meter | null {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (typeof Ctx !== 'function') return null;
    const context = new Ctx();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.2;
    source.connect(analyser); // not connected to the speakers: no echo
    const buffer = new Uint8Array(analyser.fftSize);
    return {
      read() {
        try {
          analyser.getByteTimeDomainData(buffer);
        } catch {
          return 0;
        }
        let sum = 0;
        for (const value of buffer) {
          const x = (value - 128) / 128;
          sum += x * x;
        }
        // Speech sits around 0.05-0.3 RMS; scale so normal talking fills most of the meter.
        return Math.min(1, Math.sqrt(sum / buffer.length) * 3.2);
      },
      resume() {
        try {
          if (context.state === 'suspended') void context.resume().catch(() => {});
        } catch {
          /* stays suspended: the meter reads zero, recording still works */
        }
      },
      close() {
        try {
          source.disconnect();
        } catch {
          /* already gone */
        }
        try {
          if (context.state !== 'closed') void context.close().catch(() => {});
        } catch {
          /* already closed */
        }
      },
    };
  } catch {
    return null; // the meter is a nicety: recording works without it
  }
}

/* ------------------------------------------------------------------ createRecorder */

/**
 * Ask for the microphone and get a recorder ready. Call it from a tap or click so the permission prompt is allowed.
 *
 *   const result = await createRecorder({ maxSeconds: 120, onLevel: setLevel, onTick: setSeconds, onStop: save });
 *   if (!result.ok) return showError(result.error.message);
 *   result.recorder.start();
 *   ...
 *   const take = await result.recorder.stop();   // { blob, url, seconds, mimeType, activity }
 */
export async function createRecorder(options: RecorderOptions): Promise<RecorderResult> {
  const aborted = () => {
    try {
      return options.signal?.aborted === true;
    } catch {
      return false;
    }
  };
  if (aborted()) return { ok: false, error: recorderError('cancelled') };
  const problem = recorderProblem();
  if (problem) return { ok: false, error: problem };
  const Ctor = getRecorderCtor();
  if (!Ctor) return { ok: false, error: recorderError('unsupported') };

  let stream: MediaStream;
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      // Some devices reject the processing hints: ask again for any microphone at all.
      if (mapMediaError(error) !== 'no-microphone' || aborted()) throw error;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  } catch (error) {
    return { ok: false, error: recorderError(aborted() ? 'cancelled' : mapMediaError(error)) };
  }

  const stopTracks = () => {
    try {
      for (const track of stream.getTracks()) track.stop();
    } catch {
      /* already stopped */
    }
  };
  // The screen went away while the learner was answering the permission prompt: hand the microphone straight back.
  if (aborted()) {
    stopTracks();
    return { ok: false, error: recorderError('cancelled') };
  }

  let media: MediaRecorder;
  try {
    const mimeType = pickMimeType();
    // 64 kbps is plenty for one voice and keeps a two-minute take near 1 MB (docs/research/tech.md G6).
    const settings: MediaRecorderOptions = mimeType ? { mimeType, audioBitsPerSecond: AUDIO_BITS } : { audioBitsPerSecond: AUDIO_BITS };
    try {
      media = new Ctor(stream, settings);
    } catch {
      media = new Ctor(stream); // the format check lied: let the browser choose
    }
  } catch {
    stopTracks();
    return { ok: false, error: recorderError('unsupported') };
  }

  const maxSeconds = Number.isFinite(options.maxSeconds) && options.maxSeconds > 0 ? options.maxSeconds : 120;
  const meter = createMeter(stream);
  // Still inside the click that asked for the microphone (Chrome keeps the activation across the prompt), so the
  // "check your microphone" meter moves before start(). Safari and iframes may refuse until start(), which retries.
  meter?.resume();
  const chunks: Blob[] = [];
  const levels: number[] = [];
  let state: RecorderState = 'ready';
  let startedAt = 0;
  let endedAt = 0;
  let shown = 0;
  let sampleCount = 0;
  let released = false;
  let stopPromise: Promise<Recording> | null = null;
  let resolveStop: ((recording: Recording) => void) | null = null;
  let stopGuard: ReturnType<typeof setTimeout> | undefined;
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | null = null;

  /** Seconds recorded: wall-clock time from start() to the moment stop was asked for, capped at the limit. */
  const elapsed = () => (startedAt === 0 ? 0 : Math.min(maxSeconds, ((endedAt || Date.now()) - startedAt) / 1000));
  const round1 = (value: number) => Math.round(value * 10) / 10;
  const emptyTake = (): Recording => ({ blob: new Blob([]), url: '', seconds: 0, mimeType: media.mimeType || '', activity: null });
  const call = <T>(fn: ((value: T) => void) | undefined, value: T) => {
    try {
      fn?.(value);
    } catch {
      /* a throwing callback must not leave the microphone open */
    }
  };

  const release = () => {
    if (released) return;
    released = true;
    clearInterval(sampler);
    clearTimeout(stopGuard);
    clearTimeout(limitTimer);
    stopTracks();
    meter?.close();
    if (onAbort) {
      try {
        options.signal?.removeEventListener('abort', onAbort);
      } catch {
        /* nothing to remove */
      }
      onAbort = null;
    }
    call(options.onLevel, 0);
  };

  /**
   * Level samples should arrive every LEVEL_INTERVAL_MS. In a background tab the browser throttles the timer to once
   * a second or less, so the series has holes and pause statistics from it would be nonsense: give none instead.
   */
  const activityStats = (): ActivityStats | null => {
    if (!meter || levels.length === 0) return null;
    const sampledMs = levels.length * LEVEL_INTERVAL_MS;
    if (sampledMs < elapsed() * 1000 * 0.75) return null;
    return analyseActivity(levels, LEVEL_INTERVAL_MS);
  };

  const finish = () => {
    if (state === 'stopped' || state === 'cancelled') return;
    if (startedAt !== 0 && endedAt === 0) endedAt = Date.now();
    state = 'stopped';
    release();
    const mimeType = media.mimeType || chunks[0]?.type || pickMimeType() || 'audio/webm';
    let blob: Blob;
    try {
      blob = new Blob(chunks, { type: mimeType });
    } catch {
      blob = new Blob([]);
    }
    let url = '';
    try {
      if (blob.size > 0 && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') url = URL.createObjectURL(blob);
    } catch {
      url = '';
    }
    const recording: Recording = {
      blob,
      url,
      seconds: round1(elapsed()),
      mimeType,
      activity: activityStats(),
    };
    resolveStop?.(recording);
    if (startedAt !== 0) call(options.onStop, recording); // a recorder that never started has nothing to hand over
  };

  const requestStop = (): Promise<Recording> => {
    if (stopPromise) return stopPromise;
    if (state === 'cancelled') return (stopPromise = Promise.resolve(emptyTake()));
    stopPromise = new Promise<Recording>((resolve) => {
      resolveStop = resolve;
    });
    if (state !== 'recording') {
      finish(); // never started: an empty take
      return stopPromise;
    }
    endedAt = Date.now(); // the clock stops now, even if the browser takes a moment to hand over the data
    try {
      if (media.state !== 'inactive') {
        media.stop(); // `onstop` follows the final `dataavailable`
        stopGuard = setTimeout(finish, 2000); // some engines forget to fire `onstop`
      } else finish();
    } catch {
      finish();
    }
    return stopPromise;
  };

  media.ondataavailable = (event: BlobEvent) => {
    if (state !== 'cancelled' && event.data && event.data.size > 0) chunks.push(event.data);
  };
  media.onstop = () => finish();
  media.onerror = () => {
    void requestStop();
  };
  for (const track of stream.getTracks()) {
    // Unplugged or revoked mid-take: keep what was captured.
    track.onended = () => {
      if (state === 'recording') void requestStop();
      else if (state === 'ready') recorder.cancel();
    };
  }

  /** The time limit: one last tick showing the full time, then the take is handed over through `onStop`. */
  const hitLimit = () => {
    if (state !== 'recording' || endedAt !== 0) return;
    call(options.onTick, round1(maxSeconds));
    void requestStop();
  };

  // One timer drives the meter and the clock. It is throttled in hidden tabs, which is harmless for the clock
  // (elapsed time comes from the wall clock, not from counting ticks); the time limit has its own timer below.
  const sampler = setInterval(() => {
    const raw = meter ? meter.read() : 0;
    shown = Math.max(raw, shown * 0.8); // fast attack, gentle decay: easier on the eye
    call(options.onLevel, shown);
    if (state !== 'recording' || endedAt !== 0) return;
    levels.push(raw);
    sampleCount += 1;
    const seconds = elapsed();
    if (seconds >= maxSeconds) hitLimit();
    else if (sampleCount % TICK_EVERY === 0) call(options.onTick, round1(seconds));
  }, LEVEL_INTERVAL_MS);

  const recorder: Recorder = {
    get state() {
      return state;
    },
    get mimeType() {
      return media.mimeType || pickMimeType();
    },
    get seconds() {
      return round1(elapsed());
    },
    start() {
      if (state !== 'ready') return false;
      meter?.resume(); // inside the user gesture, for Safari
      try {
        try {
          media.start(TIMESLICE_MS); // data arrives every second, so a crash or a lost `onstop` loses at most that
        } catch {
          media.start();
        }
      } catch {
        void requestStop();
        return false;
      }
      startedAt = Date.now();
      state = 'recording';
      // A single timeout (unlike the sampling interval) still fires about on time in a background tab.
      limitTimer = setTimeout(hitLimit, maxSeconds * 1000);
      call(options.onTick, 0);
      return true;
    },
    stop: requestStop,
    cancel() {
      if (state === 'stopped' || state === 'cancelled') return;
      const wasRecording = state === 'recording';
      state = 'cancelled';
      chunks.length = 0;
      try {
        if (wasRecording && media.state !== 'inactive') media.stop();
      } catch {
        /* already stopped */
      }
      release();
      resolveStop?.(emptyTake());
    },
    getLevel() {
      return released ? 0 : shown;
    },
  };

  if (options.signal) {
    onAbort = () => recorder.cancel();
    try {
      options.signal.addEventListener('abort', onAbort, { once: true });
    } catch {
      onAbort = null;
    }
  }
  return { ok: true, recorder };
}
