/**
 * Text-to-speech on top of `window.speechSynthesis`: voices, one-off speech and multi-voice script playback.
 *
 * The Web Speech API is the only offline voice we have, and every engine misbehaves in its own way. The wrapper
 * hides these quirks so callers get one predictable contract (nothing here throws, everything settles):
 *   - voices load late (Chrome, Android) and `voiceschanged` may never fire: we listen AND poll, with a timeout
 *   - Chrome cuts long utterances off (remote voices, about 15 s) and then never fires `end`: we speak in
 *     sentence-sized chunks, keep remote Google voices alive with pause/resume, and run a watchdog per chunk
 *   - engines drop utterances silently (no `start`, no `end`, no `error`): a start watchdog retries once on the
 *     default voice, then reports `no-audio` so the UI can fall back to the transcript
 *   - `speak()` straight after `cancel()` is swallowed by Chrome and Firefox: we leave a short settle gap
 *   - utterances can be garbage collected mid-speech, which loses their events: we hold a reference
 *   - native pause/resume is unreliable (on Android it acts like cancel): ScriptSession pauses by cancelling
 *     and resumes from the word it had reached (or the start of the sentence when the voice gives no word events)
 *   - phones freeze timers and speech when the tab is hidden: watchdogs detect the freeze instead of skipping text,
 *     and playback picks itself up when the tab comes back
 *   - speech keeps running after navigation: we cancel on `pagehide`, and `stop()` / `destroy()` always cancel
 */
import { clamp, getSynth, isAndroid, isHidden, now } from './env';
import { CHARS_PER_SECOND, chunkSpans, chunkText, clampPitch, clampRate, clampVolume, estimateSeconds, maxCharsForRate, normaliseForSpeech } from './text';
import { isVoiceBroken, markVoiceBroken, NARRATOR, type SpeakerVoice } from './voices';

/** True when this browser can read text aloud. Voices may still be missing: see `loadVoices`. */
export function isTtsSupported(): boolean {
  return getSynth() !== null;
}

/* ------------------------------------------------------------------ errors */

export type TtsErrorCode = 'unsupported' | 'not-allowed' | 'no-audio' | 'interrupted' | 'failed';

export interface TtsError {
  code: TtsErrorCode;
  /** Friendly, ready to show. */
  message: string;
  /** The engine's own error code, when there was one. */
  detail?: string;
}

const ERROR_MESSAGES: Record<TtsErrorCode, string> = {
  unsupported: 'This browser cannot read text aloud. You can still follow the transcript.',
  'not-allowed': 'Tap play to start the audio.',
  'no-audio': 'No voice is available on this device right now. You can still follow the transcript.',
  interrupted: 'Playback was interrupted.',
  failed: 'The audio stopped unexpectedly. Press play to carry on.',
};

function ttsError(code: TtsErrorCode, detail?: string): TtsError {
  return detail ? { code, message: ERROR_MESSAGES[code], detail } : { code, message: ERROR_MESSAGES[code] };
}

function mapNativeError(native: string | undefined): TtsErrorCode {
  switch (native) {
    case 'interrupted':
    case 'canceled':
      return 'interrupted';
    case 'not-allowed':
      return 'not-allowed';
    case 'text-too-long':
    case 'invalid-argument':
      return 'failed';
    default:
      return 'no-audio'; // synthesis-failed, voice-unavailable, network, audio-busy ...
  }
}

/* ------------------------------------------------------------------ the engine: one utterance, made reliable */

/** Chrome and Firefox swallow a `speak()` that follows `cancel()` too closely. */
const CANCEL_SETTLE_MS = 60;
/** No `start` event this long after `speak()`: the engine dropped the utterance. */
const START_TIMEOUT_MS = 6000;
/** A timer firing this late means the page was frozen or throttled, not that speech was lost. */
const FREEZE_DRIFT_MS = 4000;
const KEEP_ALIVE_MS = 9000;
const VISIBLE_GRACE_MS = 500;

/** Strong references: Chrome may garbage collect a speaking utterance and lose its events. */
const liveUtterances = new Set<SpeechSynthesisUtterance>();
let lastCancelAt = 0;
let pageHideHooked = false;

function cancelEngine(force = false): void {
  const synth = getSynth();
  if (!synth) return;
  try {
    if (force || synth.speaking || synth.pending || synth.paused) {
      synth.cancel();
      lastCancelAt = now();
    }
  } catch {
    /* nothing to cancel */
  }
}

