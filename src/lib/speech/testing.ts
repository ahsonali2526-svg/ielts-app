/**
 * Test doubles for the Web Speech and MediaRecorder APIs (jsdom has none). Used only by the unit tests in this
 * folder; nothing here is exported from the barrel or bundled into the app.
 */
import type { PhoneEvent, PhoneSpeechPlugin } from './native-recognition';

/* ------------------------------------------------------------------ voices */

export function fakeVoice(
  name: string,
  lang: string,
  options: { remote?: boolean; uri?: string; isDefault?: boolean } = {},
): SpeechSynthesisVoice {
  return { name, lang, voiceURI: options.uri ?? name, localService: !options.remote, default: options.isDefault ?? false };
}

const remote = { remote: true };

/** Chrome on Windows 11 with the stock American voices. */
export const CHROME_WINDOWS: SpeechSynthesisVoice[] = [
  fakeVoice('Microsoft David - English (United States)', 'en-US', { isDefault: true }),
  fakeVoice('Microsoft Mark - English (United States)', 'en-US'),
  fakeVoice('Microsoft Zira - English (United States)', 'en-US'),
  fakeVoice('Google Deutsch', 'de-DE', remote),
  fakeVoice('Google US English', 'en-US', remote),
  fakeVoice('Google UK English Female', 'en-GB', remote),
  fakeVoice('Google UK English Male', 'en-GB', remote),
  fakeVoice('Google español', 'es-ES', remote),
  fakeVoice('Google français', 'fr-FR', remote),
  fakeVoice('Google हिन्दी', 'hi-IN', remote),
];

/** Edge on Windows: local voices plus the online natural family. */
export const EDGE_WINDOWS: SpeechSynthesisVoice[] = [
  fakeVoice('Microsoft David - English (United States)', 'en-US', { isDefault: true }),
  fakeVoice('Microsoft Zira - English (United States)', 'en-US'),
  fakeVoice('Microsoft Natasha Online (Natural) - English (Australia)', 'en-AU', remote),
  fakeVoice('Microsoft William Online (Natural) - English (Australia)', 'en-AU', remote),
  fakeVoice('Microsoft Clara Online (Natural) - English (Canada)', 'en-CA', remote),
  fakeVoice('Microsoft Liam Online (Natural) - English (Canada)', 'en-CA', remote),
  fakeVoice('Microsoft Neerja Online (Natural) - English (India)', 'en-IN', remote),
  fakeVoice('Microsoft Prabhat Online (Natural) - English (India)', 'en-IN', remote),
  fakeVoice('Microsoft Connor Online (Natural) - English (Ireland)', 'en-IE', remote),
  fakeVoice('Microsoft Emily Online (Natural) - English (Ireland)', 'en-IE', remote),
  fakeVoice('Microsoft Mitchell Online (Natural) - English (New Zealand)', 'en-NZ', remote),
  fakeVoice('Microsoft Molly Online (Natural) - English (New Zealand)', 'en-NZ', remote),
  fakeVoice('Microsoft Libby Online (Natural) - English (United Kingdom)', 'en-GB', remote),
  fakeVoice('Microsoft Ryan Online (Natural) - English (United Kingdom)', 'en-GB', remote),
  fakeVoice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', remote),
  fakeVoice('Microsoft Thomas Online (Natural) - English (United Kingdom)', 'en-GB', remote),
  fakeVoice('Microsoft Aria Online (Natural) - English (United States)', 'en-US', remote),
  fakeVoice('Microsoft Guy Online (Natural) - English (United States)', 'en-US', remote),
  fakeVoice('Microsoft Jenny Online (Natural) - English (United States)', 'en-US', remote),
  fakeVoice('Microsoft Denise Online (Natural) - French (France)', 'fr-FR', remote),
];

const apple = (name: string, lang: string, kind = 'compact', display = name) =>
  fakeVoice(display, lang, { uri: `com.apple.voice.${kind}.${lang}.${name}` });
const novelty = (name: string) => fakeVoice(name, 'en-US', { uri: `com.apple.speech.synthesis.voice.${name.replace(/\s/g, '')}` });
const eloquence = (name: string, lang: string, region: string) =>
  fakeVoice(`${name} (English (${region}))`, lang, { uri: `com.apple.eloquence.${lang}.${name}` });

