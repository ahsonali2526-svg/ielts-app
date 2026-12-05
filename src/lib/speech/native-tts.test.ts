import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  voices: [] as { voiceURI: string; name: string; lang: string; localService: boolean; default: boolean }[],
  /** How many more voice requests fail as if the phone's engine were still starting. */
  notReady: 0,
  asked: 0,
  spoken: [] as { text: string; voice?: number; pitch?: number }[],
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor-community/text-to-speech', () => ({
  TextToSpeech: {
    addListener: () => Promise.resolve({ remove: () => Promise.resolve() }),
    getSupportedVoices: () => {
      plugin.asked += 1;
      if (plugin.notReady > 0) {
        plugin.notReady -= 1;
        return plugin.notReady % 2 === 0 ? Promise.reject(new Error('not ready')) : Promise.resolve({ voices: [] });
      }
      return Promise.resolve({ voices: plugin.voices });
    },
    speak: (options: { text: string; voice?: number; pitch?: number }) => {
      plugin.spoken.push(options);
      return Promise.resolve();
    },
    stop: () => Promise.resolve(),
  },
}));

import { installNativeSpeech } from './native-tts';
import { assignVoices } from './voices';

const androidVoice = (code: string, lang: string) => ({
  voiceURI: code,
  name: lang === 'en-GB' ? 'English United Kingdom' : 'English Australia', // what the plugin reports
  lang,
  localService: true,
  default: false,
});

let saved: PropertyDescriptor | undefined;
let savedUtterance: PropertyDescriptor | undefined;

beforeEach(() => {
  saved = Object.getOwnPropertyDescriptor(window, 'speechSynthesis');
  savedUtterance = Object.getOwnPropertyDescriptor(window, 'SpeechSynthesisUtterance');
  Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
  plugin.voices = [androidVoice('en-gb-x-gba-local', 'en-GB'), androidVoice('en-gb-x-rjs-local', 'en-GB'), androidVoice('en-au-x-aub-local', 'en-AU')];
  plugin.spoken = [];
  plugin.notReady = 0;
  plugin.asked = 0;
});

afterEach(() => {
  if (saved) Object.defineProperty(window, 'speechSynthesis', saved);
  else delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  if (savedUtterance) Object.defineProperty(window, 'SpeechSynthesisUtterance', savedUtterance);
});

describe('the phone voices stand-in', () => {
  it('keeps asking for voices while the phone speech engine is still starting', async () => {
    vi.useFakeTimers();
    try {
      plugin.notReady = 3; // an empty list and two failures before the engine is ready
      installNativeSpeech();
      const changed = vi.fn();
      window.speechSynthesis.addEventListener('voiceschanged', changed);
      await vi.advanceTimersByTimeAsync(0);
      expect(window.speechSynthesis.getVoices()).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(3500);
      expect(plugin.asked).toBe(4);
      expect(window.speechSynthesis.getVoices()).toHaveLength(3);
      expect(changed).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops asking after half a minute when the phone has no voices at all', async () => {
    vi.useFakeTimers();
    try {
      plugin.voices = [];
      installNativeSpeech();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(plugin.asked).toBe(31);
      expect(window.speechSynthesis.getVoices()).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('names each voice by its Android code, so two British speakers get two different voices', async () => {
    installNativeSpeech();
    await vi.waitFor(() => expect(window.speechSynthesis.getVoices()).toHaveLength(3));
    const voices = window.speechSynthesis.getVoices();
    expect(voices.map((v) => v.name)).toEqual(['en-gb-x-gba-local', 'en-gb-x-rjs-local', 'en-au-x-aub-local']);
    const assigned = assignVoices(
      [
        { id: 'woman', accent: 'british', gender: 'female' },
        { id: 'man', accent: 'british', gender: 'male' },
      ],
      voices,
    );
    expect(assigned.woman?.voice?.name).toBe('en-gb-x-gba-local');
    expect(assigned.man?.voice?.name).toBe('en-gb-x-rjs-local');
  });

  it('speaks with the chosen voice through the plugin', async () => {
    installNativeSpeech();
    await vi.waitFor(() => expect(window.speechSynthesis.getVoices()).toHaveLength(3));
    const u = new window.SpeechSynthesisUtterance('Good morning');
    u.voice = window.speechSynthesis.getVoices()[1] ?? null;
    const ended = new Promise<void>((resolve) => {
      u.onend = () => resolve();
    });
    window.speechSynthesis.speak(u);
    await ended;
    expect(plugin.spoken).toEqual([expect.objectContaining({ text: 'Good morning', voice: 1 })]);
  });
});