function hookPageHide(): void {
  if (pageHideHooked || typeof window === 'undefined') return;
  pageHideHooked = true;
  try {
    // Speech outlives the page in Chrome: silence it when the learner navigates away or reloads. Going through
    // stopSpeaking() also pauses a script session, so a page restored from the back-forward cache shows "paused"
    // instead of a player that thinks it is still talking.
    window.addEventListener('pagehide', () => stopSpeaking());
  } catch {
    /* not critical */
  }
}

/**
 * Chrome's remote "Google ..." voices stop after about 15 s unless nudged with pause/resume. Only they need it, and
 * only for a long piece: on Android pause() acts like cancel, and other voices can glitch when nudged.
 */
function needsKeepAlive(voice: SpeechSynthesisVoice | null, seconds: number): boolean {
  if (!voice || voice.localService !== false || seconds < 10) return false;
  return !isAndroid() && /^google /i.test(voice.name ?? '');
}

interface UtteranceJob {
  text: string;
  voice: SpeechSynthesisVoice | null;
  lang?: string;
  rate: number;
  pitch: number;
  volume: number;
}

interface UtteranceEvents {
  onStart?: () => void;
  /** `charIndex` is relative to `job.text`. */
  onBoundary?: (charIndex: number, charLength: number) => void;
  /** Finished, or presumed finished by the watchdog. */
  onDone: () => void;
  onFail: (error: TtsError) => void;
}

/**
 * Speak one short piece of text and report exactly once through `onDone` or `onFail`.
 * Returns a cancel function; after it is called no further callbacks fire.
 */
