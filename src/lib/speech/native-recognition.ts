/**
 * Android app support for speech recognition.
 *
 * Android's WebView, which runs the installed app, has no `SpeechRecognition`. Inside the app we install a stand-in
 * that listens with the phone's own recogniser (the app's PhoneSpeech plugin, android/.../PhoneSpeechPlugin.java).
 * It copies the small part of the Web Speech API that `recognition.ts` uses, so the recogniser wrapper works
 * unchanged: lang, interimResults, onresult, onerror, onend, start, stop, abort. Each start() is one listening
 * session, like the browser's one-shot mode; `recognition.ts` chains sessions across pauses.
 *
 * In a normal browser nothing is installed.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { phoneSpeech } from './env';

/** What the plugin's events carry: words for partial and result, 0..1 for level, a Web Speech name for error. */
export interface PhoneEvent {
  text?: string;
  level?: number;
  error?: string;
}

export interface PhoneSpeechPlugin {
  available(): Promise<{ available: boolean }>;
  start(options: { lang: string; partial: boolean }): Promise<void>;
  stop(): Promise<void>;
  abort(): Promise<void>;
  requestPermissions(): Promise<{ microphone?: string }>;
  addListener(event: 'partial' | 'result' | 'level' | 'error' | 'end', fn: (data: PhoneEvent) => void): Promise<PluginListenerHandle>;
}

interface ShimResult {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string } | undefined;
}

const result = (text: string, isFinal: boolean): ShimResult => ({ isFinal, length: 1, 0: { transcript: text } });

/** Builds the `SpeechRecognition` stand-in around a PhoneSpeech plugin (injected so tests can fake it). */
export function createRecognitionClass(plugin: PhoneSpeechPlugin) {
  return class PhoneRecognition {
    lang = 'en-GB';
    continuous = false;
    interimResults = true;
    maxAlternatives = 1;
    onresult: ((event: { resultIndex: number; results: { length: number; [i: number]: ShimResult | undefined } }) => void) | null = null;
    onerror: ((event: { error?: string }) => void) | null = null;
    onend: (() => void) | null = null;

    private handles: Promise<PluginListenerHandle>[] = [];
    private active = false;

    start(): void {
      if (this.active) throw new Error('InvalidStateError: already started');
      this.active = true;
      const deliver = (text: string, isFinal: boolean) => {
        if (!this.active || !text) return;
        this.onresult?.({ resultIndex: 0, results: { length: 1, 0: result(text, isFinal) } });
      };
      this.handles = [
        plugin.addListener('partial', (d) => deliver(d?.text ?? '', false)),
        plugin.addListener('result', (d) => deliver(d?.text ?? '', true)),
        plugin.addListener('level', (d) => {
          const level = typeof d?.level === 'number' ? d.level : 0;
          phoneSpeech.levelListeners.forEach((fn) => fn(level));
        }),
        plugin.addListener('error', (d) => {
          if (this.active) this.onerror?.({ error: d?.error });
        }),
        plugin.addListener('end', () => this.finish()),
      ];
      plugin.start({ lang: this.lang, partial: this.interimResults }).catch((error: unknown) => {
        if (!this.active) return;
        const code = (error as { code?: string })?.code;
        this.onerror?.({ error: code === 'not-allowed' ? 'not-allowed' : 'service-not-allowed' });
        this.finish();
      });
    }

    stop(): void {
      if (!this.active) return;
      void plugin.stop().catch(() => this.finish());
    }

    abort(): void {
      if (!this.active) return;
      void plugin.abort().catch(() => undefined);
      this.finish();
    }

    private finish(): void {
      if (!this.active) return;
      this.active = false;
      const handles = this.handles;
      this.handles = [];
      handles.forEach((h) => void h.then((x) => x.remove()).catch(() => undefined));
      phoneSpeech.levelListeners.forEach((fn) => fn(0));
      this.onend?.();
    }
  };
}

/**
 * Installs the stand-in inside the Android app. Safe to call twice. Recognition counts as available only once the
 * phone confirms it has a recogniser; until then (and on phones without one) Speaking records audio as before.
 */
export function installNativeRecognition(plugin?: PhoneSpeechPlugin): void {
  try {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    const phone = plugin ?? registerPlugin<PhoneSpeechPlugin>('PhoneSpeech');
    void phone
      .available()
      .then(({ available }) => {
        if (!available) return;
        Object.defineProperty(window, 'SpeechRecognition', { value: createRecognitionClass(phone), configurable: true });
        phoneSpeech.requestMic = () =>
          phone
            .requestPermissions()
            .then((state) => state?.microphone === 'granted')
            .catch(() => false);
        phoneSpeech.available = true;
      })
      .catch(() => undefined);
  } catch {
    /* recognition stays unavailable; Speaking records audio instead */
  }
}