/** Safari on macOS / iOS: a few good voices among many joke and robotic ones. */
export const SAFARI_APPLE: SpeechSynthesisVoice[] = [
  novelty('Albert'),
  apple('Alice', 'it-IT'),
  novelty('Bad News'),
  novelty('Bahh'),
  novelty('Bells'),
  novelty('Boing'),
  novelty('Bubbles'),
  novelty('Cellos'),
  apple('Daniel', 'en-GB'),
  eloquence('Eddy', 'en-GB', 'UK'),
  eloquence('Eddy', 'en-US', 'US'),
  eloquence('Flo', 'en-GB', 'UK'),
  eloquence('Flo', 'en-US', 'US'),
  novelty('Fred'),
  novelty('Good News'),
  eloquence('Grandma', 'en-GB', 'UK'),
  eloquence('Grandpa', 'en-GB', 'UK'),
  novelty('Jester'),
  novelty('Junior'),
  apple('Karen', 'en-AU'),
  novelty('Kathy'),
  apple('Moira', 'en-IE'),
  novelty('Organ'),
  novelty('Ralph'),
  eloquence('Reed', 'en-GB', 'UK'),
  apple('Rishi', 'en-IN'),
  eloquence('Rocko', 'en-GB', 'UK'),
  apple('Samantha', 'en-US', 'compact'),
  eloquence('Sandy', 'en-GB', 'UK'),
  eloquence('Shelley', 'en-GB', 'UK'),
  novelty('Superstar'),
  apple('Tessa', 'en-ZA'),
  apple('Thomas', 'fr-FR'),
  novelty('Trinoids'),
  novelty('Whisper'),
  novelty('Zarvox'),
];

/** Chrome on Android: one unnamed voice per locale, underscore language tags. */
export const CHROME_ANDROID: SpeechSynthesisVoice[] = [
  fakeVoice('Deutsch Deutschland', 'de_DE'),
  fakeVoice('English Australia', 'en_AU'),
  fakeVoice('English India', 'en_IN'),
  fakeVoice('English Nigeria', 'en_NG'),
  fakeVoice('English United Kingdom', 'en_GB'),
  fakeVoice('English United States', 'en_US', { isDefault: true }),
  fakeVoice('español España', 'es_ES'),
];

/** Android browsers that expose the Google TTS voice codes. */
export const ANDROID_CODES: SpeechSynthesisVoice[] = [
  fakeVoice('en-au-x-aua-local', 'en-AU'),
  fakeVoice('en-au-x-aub-local', 'en-AU'),
  fakeVoice('en-gb-x-gba-local', 'en-GB'),
  fakeVoice('en-gb-x-gba-network', 'en-GB', remote),
  fakeVoice('en-gb-x-rjs-local', 'en-GB'),
  fakeVoice('en-gb-x-rjs-network', 'en-GB', remote),
  fakeVoice('en-us-x-sfg-local', 'en-US'),
  fakeVoice('en-us-x-iom-local', 'en-US'),
  fakeVoice('hi-in-x-hia-local', 'hi-IN'),
];

/** Firefox on Linux: eSpeak through speech-dispatcher. */
export const FIREFOX_LINUX: SpeechSynthesisVoice[] = [
  fakeVoice('English (America)', 'en-US', { uri: 'urn:moz-tts:speechd:English%20(America)?en-US' }),
  fakeVoice('English (Great Britain)', 'en-GB', { uri: 'urn:moz-tts:speechd:English%20(Great%20Britain)?en-GB' }),
  fakeVoice('German', 'de', { uri: 'urn:moz-tts:speechd:German?de' }),
];

/* ------------------------------------------------------------------ speechSynthesis */

/** 'no-start': speaks and ends but never fires `start` (Safari, for a very short utterance). */
export type FakeBehaviour = 'normal' | 'no-end' | 'no-start' | 'silent' | { error: string };

interface UtteranceEvent {
  error?: string;
  charIndex?: number;
  charLength?: number;
}
type Handler = ((event: UtteranceEvent) => void) | null;

export class FakeUtterance {
  voice: SpeechSynthesisVoice | null = null;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: Handler = null;
  onend: Handler = null;
  onerror: Handler = null;
  onboundary: Handler = null;
  constructor(public text: string) {}
}

/**
 * A speech engine driven by timers (use with `vi.useFakeTimers()`): `start` fires 10 ms after it reaches the front
 * of the queue and `end` after `msPerChar` per character. `behaviour` decides how each utterance misbehaves.
 */