function playUtterance(job: UtteranceJob, events: UtteranceEvents): () => void {
  const synth = getSynth();
  if (!synth) {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) events.onFail(ttsError('unsupported'));
    });
    return () => {
      cancelled = true;
    };
  }
  hookPageHide();
  const engine: SpeechSynthesis = synth;

  let finished = false;
  let utterance: SpeechSynthesisUtterance | null = null;
  // A voice that already failed this visit would cost every later sentence the full start timeout: skip it.
  let voice = job.voice && !isVoiceBroken(job.voice) ? job.voice : null;
  /** Without a voice, ask for the same accent so the default voice is the nearest match. */
  const fallbackLang = (job.lang ?? job.voice?.lang ?? '').replace(/_/g, '-') || 'en-GB';
  let retried = false;
  let started = false;
  let announced = false;
  let lastSignal = 0;
  let revivals = 0;
  let speakTimer: ReturnType<typeof setTimeout> | undefined;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let keepAlive: ReturnType<typeof setInterval> | undefined;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;
  /** Restarts the watchdog that is currently armed, with a fresh window. */
  let rearm: (() => void) | undefined;
  const expected = estimateSeconds(job.text, job.rate);

  const clearTimers = () => {
    clearTimeout(speakTimer);
    clearTimeout(watchdog);
    clearTimeout(graceTimer);
    clearInterval(keepAlive);
    speakTimer = watchdog = graceTimer = keepAlive = undefined;
    rearm = undefined;
  };

  const settle = () => {
    finished = true;
    clearTimers();
    if (utterance) liveUtterances.delete(utterance);
    utterance = null;
    try {
      document.removeEventListener('visibilitychange', onVisibility);
    } catch {
      /* no document */
    }
  };

  /** Run `onExpire` after `ms`, unless the page was frozen or hidden meanwhile (then wait again). */
  const arm = (ms: number, onExpire: () => void) => {
    clearTimeout(watchdog);
    rearm = () => arm(ms, onExpire);
    const armedAt = now();
    watchdog = setTimeout(() => {
      if (finished) return;
      const late = now() - armedAt - ms;
      if (late > FREEZE_DRIFT_MS || isHidden()) arm(ms, onExpire);
      else onExpire();
    }, ms);
  };

  const fail = (code: TtsErrorCode, detail?: string) => {
    if (finished) return;
    // Another voice may work where this one did not (a network voice while offline, a half-installed voice).
    if (code === 'no-audio' && voice && !retried) {
      retried = true;
      markVoiceBroken(voice);
      voice = null;
      cancelEngine(true);
      begin();
      return;
    }
    settle();
    if (code !== 'interrupted') cancelEngine();
    events.onFail(ttsError(code, detail));
  };

  const armEndWatchdog = () => {
    const ms = expected * 1000 * 1.7 + 3500;
    const check = () => {
      if (now() - lastSignal < 2500) {
        arm(3000, check); // word events still arriving: the voice is slow, not stuck
        return;
      }
      // `end` never came (Chrome's remote-voice bug, some Android engines). Clear the stuck queue and move on.
      settle();
      cancelEngine(true);
      events.onDone();
    };
    arm(ms, check);
  };

  const markStarted = () => {
    if (started) return;
    started = true;
    lastSignal = now();
    armEndWatchdog();
    if (needsKeepAlive(voice, expected) && !keepAlive) {
      keepAlive = setInterval(() => {
        if (finished || isHidden()) return;
        try {
          if (engine.speaking && !engine.paused) {
            engine.pause();
            engine.resume();
          }
        } catch {
          /* keep-alive is best effort */
        }
      }, KEEP_ALIVE_MS);
    }
    if (!announced) {
      announced = true;
      events.onStart?.();
    }
  };

  function begin(): void {
    if (finished) return;
    clearTimers();
    if (utterance) liveUtterances.delete(utterance);
    started = false;
    let u: SpeechSynthesisUtterance;
    try {
      u = new window.SpeechSynthesisUtterance(job.text);
      if (voice) {
        u.voice = voice;
        u.lang = (voice.lang ?? '').replace(/_/g, '-') || fallbackLang; // Android honours lang more reliably than voice
      } else u.lang = fallbackLang;
      u.rate = clampRate(job.rate);
      u.pitch = clampPitch(job.pitch);
      u.volume = clampVolume(job.volume);
    } catch {
      fail('failed');
      return;
    }
    utterance = u;
    liveUtterances.add(u);
    const current = () => !finished && utterance === u;
    u.onstart = () => {
      if (current()) markStarted();
    };
    u.onboundary = (event) => {
      if (!current()) return;
      markStarted();
      lastSignal = now();
      const index = typeof event.charIndex === 'number' ? event.charIndex : 0;
      events.onBoundary?.(index, typeof event.charLength === 'number' ? event.charLength : 0);
    };
    u.onend = () => {
      if (!current()) return;
      settle();
      events.onDone();
    };
    u.onerror = (event) => {
      if (!current()) return;
      fail(mapNativeError(event.error), event.error);
    };

    const go = () => {
      speakTimer = undefined;
      if (!current()) return;
      try {
        if (engine.paused) engine.resume(); // a stale pause blocks every later utterance
        engine.speak(u);
      } catch {
        fail('failed');
        return;
      }
      arm(START_TIMEOUT_MS, () => {
        if (started) return;
        fail('no-audio', 'no-start');
      });
    };
    const wait = lastCancelAt + CANCEL_SETTLE_MS - now();
    if (wait > 0) speakTimer = setTimeout(go, wait);
    else go();
  }

  /** Back from a hidden tab: phones suspend speech there. Resume it, or say the piece again if it was lost. */
  function onVisibility(): void {
    if (finished || isHidden()) return;
    try {
      if (engine.paused) engine.resume();
    } catch {
      /* ignore */
    }
    rearm?.(); // give the check below the first say: a stale watchdog must not skip text the learner never heard
    clearTimeout(graceTimer);
    graceTimer = setTimeout(() => {
      if (finished) return;
      let silent = false;
      try {
        silent = !engine.speaking && !engine.pending;
      } catch {
        silent = false;
      }
      if (!silent) return;
      if (revivals >= 2) {
        settle();
        events.onDone();
        return;
      }
      revivals += 1;
      begin();
    }, VISIBLE_GRACE_MS);
  }

  try {
    document.addEventListener('visibilitychange', onVisibility);
  } catch {
    /* no document: nothing to recover from */
  }
  begin();

  return () => {
    if (finished) return;
    settle();
    cancelEngine();
  };
}

/* ------------------------------------------------------------------ ownership: one speaker at a time */

interface Owner {
  /** Called when something else starts speaking. */
  preempt: () => void;
}

let activeOwner: Owner | null = null;

function takeOver(owner: Owner): void {
  const previous = activeOwner;
  activeOwner = owner;
  if (previous && previous !== owner) {
    try {
      previous.preempt();
    } catch {
      /* the newcomer still gets the floor */
    }
  }
  cancelEngine(); // also clears speech left over from before a reload
}

function release(owner: Owner): void {
  if (activeOwner === owner) activeOwner = null;
}

