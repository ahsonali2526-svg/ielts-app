/**
 * The examiner's voice: reads lines aloud with the learner's accent and speed when speech is available and the
 * learner has not muted it. Every caller must also show the words as text, because speech can be missing, muted or
 * fail (headless browsers have no voices); `say` then resolves at once with 'muted' or the engine's outcome.
 */
import { useCallback } from 'react';
import { useSpeak } from '@/engine/audio';
import type { SpeakOutcome } from '@/lib/speech';
import { PREF_VOICE, useBoolPref } from './usePref';

export type SayOutcome = SpeakOutcome | 'muted';

export interface Examiner {
  /** Read a line aloud when the voice is on. Call it from a tap where possible (iOS). */
  say: (text: string) => Promise<SayOutcome>;
  /** Read a line aloud even when the examiner voice is off (the learner tapped "hear it"). */
  sayNow: (text: string) => Promise<SayOutcome>;
  stop: () => void;
  speaking: boolean;
  /** The browser can speak at all. */
  supported: boolean;
  /** The learner wants the examiner to speak. */
  voiceOn: boolean;
  setVoiceOn: (on: boolean) => void;
  /** supported && voiceOn. */
  canSpeak: boolean;
}

export function useExaminer(): Examiner {
  const { speak, stop, speaking, supported } = useSpeak();
  const [voiceOn, setVoice] = useBoolPref(PREF_VOICE, true);
  const canSpeak = supported && voiceOn;

  const say = useCallback((text: string): Promise<SayOutcome> => (canSpeak && text.trim() ? speak(text) : Promise.resolve('muted')), [canSpeak, speak]);
  const sayNow = useCallback((text: string): Promise<SayOutcome> => (supported && text.trim() ? speak(text) : Promise.resolve('muted')), [supported, speak]);

  const setVoiceOn = useCallback(
    (on: boolean) => {
      if (!on) stop();
      setVoice(on);
    },
    [setVoice, stop],
  );

  return { say, sayNow, stop, speaking, supported, voiceOn, setVoiceOn, canSpeak };
}
