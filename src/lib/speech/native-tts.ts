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
    void TextToSpeech.getSupportedVoices()
      .then(({ voices }) => {
        this.voices = (voices ?? []).map((v) => ({
          default: Boolean(v.default),
          lang: (v.lang ?? '').replace(/_/g, '-'),
          localService: v.localService !== false,
          // The plugin names every voice after its country ("English United Kingdom"), so all British voices
          // would look like one. Its voiceURI is Android's own voice code ("en-gb-x-rjs-local"), which is also
          // what Chrome on Android calls them: `voices.ts` reads accent, gender and identity from it.
          name: v.voiceURI || v.name || 'Voice',
          voiceURI: v.voiceURI ?? v.name ?? '',
        }));
        const event = { type: 'voiceschanged' };
        this.listeners.forEach((fn) => fn(event));
        this.onvoiceschanged?.(event);
      })
      .catch(() => undefined);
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
  } catch {
    /* speech stays unavailable; the app already falls back to transcripts */
  }
}