/**
 * For the recorded-audio players (`./recorded`): take the floor like a script session does, so any speech or other
 * recording stops (and is told to pause), and give it back when done. One sound at a time across the whole app.
 */
export function claimSpeech(owner: { preempt: () => void }): void {
  takeOver(owner);
}

export function releaseSpeech(owner: { preempt: () => void }): void {
  release(owner);
}

/** Stop whatever this module is saying (a one-off `speak` is cancelled, a `ScriptSession` is paused). */
export function stopSpeaking(): void {
  const owner = activeOwner;
  activeOwner = null;
  if (owner) {
    try {
      owner.preempt();
    } catch {
      /* still cancel the engine below */
    }
  }
  cancelEngine(true);
}

/** True while this module is speaking (a one-off `speak`, or a script session that is playing). */
export function isSpeaking(): boolean {
  return activeOwner !== null;
}

let primed = false;

/**
 * Call inside a tap or click handler when speech will start LATER (after a countdown, a timer, an await).
 * iOS only lets a page speak once it has spoken during a user gesture; this says nothing, silently, to unlock it.
 * Not needed when `speak()` or `session.play()` runs directly in the handler.
 */
export function primeTts(): void {
  const synth = getSynth();
  if (!synth || primed) return;
  try {
    if (!synth.speaking && !synth.pending) {
      const u = new window.SpeechSynthesisUtterance(' ');
      u.volume = 0;
      synth.speak(u);
    }
    primed = true;
  } catch {
    /* best effort */
  }
}

/* ------------------------------------------------------------------ speak(): one-off text */

export type SpeakOutcome = 'ended' | 'cancelled' | 'error' | 'unsupported';

export interface SpeakBoundary {
  /** Approximate position in the prepared text. */
  charIndex: number;
  charLength: number;
  chunkIndex: number;
  chunkCount: number;
  /** 0..1 through the whole text. */
  progress: number;
}

export interface SpeakOptions {
  voice?: SpeechSynthesisVoice | null;
  /** Used when no voice is given. Default "en-GB". */
  lang?: string;
  /** 0.5..2, default 1. */
  rate?: number;
  /** 0..2, default 1. */
  pitch?: number;
  /** 0..1, default 1. */
  volume?: number;
  /** Skip `normaliseForSpeech` (the text is already prepared). */
  raw?: boolean;
  /** Word boundaries. Only local voices send these. */
  onBoundary?: (boundary: SpeakBoundary) => void;
  onStart?: () => void;
  /** Always called exactly once, however speech finishes, so UI state can reset in one place. */
  onEnd?: (outcome: SpeakOutcome) => void;
  onError?: (error: TtsError) => void;
}

