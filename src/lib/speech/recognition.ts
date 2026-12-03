/**
 * Optional live transcript on top of SpeechRecognition / webkitSpeechRecognition.
 *
 * Strictly an enhancement: Firefox has no recogniser, Chrome's needs an internet connection, and phones cannot share
 * the microphone between the recogniser and a recording. Everything that uses a transcript must also work without
 * one (docs/research/speaking.md section 10.2: recording first, transcript-based analytics as an extra).
 *
 * What this wrapper adds:
 *   - one continuous transcript across the engine's silence time-outs (it restarts itself until `stop()`)
 *   - no duplicated text on Android, where continuous mode repeats itself
 *   - typed, friendly errors, and a restart limit so a broken service cannot loop for ever
 *   - no throwing: on unsupported browsers `start()` returns false and `onError` gets `unsupported`
 */
import { isAndroid, userAgent } from './env';

export type RecognitionErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-microphone'
  | 'network'
  | 'language-not-supported'
  | 'unavailable';

export interface RecognitionError {
  code: RecognitionErrorCode;
  /** Friendly, ready to show. */
  message: string;
}

export interface RecognitionResult {
  /** Everything recognised so far that will not change. */
  final: string;
  /** Words still being worked out (shown greyed, replaced by the next result). */
  interim: string;
  /** `final` split into the stretches the engine heard between pauses. */
  segments: string[];
}

export interface RecognizerOptions {
  /** BCP 47 tag. Default 'en-GB'. */
  lang?: string;
  /** Report words as they are guessed, not only once final. Default true. */
  interim?: boolean;
  onResult?: (result: RecognitionResult) => void;
  onError?: (error: RecognitionError) => void;
  /** Listening has stopped for good (after `stop()`, `abort()` or a fatal error). */
  onEnd?: (result: RecognitionResult) => void;
}

export interface Recognizer {
  readonly supported: boolean;
  /** True from `start()` until listening stops for good. */
  readonly listening: boolean;
  /** The final transcript so far. */
  readonly transcript: string;
  /** Begin listening. Returns false when recognition is unsupported. Call from a tap or click. */
  start(): boolean;
  /** Finish: the engine delivers what it has, then `onEnd` fires. */
  stop(): void;
  /** Stop at once and discard anything still being recognised. */
  abort(): void;
  /** Clear the transcript (for a new answer). */
  reset(): void;
}

/* ---------- the small part of the native API we use (lib.dom has no SpeechRecognition interface) ---------- */

interface NativeAlternative {
  transcript: string;
}
interface NativeResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: NativeAlternative | undefined;
}
interface NativeResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: NativeResult | undefined };
}
interface NativeRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: NativeResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => NativeRecognition;

const MESSAGES: Record<RecognitionErrorCode, string> = {
  unsupported: 'Live transcripts are not available in this browser. Your recording works without one.',
  'permission-denied': 'Microphone access is off, so there is no live transcript. Allow the microphone and try again.',
  'no-microphone': 'No microphone was found for the live transcript.',
  network: 'The live transcript needs an internet connection. Your recording still works offline.',
  'language-not-supported': 'This browser cannot transcribe English on this device.',
  unavailable: 'The live transcript stopped responding. Your recording is not affected.',
};

const RESTART_DELAY_MS = 250;
const STOP_GUARD_MS = 1500;
/** A session that ends this soon with nothing heard did not really listen (the service is failing). */
const QUICK_END_MS = 1500;
/** More quick failures than this in a row means the service is broken, not that the learner is quiet. */
const MAX_QUICK_FAILURES = 5;
/**
 * Silence time-outs are normal (thinking time, Part 2 notes) and restart freely, but not for ever: this many in a
 * row (several minutes of silence) ends listening quietly in case the caller forgot to call `stop()`.
 */
const MAX_SILENT_RESTARTS = 40;

function getCtor(): RecognitionCtor | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    return typeof Ctor === 'function' ? (Ctor as RecognitionCtor) : null;
  } catch {
    return null;
  }
}