export class FakeSynth {
  speaking = false;
  pending = false;
  paused = false;
  voices: SpeechSynthesisVoice[] = [];
  /** Every utterance handed to `speak()`, in order. */
  spoken: FakeUtterance[] = [];
  cancels = 0;
  pauses = 0;
  resumes = 0;
  msPerChar = 10;
  /** Send a word boundary event for every word, like a local voice does. */
  boundaries = false;
  /** What a cancelled utterance reports: Chrome sends an "interrupted" error, Safari a plain `end`. */
  cancelReports: 'interrupted' | 'end' = 'interrupted';
  behaviour: (utterance: FakeUtterance, index: number) => FakeBehaviour = () => 'normal';

  private queue: FakeUtterance[] = [];
  private current: FakeUtterance | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private voiceListeners = new Set<() => void>();

  /** Texts spoken so far. */
  get texts(): string[] {
    return this.spoken.map((u) => u.text);
  }

  getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }

  speak(utterance: FakeUtterance): void {
    this.spoken.push(utterance);
    this.queue.push(utterance);
    this.pump();
  }

  cancel(): void {
    this.cancels += 1;
    const interrupted = this.current;
    this.queue = [];
    this.current = null;
    this.speaking = false;
    this.pending = false;
    this.clearTimers();
    // Chrome reports the cancelled utterance as an "interrupted" error, Safari as an ordinary end; both asynchronously.
    if (interrupted && this.cancelReports === 'end') setTimeout(() => interrupted.onend?.({}), 0);
    else if (interrupted) setTimeout(() => interrupted.onerror?.({ error: 'interrupted' }), 0);
  }

  pause(): void {
    this.pauses += 1;
    this.paused = true;
  }

  resume(): void {
    this.resumes += 1;
    this.paused = false;
  }

  addEventListener(type: string, listener: () => void): void {
    if (type === 'voiceschanged') this.voiceListeners.add(listener);
  }

  removeEventListener(type: string, listener: () => void): void {
    if (type === 'voiceschanged') this.voiceListeners.delete(listener);
  }

  /** Install a new voice list and fire `voiceschanged`. */
  setVoices(voices: SpeechSynthesisVoice[], announce = true): void {
    this.voices = voices;
    if (announce) for (const listener of [...this.voiceListeners]) listener();
  }

  /** Simulate the operating system suspending speech (a phone tab going to the background). */
  loseCurrent(): void {
    this.queue = [];
    this.current = null;
    this.speaking = false;
    this.pending = false;
    this.clearTimers();
  }

  private clearTimers(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
  }

  private later(ms: number, fn: () => void): void {
    this.timers.push(setTimeout(fn, ms));
  }

  private pump(): void {
    if (this.current) {
      this.pending = this.queue.length > 0;
      return;
    }
    const utterance = this.queue.shift();
    this.pending = this.queue.length > 0;
    if (!utterance) return;
    this.current = utterance;
    this.speaking = true;
    const behaviour = this.behaviour(utterance, this.spoken.indexOf(utterance));
    if (behaviour === 'silent') return; // swallowed: no events at all, and the engine looks busy for ever
    const done = () => {
      this.current = null;
      this.speaking = this.queue.length > 0;
      this.pump();
    };
    if (typeof behaviour === 'object') {
      this.later(5, () => {
        done();
        utterance.onerror?.({ error: behaviour.error });
      });
      return;
    }
    const duration = Math.max(1, (utterance.text.length * this.msPerChar) / (utterance.rate || 1));
    this.later(10, () => {
      if (behaviour !== 'no-start') utterance.onstart?.({});
      if (this.boundaries) {
        for (const match of utterance.text.matchAll(/\S+/g)) {
          const at = match.index;
          this.later((at / Math.max(1, utterance.text.length)) * duration, () =>
            utterance.onboundary?.({ charIndex: at, charLength: match[0].length }),
          );
        }
      }
      if (behaviour === 'no-end') return; // Chrome's cut-off bug: audio stops, `end` never arrives
      this.later(duration, () => {
        done();
        utterance.onend?.({});
      });
    });
  }
}

type SpeechWindow = { speechSynthesis?: unknown; SpeechSynthesisUtterance?: unknown };

/** Put a fake engine on `window`. */
export function installSpeech(): FakeSynth {
  const synth = new FakeSynth();
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, writable: true, value: synth });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: FakeUtterance });
  return synth;
}

/** Remove the fake engine: the browser now looks like one without speech. */
export function uninstallSpeech(): void {
  const w = window as unknown as SpeechWindow;
  delete w.speechSynthesis;
  delete w.SpeechSynthesisUtterance;
}