export interface SpeakHandle {
  cancel: () => void;
  /** Resolves (never rejects) when speech has finished, been cancelled or failed. */
  done: Promise<SpeakOutcome>;
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const safely = (fn: () => void) => {
  try {
    fn();
  } catch {
    /* a throwing listener must never break playback */
  }
};

/**
 * Read a piece of text aloud. Starting a new `speak` (or a script session) stops the previous one.
 * Never throws: on unsupported browsers `done` resolves with `'unsupported'` and `onError` gets a typed error.
 */
export function speak(text: string, options: SpeakOptions = {}): SpeakHandle {
  const { promise, resolve } = deferred<SpeakOutcome>();
  let settled = false;
  let cancelCurrent: (() => void) | null = null;

  const owner: Owner = { preempt: () => finish('cancelled') };
  function finish(outcome: SpeakOutcome): void {
    if (settled) return;
    settled = true;
    const cancel = cancelCurrent;
    cancelCurrent = null;
    cancel?.();
    release(owner);
    safely(() => options.onEnd?.(outcome));
    resolve(outcome);
  }
  const handle: SpeakHandle = { cancel: () => finish('cancelled'), done: promise };

  if (!getSynth()) {
    // Asynchronously, so callers can store the handle before any callback runs.
    void Promise.resolve().then(() => {
      if (settled) return;
      safely(() => options.onError?.(ttsError('unsupported')));
      finish('unsupported');
    });
    return handle;
  }

  const rate = clampRate(options.rate ?? 1);
  const prepared = options.raw ? String(text ?? '').trim() : normaliseForSpeech(String(text ?? ''));
  const chunks = chunkText(prepared, maxCharsForRate(rate));
  if (chunks.length === 0) {
    void Promise.resolve().then(() => finish('ended'));
    return handle;
  }

  const total = chunks.reduce((sum, chunk) => sum + chunk.length + 1, 0);
  let index = 0;
  let before = 0;
  let announced = false;
  takeOver(owner);

  const next = () => {
    if (settled) return;
    const chunk = chunks[index];
    if (chunk === undefined) {
      finish('ended');
      return;
    }
    const chunkIndex = index;
    cancelCurrent = playUtterance(
      { text: chunk, voice: options.voice ?? null, lang: options.lang, rate, pitch: options.pitch ?? 1, volume: options.volume ?? 1 },
      {
        onStart: () => {
          primed = true;
          // Once, on the first piece the engine actually starts (Safari can skip `start` for a very short one).
          if (announced) return;
          announced = true;
          safely(() => options.onStart?.());
        },
        onBoundary: (charIndex, charLength) => {
          const at = before + clamp(charIndex, 0, chunk.length);
          safely(() =>
            options.onBoundary?.({ charIndex: at, charLength, chunkIndex, chunkCount: chunks.length, progress: clamp(at / total, 0, 1) }),
          );
        },
        onDone: () => {
          cancelCurrent = null;
          before += chunk.length + 1;
          index += 1;
          next();
        },
        onFail: (error) => {
          cancelCurrent = null;
          if (error.code === 'interrupted') {
            finish('cancelled');
            return;
          }
          safely(() => options.onError?.(error));
          finish('error');
        },
      },
    );
  };
  next();
  return handle;
}

/* ------------------------------------------------------------------ ScriptSession: multi-voice script playback */

export interface ScriptTurn {
  /** Speaker id (matches a key of `voices`). */
  speaker: string;
  text: string;
}

export type ScriptState = 'idle' | 'playing' | 'paused' | 'ended';

/** Silences between turns, in milliseconds. */
export interface ScriptGaps {
  /** Consecutive turns by one speaker (a monologue split into paragraphs). */
  sameSpeaker: number;
  /** A different speaker replies. */
  speakerChange: number;
  /** After the narrator's introduction. */
  afterNarrator: number;
}

export const DEFAULT_GAPS: Readonly<ScriptGaps> = { sameSpeaker: 220, speakerChange: 480, afterNarrator: 900 };

export interface ScriptSessionEvents {
  /** A turn begins (or is selected by `seekTo`). The narrator's introduction is index -1. */
  turn: (index: number, turn: ScriptTurn) => void;
  /** 0..1 by characters, smooth enough for a progress bar. */
  progress: (progress: number) => void;
  state: (state: ScriptState) => void;
  /** The last turn finished on its own (not fired by `stop()`). */
  end: () => void;
  /** Playback could not continue; the session is paused. */
  error: (error: TtsError) => void;
}

export interface ScriptSessionOptions {
  turns: readonly ScriptTurn[];
  /** Per-speaker voices, usually from `assignVoices`. Speakers without an entry use the default voice. */
  voices?: Readonly<Record<string, SpeakerVoice>>;
  /** Introduction read by the narrator before turn 0 (a listening set's `scenario`). */
  narrator?: string | null;
  /** Base speaking rate, 0.5..2 (the learner's `ttsRate` setting). Default 1. */
  rate?: number;
  /** 0..1, default 1. */
  volume?: number;
  gaps?: Partial<ScriptGaps>;
  onTurn?: ScriptSessionEvents['turn'];
  onProgress?: ScriptSessionEvents['progress'];
  onState?: ScriptSessionEvents['state'];
  onEnd?: ScriptSessionEvents['end'];
  onError?: ScriptSessionEvents['error'];
}

type Listeners = { [K in keyof ScriptSessionEvents]: Set<ScriptSessionEvents[K]> };

const PROGRESS_TICK_MS = 250;

/**
 * Plays an ordered script with a voice per speaker: play, pause, resume, stop, seek and change speed.
 *
 *   const session = new ScriptSession({ turns: set.script, voices, narrator: set.scenario, rate: settings.ttsRate });
 *   session.on('turn', (index) => highlight(index));
 *   session.play();            // inside a click handler
 *   ...
 *   session.destroy();         // on unmount: always
 */
export class ScriptSession {
  private readonly entries: ScriptTurn[];
  private readonly texts: string[];
  private readonly prefix: number[];
  private readonly total: number;
  private readonly offset: number;
  private readonly voices: Readonly<Record<string, SpeakerVoice>>;
  private readonly gaps: ScriptGaps;
  private readonly volume: number;
  private readonly listeners: Listeners = { turn: new Set(), progress: new Set(), state: new Set(), end: new Set(), error: new Set() };
  private readonly owner: Owner = { preempt: () => this.pause() };

