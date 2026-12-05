/**
 * Small, defensive helpers shared by the speech modules. Internal: import from `@/lib/speech`, not from here.
 * Every browser lookup is wrapped because the app also runs in sandboxed iframes and on engines with no speech.
 */

export const now = () => Date.now();

export function getSynth(): SpeechSynthesis | null {
  try {
    if (typeof window === 'undefined') return null;
    const synth = window.speechSynthesis;
    if (!synth || typeof synth.speak !== 'function' || typeof synth.cancel !== 'function') return null;
    if (typeof window.SpeechSynthesisUtterance !== 'function') return null;
    return synth;
  } catch {
    return null; // some sandboxes throw on access
  }
}

export function userAgent(): string {
  try {
    return typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? '');
  } catch {
    return '';
  }
}

export const isAndroid = () => /Android/i.test(userAgent());

export function isHidden(): boolean {
  try {
    return typeof document !== 'undefined' && document.hidden === true;
  } catch {
    return false;
  }
}

export function isOnline(): boolean {
  try {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  } catch {
    return true;
  }
}

/** True when the app runs inside another page's frame (where the microphone needs the host's permission). */
export function isEmbedded(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true; // cross-origin parents throw on access: definitely embedded
  }
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/* ---------- the Android app's own speech recogniser (see native-recognition.ts) ---------- */

type LevelListener = (level: number) => void;

/**
 * Set inside the Android app once the phone's recogniser is known to work. The phone gives the microphone to either
 * the recogniser or a recording, never both, so there the learner chooses: a recording to play back (the default) or
 * the answer written down (see `captureMode` in transcriber.ts).
 */
export const phoneSpeech: {
  available: boolean;
  levelListeners: Set<LevelListener>;
  /** Asks for the microphone; true once it is allowed. Set with `available`. */
  requestMic: (() => Promise<boolean>) | null;
} = {
  available: false,
  levelListeners: new Set<LevelListener>(),
  requestMic: null,
};

/** Input level 0..1 from the phone's recogniser, while it listens. Returns the unsubscribe function. */
export function onPhoneLevel(listener: LevelListener): () => void {
  phoneSpeech.levelListeners.add(listener);
  return () => {
    phoneSpeech.levelListeners.delete(listener);
  };
}
