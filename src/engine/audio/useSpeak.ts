/**
 * useSpeak: one-off word and sentence playback for pronunciation buttons, flashcards and examples.
 *
 *   const { speak, stop, speaking, supported } = useSpeak();
 *   <button onClick={() => speak('ubiquitous', { accent: 'american' })}>
 *
 * Call `speak` straight from a tap or click (iOS only lets a page speak during a gesture). It uses the learner's
 * speed and accent settings unless told otherwise, stops on unmount and on a route change, and never throws.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getVoicesNow,
  isTtsSupported,
  loadVoices,
  pickVoice,
  speak as speakText,
  type Accent,
  type SpeakHandle,
  type SpeakOutcome,
  type TtsError,
  type VoiceGender,
} from '@/lib/speech';
import { useProfile } from '@/store';
import { useRouteChange } from './hooks';
import { accentLang, preferredAccent } from './logic/speakers';

export interface SpeakOptions {
  /** Default: the learner's accent setting ("auto" leans British). */
  accent?: Accent;
  gender?: VoiceGender;
  /** Default: the learner's speed setting (0.7 to 1.2). */
  rate?: number;
  /** Called once however speech finishes. */
  onEnd?: (outcome: SpeakOutcome) => void;
}

export interface UseSpeak {
  /** Read `text` aloud (stopping anything else). Resolves when it has finished, been stopped or failed. */
  speak: (text: string, options?: SpeakOptions) => Promise<SpeakOutcome>;
  stop: () => void;
  /** True while THIS hook's speech is playing. */
  speaking: boolean;
  /** The browser can read text aloud at all. */
  supported: boolean;
  /** The last failure (no voice, blocked ...), with a friendly message; cleared by the next `speak`. */
  error: TtsError | null;
}

export function useSpeak(): UseSpeak {
  const [supported] = useState(isTtsSupported);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<TtsError | null>(null);
  const handle = useRef<SpeakHandle | null>(null);
  const rate = useProfile((s) => s.settings.ttsRate);
  const accentSetting = useProfile((s) => s.settings.ttsAccent);

  useEffect(() => {
    // Warm the voice list so the first tap can pick a voice synchronously (inside the gesture).
    if (supported) void loadVoices();
    return () => {
      handle.current?.cancel();
      handle.current = null;
    };
  }, [supported]);

  const stop = useCallback(() => {
    handle.current?.cancel();
  }, []);

  useRouteChange(stop);

  const speak = useCallback(
    (text: string, options: SpeakOptions = {}): Promise<SpeakOutcome> => {
      handle.current?.cancel();
      setError(null);
      const accent = options.accent ?? preferredAccent(accentSetting);
      let voice: SpeechSynthesisVoice | null = null;
      try {
        voice = pickVoice(getVoicesNow(), { accent, gender: options.gender });
      } catch {
        voice = null; // the engine's own default voice still speaks
      }
      let mine: SpeakHandle | null = null;
      let endedAtOnce = false; // an engine that fails synchronously ends before `mine` is assigned
      mine = speakText(text, {
        voice,
        lang: accentLang(accent),
        rate: options.rate ?? rate,
        onError: (e) => setError(e),
        onEnd: (outcome) => {
          if (mine === null) endedAtOnce = true;
          else if (handle.current === mine) {
            handle.current = null;
            setSpeaking(false);
          }
          options.onEnd?.(outcome);
        },
      });
      if (!endedAtOnce) {
        handle.current = mine;
        setSpeaking(true);
      }
      return mine.done;
    },
    [accentSetting, rate],
  );

  return { speak, stop, speaking, supported, error };
}