  private _state: ScriptState = 'idle';
  private _rate: number;
  private cursor = 0;
  private pos = 0;
  private announcedCursor: number | null = null;
  private lastProgress = -1;
  private destroyed = false;

  private cancelUtterance: (() => void) | null = null;
  private gapTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;
  private chunkStart = 0;
  private chunkEnd = 0;
  private chunkLength = 0;
  private chunkRate = 1;
  private inChunk = 0;
  private hasBoundary = false;
  private chunkStartedAt = 0;

  constructor(options: ScriptSessionOptions) {
    const narrator = typeof options.narrator === 'string' ? options.narrator.trim() : '';
    const turns = (options.turns ?? []).map((turn) => ({ speaker: turn.speaker, text: turn.text }));
    this.entries = narrator ? [{ speaker: NARRATOR, text: narrator }, ...turns] : turns;
    this.offset = narrator ? 1 : 0;
    this.texts = this.entries.map((entry) => normaliseForSpeech(entry.text));
    this.prefix = [];
    let sum = 0;
    for (const text of this.texts) {
      this.prefix.push(sum);
      sum += text.length;
    }
    this.total = sum;
    this.voices = options.voices ?? {};
    this.gaps = { ...DEFAULT_GAPS, ...options.gaps };
    this.volume = clampVolume(options.volume ?? 1);
    this._rate = clampRate(options.rate ?? 1);
    if (options.onTurn) this.listeners.turn.add(options.onTurn);
    if (options.onProgress) this.listeners.progress.add(options.onProgress);
    if (options.onState) this.listeners.state.add(options.onState);
    if (options.onEnd) this.listeners.end.add(options.onEnd);
    if (options.onError) this.listeners.error.add(options.onError);
  }

  /* ---------- read-only state ---------- */

  get state(): ScriptState {
    return this._state;
  }

  /** Index into `turns` of the turn at the playhead; -1 while the narrator's introduction plays. */
  get currentTurn(): number {
    return this.cursor - this.offset;
  }

  get turnCount(): number {
    return this.entries.length - this.offset;
  }

  get hasNarrator(): boolean {
    return this.offset === 1;
  }

  get rate(): number {
    return this._rate;
  }

  /** 0..1 by characters spoken. */
  get progress(): number {
    if (this._state === 'ended') return 1;
    if (this.total === 0) return 0;
    let chars = (this.prefix[this.cursor] ?? this.total) + this.pos;
    if (this.cancelUtterance) chars = (this.prefix[this.cursor] ?? this.total) + this.chunkStart + this.spokenInChunk();
    return clamp(chars / this.total, 0, 1);
  }

  /** Estimated length of the whole script at the current rate, in seconds (gaps included). */
  get estimatedSeconds(): number {
    let seconds = 0;
    this.entries.forEach((entry, i) => {
      seconds += estimateSeconds(this.texts[i] ?? '', this.rateFor(entry.speaker));
      const next = this.entries[i + 1];
      if (next) seconds += this.gapAfter(entry.speaker, next.speaker) / 1000;
    });
    return Math.round(seconds);
  }

  /* ---------- events ---------- */