/** Flip `document.hidden` and fire `visibilitychange`. */
export function setHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

/* ------------------------------------------------------------------ microphone: getUserMedia, MediaRecorder, AudioContext */

export class FakeTrack {
  stopped = false;
  onended: (() => void) | null = null;
  stop(): void {
    this.stopped = true;
  }
  /** Simulate the microphone being unplugged or revoked. */
  unplug(): void {
    this.stopped = true;
    this.onended?.();
  }
}

export class FakeStream {
  readonly tracks = [new FakeTrack()];
  constructor(public readonly constraints: unknown) {}
  getTracks(): FakeTrack[] {
    return this.tracks;
  }
}

/** A DOMException-like error, as getUserMedia rejects with. */
export const mediaError = (name: string) => Object.assign(new Error(name), { name });

export class FakeMediaRecorder {
  static supported = new Set(['audio/webm;codecs=opus', 'audio/webm']);
  static instances: FakeMediaRecorder[] = [];
  /** Simulate engines that never fire `onstop`. */
  static forgetOnStop = false;
  /** Make `start(timeslice)` throw (old engines without timeslice support). */
  static rejectTimeslice = false;
  static isTypeSupported(type: string): boolean {
    return FakeMediaRecorder.supported.has(type);
  }

  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  readonly mimeType: string;
  readonly options: { mimeType?: string; audioBitsPerSecond?: number } | undefined;
  timeslice: number | undefined;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(
    public readonly stream: FakeStream,
    options?: { mimeType?: string; audioBitsPerSecond?: number },
  ) {
    if (options?.mimeType && !FakeMediaRecorder.isTypeSupported(options.mimeType)) throw mediaError('NotSupportedError');
    this.options = options;
    this.mimeType = options?.mimeType ?? 'audio/webm';
    FakeMediaRecorder.instances.push(this);
  }

  start(timeslice?: number): void {
    if (this.state !== 'inactive') throw mediaError('InvalidStateError');
    if (timeslice !== undefined && FakeMediaRecorder.rejectTimeslice) throw mediaError('NotSupportedError');
    this.timeslice = timeslice;
    this.state = 'recording';
  }

  stop(): void {
    if (this.state === 'inactive') throw mediaError('InvalidStateError');
    this.state = 'inactive';
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(['take'], { type: this.mimeType }) });
      if (!FakeMediaRecorder.forgetOnStop) this.onstop?.();
    }, 5);
  }
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  /** Input level (RMS 0..1) the analyser reports; change it during a test to simulate speech and silence. */
  static level = 0;
  state: 'running' | 'suspended' | 'closed' = 'suspended';
  resumed = 0;
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  createMediaStreamSource() {
    return { connect: () => {}, disconnect: () => {} };
  }
  createAnalyser() {
    return {
      fftSize: 2048,
      smoothingTimeConstant: 0.8,
      getByteTimeDomainData(buffer: Uint8Array) {
        // A square wave whose RMS is exactly `level`.
        const swing = Math.round(FakeAudioContext.level * 128);
        for (let i = 0; i < buffer.length; i += 1) buffer[i] = 128 + (i % 2 === 0 ? swing : -swing);
      },
    };
  }
  resume(): Promise<void> {
    this.resumed += 1;
    this.state = 'running';
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }
}

export interface FakeMedia {
  /** Constraints passed to each getUserMedia call. */
  requests: unknown[];
  streams: FakeStream[];
  /** Errors to reject the next getUserMedia calls with, in order (then calls succeed). */
  failures: Error[];
  revoked: string[];
}

type MediaWindow = { MediaRecorder?: unknown; AudioContext?: unknown; webkitAudioContext?: unknown; isSecureContext?: boolean };

/** A working microphone, recorder and Web Audio, on `window` and `navigator`. Use with `vi.useFakeTimers()`. */
export function installMedia(options: { audioContext?: boolean } = {}): FakeMedia {
  FakeMediaRecorder.instances = [];
  FakeMediaRecorder.supported = new Set(['audio/webm;codecs=opus', 'audio/webm']);
  FakeMediaRecorder.forgetOnStop = false;
  FakeMediaRecorder.rejectTimeslice = false;
  FakeAudioContext.instances = [];
  FakeAudioContext.level = 0;
  const media: FakeMedia = { requests: [], streams: [], failures: [], revoked: [] };
  const getUserMedia = (constraints: unknown) => {
    media.requests.push(constraints);
    const failure = media.failures.shift();
    if (failure) return Promise.reject(failure);
    const stream = new FakeStream(constraints);
    media.streams.push(stream);
    return Promise.resolve(stream);
  };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  Object.defineProperty(window, 'MediaRecorder', { configurable: true, writable: true, value: FakeMediaRecorder });
  Object.defineProperty(window, 'isSecureContext', { configurable: true, writable: true, value: true });
  if (options.audioContext !== false) {
    Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: FakeAudioContext });
  }
  let n = 0;
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: () => `blob:take-${(n += 1)}` });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: (url: string) => media.revoked.push(url) });
  return media;
}

