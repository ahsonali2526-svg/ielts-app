import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = vi.hoisted(() => ({
  voices: [] as { voiceURI: string; name: string; lang: string; localService: boolean; default: boolean }[],
  spoken: [] as { text: string; voice?: number; pitch?: number }[],
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor-community/text-to-speech', () => ({
  TextToSpeech: {
    addListener: () => Promise.resolve({ remove: () => Promise.resolve() }),
    getSupportedVoices: () => Promise.resolve({ voices: plugin.voices }),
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
});

afterEach(() => {
  if (saved) Object.defineProperty(window, 'speechSynthesis', saved);
  else delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  if (savedUtterance) Object.defineProperty(window, 'SpeechSynthesisUtterance', savedUtterance);
});

describe('the phone voices stand-in', () => {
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
