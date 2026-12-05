/**
 * Android app support for text-to-speech.
 *
 * Android's WebView, which runs the installed app, has no `window.speechSynthesis`. Inside the app we therefore
 * install a small stand-in that speaks through the phone's own text-to-speech engine (the Capacitor
 * text-to-speech plugin). It copies the part of the Web Speech API that `tts.ts` and `voices.ts` use, so the
 * rest of the app needs no change: voices, speak, cancel, start/end/error events and word boundaries.
 *
 * Pause is cancel here, as it already is on Android Chrome: `tts.ts` resumes from the word it reached.
 * In a normal browser nothing is installed and the browser's own speech is used.
 */
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

type Handler = ((event: unknown) => void) | null;

/** How often, and how many times, to ask a starting speech engine for its voices. */
export const VOICE_RETRY_MS = 1000;
export const VOICE_RETRIES = 30;

interface NativeVoice {
  default: boolean;
  lang: string;
  localService: boolean;
  name: string;
  voiceURI: string;
}

class NativeUtterance {
  text: string;
  lang = '';
  voice: NativeVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: Handler = null;
  onend: Handler = null;
  onerror: Handler = null;
  onboundary: Handler = null;
  onpause: Handler = null;
  onresume: Handler = null;
  onmark: Handler = null;

  constructor(text?: string) {
    this.text = text ?? '';
  }

  addEventListener(): void {
    /* tts.ts uses the on* properties */
  }

  removeEventListener(): void {
    /* nothing to remove */
  }
}

class NativeSynthesis {
  speaking = false;
  pending = false;
  paused = false;
  onvoiceschanged: Handler = null;
  private voices: NativeVoice[] = [];
  private queue: NativeUtterance[] = [];
  private current: NativeUtterance | null = null;
  private listeners = new Set<(event: unknown) => void>();

  constructor() {
    void TextToSpeech.addListener('onRangeStart', (info) => {
      const u = this.current;
      if (!u) return;
      u.onboundary?.({ charIndex: info.start, charLength: Math.max(0, info.end - info.start), name: 'word' });
    }).catch(() => undefined);
    this.loadVoices(0);
  }

  /**
   * Asks the phone for its voices. Android starts its speech engine in the background, and until it is ready
   * the list comes back empty or the call fails, so this keeps asking (about every second for half a minute)
   * until voices arrive. `refreshVoices` asks again later, for example when the learner comes back to the app
   * after installing a voice.
   */
  private loadVoices(attempt: number): void {
    TextToSpeech.getSupportedVoices()
      .then(({ voices }) => {
        const list = (voices ?? []).map((v) => ({
          default: Boolean(v.default),
          lang: (v.lang ?? '').replace(/_/g, '-'),
          localService: v.localService !== false,
          // The plugin names every voice after its country ("English United Kingdom"), so all British voices
          // would look like one. Its voiceURI is Android's own voice code ("en-gb-x-rjs-local"), which is also
          // what Chrome on Android calls them: `voices.ts` reads accent, gender and identity from it.
          name: v.voiceURI || v.name || 'Voice',
          voiceURI: v.voiceURI ?? v.name ?? '',
        }));
        if (list.length === 0) {
          this.retryVoices(attempt);
          return;
        }
        this.voices = list;
        const event = { type: 'voiceschanged' };
        this.listeners.forEach((fn) => fn(event));
        this.onvoiceschanged?.(event);
      })
      .catch(() => this.retryVoices(attempt));
  }

  private retryVoices(attempt: number): void {
    if (attempt >= VOICE_RETRIES) return;
    setTimeout(() => this.loadVoices(attempt + 1), VOICE_RETRY_MS);
  }

  /** Lists the phone's voices again (after an install, or when the app returns to the front). */
  refreshVoices(): void {
    this.loadVoices(VOICE_RETRIES - 5);
  }

  getVoices(): NativeVoice[] {
    return this.voices.slice();
  }

  speak(utterance: NativeUtterance): void {
    this.queue.push(utterance);
    this.pending = this.queue.length > 0 && this.speaking;
    if (!this.speaking) this.next();
  }

  cancel(): void {
    this.queue = [];
    this.current = null;
    this.speaking = false;
    this.pending = false;
    this.paused = false;
    void TextToSpeech.stop().catch(() => undefined);
  }

  pause(): void {
    this.cancel();
  }

  resume(): void {
    this.paused = false;
  }

  addEventListener(type: string, fn: (event: unknown) => void): void {
    if (type === 'voiceschanged') this.listeners.add(fn);
  }

  removeEventListener(type: string, fn: (event: unknown) => void): void {
    if (type === 'voiceschanged') this.listeners.delete(fn);
  }

  private next(): void {
    const u = this.queue.shift();
    if (!u) {
      this.speaking = false;
      this.pending = false;
      this.current = null;
      return;
    }
    this.current = u;
    this.speaking = true;
    this.pending = this.queue.length > 0;
    const voiceIndex = u.voice ? this.voices.findIndex((v) => v.voiceURI === u.voice?.voiceURI) : -1;
    const lang = (u.lang || u.voice?.lang || 'en-GB').replace(/_/g, '-');
    u.onstart?.({ type: 'start' });
    TextToSpeech.speak({
      text: u.text,
      lang,
      rate: u.rate,
      pitch: u.pitch,
      volume: u.volume,
      ...(voiceIndex >= 0 ? { voice: voiceIndex } : {}),
      category: 'playback',
    })
      .then(() => {
        if (this.current !== u) return; // cancelled meanwhile
        u.onend?.({ type: 'end' });
        this.next();
      })
      .catch((error: unknown) => {
        if (this.current !== u) return;
        u.onerror?.({ type: 'error', error: 'synthesis-failed', detail: String(error) });
        this.next();
      });
  }
}

/** Installs the stand-in inside the Android app when the WebView has no speech of its own. Safe to call twice. */
export function installNativeSpeech(): void {
  try {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
    if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') return;
    Object.defineProperty(window, 'speechSynthesis', { value: new NativeSynthesis(), configurable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: NativeUtterance, configurable: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') refreshNativeVoices();
    });
  } catch {
    /* speech stays unavailable; the app already falls back to transcripts */
  }
}

/** Asks the phone for its voices again. Does nothing outside the Android app. */
export function refreshNativeVoices(): void {
  const synth = (typeof window !== 'undefined' ? window.speechSynthesis : undefined) as unknown;
  if (synth instanceof NativeSynthesis) synth.refreshVoices();
}

/** Opens Android's screen for installing text-to-speech voices. Resolves false when that is not possible. */
export async function openVoiceInstall(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) return false;
    await TextToSpeech.openInstall();
    return true;
  } catch {
    return false;
  }
}