  /** Subscribe to an event. Returns an unsubscribe function. */
  on<K extends keyof ScriptSessionEvents>(event: K, listener: ScriptSessionEvents[K]): () => void {
    const set = this.listeners[event] as Set<ScriptSessionEvents[K]>;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  private emit<K extends keyof ScriptSessionEvents>(event: K, ...args: Parameters<ScriptSessionEvents[K]>): void {
    for (const listener of [...this.listeners[event]]) {
      safely(() => (listener as (...a: Parameters<ScriptSessionEvents[K]>) => void)(...args));
    }
  }

  /* ---------- controls ---------- */

  /** Start from the playhead (the beginning after `stop()` or when ended), or resume when paused. */
  play(): void {
    if (this.destroyed || this._state === 'playing') return;
    if (!getSynth()) {
      this.emit('error', ttsError('unsupported'));
      return;
    }
    if (this._state === 'ended') {
      this.cursor = 0;
      this.pos = 0;
      this.announcedCursor = null;
    }
    takeOver(this.owner);
    this.setState('playing');
    this.startAtCursor();
  }

  /** Pause. `resume()` carries on from the word reached (or the start of the sentence on voices without word events). */
  pause(): void {
    if (this.destroyed || this._state !== 'playing') return;
    if (this.cancelUtterance) this.pos = this.chunkStart + (this.hasBoundary ? this.wordStart(this.inChunk) : 0);
    this.halt();
    release(this.owner);
    this.setState('paused');
    this.emitProgress();
  }

  resume(): void {
    if (this.destroyed || this._state !== 'paused') return;
    this.play();
  }

  /** Stop and rewind to the beginning. Speech is cancelled immediately. */
  stop(): void {
    if (this.destroyed) return;
    this.halt();
    release(this.owner);
    this.cursor = 0;
    this.pos = 0;
    this.announcedCursor = null;
    this.setState('idle');
    this.emitProgress();
  }

  /** Jump to the start of a turn (-1 is the narrator's introduction). Keeps playing if it was playing. */
  seekTo(turnIndex: number): void {
    if (this.destroyed || this.entries.length === 0) return;
    const target = clamp(Math.round(Number.isFinite(turnIndex) ? turnIndex : 0) + this.offset, 0, this.entries.length - 1);
    const playing = this._state === 'playing';
    this.halt();
    this.cursor = target;
    this.pos = 0;
    this.announcedCursor = null;
    if (this._state === 'ended') this.setState('paused');
    if (playing) this.startAtCursor();
    else {
      this.announce();
      this.emitProgress();
    }
  }

  /** Change speed (0.5..2). Takes effect at once on voices with word events, otherwise from the next sentence. */
  setRate(rate: number): void {
    if (this.destroyed) return;
    const next = clampRate(rate);
    if (next === this._rate) return;
    this._rate = next;
    if (this._state === 'playing' && this.cancelUtterance && this.hasBoundary) {
      this.pos = this.chunkStart + this.wordStart(this.inChunk);
      this.halt();
      this.startChunk();
    }
  }

  /** Cancel speech and drop every listener. Call on unmount; the session cannot be used afterwards. */
  destroy(): void {
    if (this.destroyed) return;
    this.halt();
    release(this.owner);
    clearInterval(this.ticker);
    this.ticker = undefined;
    this.destroyed = true;
    this._state = 'idle';
    for (const set of Object.values(this.listeners)) set.clear();
  }

  /* ---------- internals ---------- */

  private setState(state: ScriptState): void {
    if (this._state === state) return;
    this._state = state;
    clearInterval(this.ticker);
    this.ticker = undefined;
    if (state === 'playing') this.ticker = setInterval(() => this.emitProgress(), PROGRESS_TICK_MS);
    this.emit('state', state);
  }

  private emitProgress(): void {
    const value = this.progress;
    if (Math.abs(value - this.lastProgress) < 0.0005) return;
    this.lastProgress = value;
    this.emit('progress', value);
  }

  private announce(): void {
    if (this.announcedCursor === this.cursor) return;
    const entry = this.entries[this.cursor];
    if (!entry) return;
    this.announcedCursor = this.cursor;
    this.emit('turn', this.cursor - this.offset, entry);
  }

  /** Silence the current utterance and any pending gap. State is left to the caller. */
  private halt(): void {
    const cancel = this.cancelUtterance;
    this.cancelUtterance = null;
    cancel?.();
    clearTimeout(this.gapTimer);
    this.gapTimer = undefined;
  }

  private rateFor(speaker: string): number {
    return clampRate(this._rate * (this.voices[speaker]?.rate ?? 1));
  }

  private gapAfter(previous: string, next: string): number {
    if (previous === NARRATOR) return this.gaps.afterNarrator;
    return previous === next ? this.gaps.sameSpeaker : this.gaps.speakerChange;
  }

  /** Characters of the current chunk already spoken: from word events, or estimated from the clock. */
  private spokenInChunk(): number {
    if (this.hasBoundary) return this.inChunk;
    if (this.chunkStartedAt === 0) return 0;
    const guess = ((now() - this.chunkStartedAt) / 1000) * CHARS_PER_SECOND * this.chunkRate;
    return Math.min(this.chunkLength * 0.95, guess);
  }

  /** Step back to the start of the word that contains `index` (relative to the chunk). */
  private wordStart(index: number): number {
    const text = this.texts[this.cursor] ?? '';
    let i = clamp(Math.floor(index), 0, this.chunkLength);
    while (i > 0 && !/\s/.test(text.charAt(this.chunkStart + i - 1))) i -= 1;
    return i;
  }

  private startAtCursor(): void {
    this.announce();
    this.startChunk();
  }

  private startChunk(): void {
    if (this.destroyed || this._state !== 'playing') return;
    const entry = this.entries[this.cursor];
    const text = this.texts[this.cursor];
    if (!entry || text === undefined) {
      this.finish();
      return;
    }
    const rate = this.rateFor(entry.speaker);
    const rest = text.slice(this.pos);
    const span = chunkSpans(rest, maxCharsForRate(rate))[0];
    if (!span) {
      this.pos = text.length;
      this.entryDone();
      return;
    }
    const piece = rest.slice(span.start, span.end);
    const chunk = piece.trim();
    this.chunkStart = this.pos + span.start + (piece.length - piece.trimStart().length);
    this.chunkEnd = this.pos + span.end;
    this.chunkLength = chunk.length;
    this.chunkRate = rate;
    this.inChunk = 0;
    this.hasBoundary = false;
    this.chunkStartedAt = 0;
    const voice = this.voices[entry.speaker];
    let settled = false; // the engine can fail synchronously (a constructor that throws): keep no stale cancel then
    const cancel = playUtterance(
      { text: chunk, voice: voice?.voice ?? null, rate, pitch: voice?.pitch ?? 1, volume: this.volume },
      {
        onStart: () => {
          primed = true;
          this.chunkStartedAt = now();
        },
        onBoundary: (charIndex) => {
          // Trust only sane, forward-moving positions: some engines report nonsense.
          if (charIndex < this.inChunk || charIndex > this.chunkLength) return;
          this.inChunk = charIndex;
          this.hasBoundary = true;
          this.emitProgress();
        },
        onDone: () => {
          settled = true;
          this.cancelUtterance = null;
          this.pos = this.chunkEnd;
          this.emitProgress();
          this.startChunk();
        },
        onFail: (error) => {
          settled = true;
          this.cancelUtterance = null;
          this.halt();
          release(this.owner);
          this.setState('paused');
          // Something else took the speaker (another tab's script, a one-off word): wait quietly for the learner.
          if (error.code !== 'interrupted') this.emit('error', error);
        },
      },
    );
    if (!settled) this.cancelUtterance = cancel;
  }

  private entryDone(): void {
    const finished = this.entries[this.cursor];
    const next = this.entries[this.cursor + 1];
    if (!finished || !next) {
      this.finish();
      return;
    }
    this.cursor += 1;
    this.pos = 0;
    const gap = this.gapAfter(finished.speaker, next.speaker);
    // Timers are throttled in hidden tabs (to a minute apart after a while), so skip the pause there.
    if (gap <= 0 || isHidden()) {
      this.startAtCursor();
      return;
    }
    this.gapTimer = setTimeout(() => {
      this.gapTimer = undefined;
      this.startAtCursor();
    }, gap);
  }

  private finish(): void {
    this.halt();
    release(this.owner);
    this.setState('ended');
    this.emitProgress();
    this.emit('end');
  }
}

/** Factory form of `new ScriptSession(options)`. */
export function createScriptSession(options: ScriptSessionOptions): ScriptSession {
  return new ScriptSession(options);
}

export type ScriptEstimateOptions = Pick<ScriptSessionOptions, 'narrator' | 'rate' | 'voices' | 'gaps'>;

/**
 * How long a script takes to play, in whole seconds (narrator, per-speaker pace and gaps included), without
 * touching the speech engine. For list screens: "About 4 min".
 */
export function estimateScriptSeconds(turns: readonly ScriptTurn[], options: ScriptEstimateOptions = {}): number {
  return new ScriptSession({ ...options, turns }).estimatedSeconds; // the constructor has no side effects
}

/* ------------------------------------------------------------------ re-exports */

// The voice and text helpers live in their own files to keep this one readable, but belong to the TTS API.
export {
  assignVoices,
  describeVoice,
  getVoicesNow,
  loadVoices,
  NARRATOR,
  onVoicesChanged,
  pickVoice,
  voiceAccent,
  voiceGender,
  voiceIdentity,
} from './voices';
export type {
  Accent,
  LoadVoicesOptions,
  SpeakerLike,
  SpeakerVoice,
  VoiceCriteria,
  VoiceGender,
  VoiceInfo,
  VoiceQuality,
} from './voices';
export { chunkText, estimateSeconds, MAX_CHUNK_CHARS, normaliseForSpeech } from './text';