export function uninstallMedia(): void {
  const w = window as unknown as MediaWindow;
  delete w.MediaRecorder;
  delete w.AudioContext;
  delete w.webkitAudioContext;
  delete w.isSecureContext;
  delete (navigator as unknown as { mediaDevices?: unknown }).mediaDevices;
  delete (document as unknown as { featurePolicy?: unknown }).featurePolicy;
}

/* ------------------------------------------------------------------ speech recognition */

export class FakeRecognition {
  static instances: FakeRecognition[] = [];
  /** Make the next `start()` throw. */
  static failStart = false;
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  stopped = false;
  aborted = false;

  constructor() {
    FakeRecognition.instances.push(this);
  }

  /** The most recently created instance. */
  static get last(): FakeRecognition | undefined {
    return FakeRecognition.instances[FakeRecognition.instances.length - 1];
  }

  start(): void {
    if (FakeRecognition.failStart) {
      FakeRecognition.failStart = false;
      throw mediaError('InvalidStateError');
    }
    if (this.started) throw mediaError('InvalidStateError');
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  abort(): void {
    this.aborted = true;
  }

  /** Deliver the session's whole result list: [text, isFinal] pairs. */
  results(list: readonly (readonly [string, boolean])[]): void {
    const results = list.map(([transcript, isFinal]) => ({ isFinal, length: 1, 0: { transcript } }));
    this.onresult?.({ resultIndex: 0, results });
  }
  fail(error: string): void {
    this.onerror?.({ error });
  }
  end(): void {
    this.onend?.();
  }
}

type RecognitionWindow = { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };

/** Put a fake recogniser on `window` (under the prefixed name by default, as Safari has it). */
export function installRecognition(name: 'SpeechRecognition' | 'webkitSpeechRecognition' = 'webkitSpeechRecognition'): void {
  FakeRecognition.instances = [];
  FakeRecognition.failStart = false;
  Object.defineProperty(window, name, { configurable: true, writable: true, value: FakeRecognition });
}

export function uninstallRecognition(): void {
  const w = window as unknown as RecognitionWindow;
  delete w.SpeechRecognition;
  delete w.webkitSpeechRecognition;
}

/** Pretend to be another browser: `setUserAgent(null)` restores jsdom's own. */
export function setUserAgent(agent: string | null): void {
  if (agent === null) delete (navigator as unknown as { userAgent?: string }).userAgent;
  else Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => agent });
}

/* ------------------------------------------------------------------ the Android app's PhoneSpeech plugin */

type PhoneListener = (data: PhoneEvent) => void;

/** A stand-in for the Android PhoneSpeech plugin: records calls and lets a test fire its events. */
export class FakePhone implements PhoneSpeechPlugin {
  listeners = new Map<string, Set<PhoneListener>>();
  starts: { lang: string; partial: boolean }[] = [];
  stops = 0;
  aborts = 0;
  startError: { code: string } | null = null;
  mic = 'granted';

  available = async () => ({ available: true });
  requestPermissions = async () => ({ microphone: this.mic });

  async start(options: { lang: string; partial: boolean }) {
    this.starts.push(options);
    if (this.startError) throw this.startError;
  }
  async stop() {
    this.stops += 1;
  }
  async abort() {
    this.aborts += 1;
  }
  addListener(event: string, fn: PhoneListener) {
    const set = this.listeners.get(event) ?? new Set<PhoneListener>();
    set.add(fn);
    this.listeners.set(event, set);
    return Promise.resolve({ remove: async () => void set.delete(fn) });
  }
  emit(event: string, data: PhoneEvent = {}) {
    [...(this.listeners.get(event) ?? [])].forEach((fn) => fn(data));
  }
  count(event: string) {
    return this.listeners.get(event)?.size ?? 0;
  }
}