const isAppleMobile = () => {
  const ua = userAgent();
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  try {
    return /Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1; // iPadOS
  } catch {
    return false;
  }
};

/** True when this browser has a speech recogniser (it may still need a connection to work). */
export function isRecognitionSupported(): boolean {
  return getCtor() !== null;
}

/**
 * Can a live transcript run while `createRecorder` is recording? Phones give the microphone to one or the other,
 * so there the UI should record first and skip the live transcript.
 */
export function canRecogniseWhileRecording(): boolean {
  return isRecognitionSupported() && !isAndroid() && !isAppleMobile();
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

function mapError(native: string | undefined): { code: RecognitionErrorCode; fatal: boolean } | null {
  switch (native) {
    case 'no-speech': // silence: the engine ends and we restart
    case 'aborted': // our own abort()
      return null;
    case 'not-allowed':
    case 'service-not-allowed':
      return { code: 'permission-denied', fatal: true };
    case 'audio-capture':
      return { code: 'no-microphone', fatal: true };
    case 'network':
      return { code: 'network', fatal: true };
    case 'language-not-supported':
      return { code: 'language-not-supported', fatal: true };
    default:
      return { code: 'unavailable', fatal: false };
  }
}

/**
 * Create a recogniser. Always returns an object, even where recognition is unsupported (check `supported`).
 *
 *   const recognizer = createRecognizer({ onResult: ({ final, interim }) => setText(final + ' ' + interim) });
 *   if (recognizer.supported && canRecogniseWhileRecording()) recognizer.start();
 *   ...
 *   recognizer.stop();     // then analyseSpeech(recognizer.transcript, seconds)
 */
export function createRecognizer(options: RecognizerOptions = {}): Recognizer {
  const Ctor = getCtor();
  const lang = options.lang ?? 'en-GB';
  const wantInterim = options.interim ?? true;

  let native: NativeRecognition | null = null;
  let live = false; // between start() and the final onEnd
  let wanted = false; // keep reopening the engine when it times out
  let running = false; // a native session is open
  let committed: string[] = []; // final segments from earlier native sessions
  let session: string[] = []; // final segments of the open native session
  let interim = '';
  let quickFailures = 0;
  let silentRestarts = 0;
  let openedAt = 0;
  let heard = false; // the open native session produced any result
  let resultCount = 0; // length of the open native session's result list, as last reported
  let skipBefore = 0; // results of the open session from before reset(): the engine keeps re-sending them
  let restartTimer: ReturnType<typeof setTimeout> | undefined;
  let stopGuard: ReturnType<typeof setTimeout> | undefined;

  const snapshot = (): RecognitionResult => {
    const segments = [...committed, ...session].filter((s) => s.length > 0);
    return { final: segments.join(' '), interim, segments };
  };
  const call = <T>(fn: ((value: T) => void) | undefined, value: T) => {
    try {
      fn?.(value);
    } catch {
      /* a throwing callback must not stop recognition */
    }
  };
  const raise = (code: RecognitionErrorCode) => call(options.onError, { code, message: MESSAGES[code] });

  const detach = () => {
    if (!native) return;
    native.onresult = null;
    native.onerror = null;
    native.onend = null;
    native = null;
  };

  /** Listening is over for good: tidy up and tell the caller, once. */
  const conclude = () => {
    clearTimeout(restartTimer);
    clearTimeout(stopGuard);
    restartTimer = stopGuard = undefined;
    wanted = false;
    running = false;
    committed = [...committed, ...session];
    session = [];
    interim = '';
    detach();
    if (!live) return;
    live = false;
    call(options.onEnd, snapshot());
  };

  /** Some engines never fire `onend` after stop() or an error: do not leave the caller waiting. */
  const guardEnd = () => {
    clearTimeout(stopGuard);
    stopGuard = setTimeout(() => {
      const instance = native;
      detach();
      try {
        instance?.abort();
      } catch {
        /* already closed */
      }
      conclude();
    }, STOP_GUARD_MS);
  };

  const open = () => {
    if (!Ctor || !wanted || running) return;
    let instance: NativeRecognition;
    try {
      instance = new Ctor(); // a fresh instance each time: restarting a used one throws InvalidStateError in Chrome
      instance.lang = lang;
      // Android's continuous mode repeats every phrase; one-shot sessions chained by our restart do not.
      instance.continuous = !isAndroid();
      instance.interimResults = wantInterim;
      instance.maxAlternatives = 1;
    } catch {
      raise('unavailable');
      conclude();
      return;
    }
    native = instance;

    instance.onresult = (event) => {
      if (native !== instance) return;
      // Rebuild from the whole list every time: appending by resultIndex double-counts on some engines.
      const finals: string[] = [];
      let pending = '';
      const count = event.results.length;
      if (count < skipBefore) skipBefore = 0; // the engine started a new list: nothing in it predates reset()
      resultCount = count;
      for (let i = skipBefore; i < count; i += 1) {
        const result = event.results[i];
        const text = tidy(result?.[0]?.transcript ?? '');
        if (!result || !text) continue;
        if (!result.isFinal) {
          pending = tidy(`${pending} ${text}`);
          continue;
        }
        const previous = finals[finals.length - 1];
        // Some engines re-send a growing phrase as a new final result: keep the longest version only.
        if (previous !== undefined && text.toLowerCase().startsWith(previous.toLowerCase())) finals[finals.length - 1] = text;
        else finals.push(text);
      }
      session = finals;
      interim = pending;
      if (finals.length > 0 || pending) {
        heard = true;
        quickFailures = 0;
        silentRestarts = 0;
      }
      call(options.onResult, snapshot());
    };

    instance.onerror = (event) => {
      if (native !== instance) return;
      const mapped = mapError(event?.error);
      if (!mapped) return;
      if (mapped.fatal) {
        raise(mapped.code);
        wanted = false; // `onend` normally follows and concludes
        guardEnd();
      }
    };

    instance.onend = () => {
      if (native !== instance) return;
      running = false;
      committed = [...committed, ...session];
      session = [];
      interim = '';
      detach();
      if (!wanted) {
        conclude();
        return;
      }
      // The engine timed out on silence (or finished a one-shot session): open another.
      let delay = RESTART_DELAY_MS;
      if (!heard) {
        if (Date.now() - openedAt < QUICK_END_MS) {
          quickFailures += 1;
          if (quickFailures > MAX_QUICK_FAILURES) {
            raise('unavailable');
            conclude();
            return;
          }
          delay = RESTART_DELAY_MS * 2 ** quickFailures; // back off: 0.5 s, 1 s, 2 s ...
        } else {
          quickFailures = 0;
          silentRestarts += 1;
          if (silentRestarts > MAX_SILENT_RESTARTS) {
            conclude();
            return;
          }
        }
      }
      restartTimer = setTimeout(open, delay);
    };

    try {
      heard = false;
      resultCount = 0;
      skipBefore = 0;
      openedAt = Date.now();
      instance.start();
      running = true;
    } catch {
      detach();
      raise('unavailable');
      conclude();
    }
  };

  return {
    supported: Ctor !== null,
    get listening() {
      return live;
    },
    get transcript() {
      return snapshot().final;
    },
    start() {
      if (!Ctor) {
        raise('unsupported');
        return false;
      }
      if (live) return true;
      live = true;
      wanted = true;
      quickFailures = 0;
      silentRestarts = 0;
      open();
      return live;
    },
    stop() {
      if (!live) return;
      clearTimeout(restartTimer);
      restartTimer = undefined;
      wanted = false;
      if (!running || !native) {
        conclude(); // between sessions: nothing more will arrive
        return;
      }
      try {
        native.stop(); // delivers the last result, then `onend`
      } catch {
        conclude();
        return;
      }
      guardEnd();
    },
    abort() {
      if (!live) return;
      const instance = native;
      detach();
      try {
        instance?.abort();
      } catch {
        /* already closed */
      }
      session = [];
      conclude();
    },
    reset() {
      committed = [];
      session = [];
      interim = '';
      // The open session keeps re-sending everything it has heard: ignore what came before this point.
      if (running) skipBefore = resultCount;
    },
  };
}
