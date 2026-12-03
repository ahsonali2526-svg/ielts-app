/**
 * Tiny WebAudio synth for interface sounds: no audio files, a few sine and triangle notes with soft envelopes.
 *
 *   play('correct');   haptic('success');
 *
 * Browsers only allow audio after a user gesture, so the AudioContext is created on the first tap or key press
 * and `play` stays silent until then. Everything is feature-detected and wrapped: a missing or blocked audio API
 * means silence, never an error. Sounds and haptics both follow the "sound" switch in settings.
 */
import { useProfile } from '@/store/profile';

export type SoundName = 'correct' | 'wrong' | 'tap' | 'complete' | 'levelup' | 'flip' | 'tick';
export type HapticName = 'tap' | 'success' | 'error' | 'heavy';

interface Tone {
  /** Frequency in Hz. */
  freq: number;
  /** Start offset in seconds. */
  at: number;
  /** Length in seconds. */
  dur: number;
  /** Peak gain (0..1) before the master volume. */
  gain: number;
  type?: OscillatorType;
  /** Glide to this frequency over the note. */
  to?: number;
}

const MASTER_GAIN = 0.5;
/** Fade-in time: long enough to avoid a click, short enough to feel instant. */
const ATTACK = 0.012;
const SILENCE = 0.0001;

// Notes are from C major so every sound sits well with the others.
const SOUNDS: Record<SoundName, readonly Tone[]> = {
  tap: [{ freq: 540, at: 0, dur: 0.06, gain: 0.1 }],
  tick: [{ freq: 1046.5, at: 0, dur: 0.035, gain: 0.06 }],
  flip: [{ freq: 330, to: 520, at: 0, dur: 0.11, gain: 0.09, type: 'triangle' }],
  correct: [
    { freq: 659.25, at: 0, dur: 0.12, gain: 0.16 },
    { freq: 987.77, at: 0.09, dur: 0.2, gain: 0.16 },
  ],
  wrong: [
    { freq: 311.13, at: 0, dur: 0.14, gain: 0.13, type: 'triangle' },
    { freq: 233.08, at: 0.11, dur: 0.22, gain: 0.13, type: 'triangle' },
  ],
  complete: [
    { freq: 523.25, at: 0, dur: 0.14, gain: 0.14 },
    { freq: 659.25, at: 0.09, dur: 0.14, gain: 0.14 },
    { freq: 783.99, at: 0.18, dur: 0.14, gain: 0.14 },
    { freq: 1046.5, at: 0.27, dur: 0.34, gain: 0.16 },
  ],
  levelup: [
    { freq: 392, at: 0, dur: 0.14, gain: 0.13, type: 'triangle' },
    { freq: 523.25, at: 0.1, dur: 0.14, gain: 0.13, type: 'triangle' },
    { freq: 659.25, at: 0.2, dur: 0.14, gain: 0.13, type: 'triangle' },
    { freq: 783.99, at: 0.3, dur: 0.16, gain: 0.14, type: 'triangle' },
    { freq: 1046.5, at: 0.44, dur: 0.5, gain: 0.15 },
    { freq: 1318.51, at: 0.44, dur: 0.5, gain: 0.1 },
  ],
};

const HAPTICS: Record<HapticName, number | number[]> = {
  tap: 8,
  success: [12, 40, 20],
  error: [30, 40, 30],
  heavy: 40,
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
let listening = false;

function enabled(): boolean {
  try {
    return useProfile.getState().settings.sound !== false;
  } catch {
    return true;
  }
}

function audioContext(): AudioContext | null {
  // A context the browser has closed (device change, a long time in the background) can never play again.
  if (ctx && ctx.state !== 'closed') return ctx;
  ctx = null;
  master = null;
  try {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (typeof Ctor !== 'function') return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    master.connect(ctx.destination);
    return ctx;
  } catch {
    ctx = null;
    master = null;
    return null;
  }
}

function resume(context: AudioContext): void {
  try {
    // 'suspended' before the first gesture or in a background tab; iOS Safari also reports 'interrupted' after a call.
    const state: string = context.state;
    if (state === 'suspended' || state === 'interrupted') void context.resume().catch(() => undefined);
  } catch {
    /* resume is best effort */
  }
}

/** Mark that the user has interacted, which lets the browser start audio. Called automatically on first input. */
export function unlockAudio(): void {
  unlocked = true;
  const context = audioContext();
  if (context) resume(context);
}

function watchForGesture(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  try {
    const once = () => {
      unlockAudio();
      for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) window.removeEventListener(type, once, true);
    };
    for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) window.addEventListener(type, once, { capture: true, passive: true });
  } catch {
    /* no event target here: play() will stay silent */
  }
}

watchForGesture();

function hadGesture(): boolean {
  if (unlocked) return true;
  try {
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
    if (activation?.hasBeenActive) unlocked = true;
  } catch {
    /* no userActivation API */
  }
  return unlocked;
}

/** True when sounds can currently be heard (API present, user has interacted, sound switched on). */
export function soundReady(): boolean {
  return enabled() && hadGesture() && audioContext() !== null;
}

/** Play a short interface sound. Silent when sound is off in settings, before the first user gesture, or unsupported. */
export function play(name: SoundName): void {
  try {
    if (!enabled() || !hadGesture()) return;
    const context = audioContext();
    if (!context || !master) return;
    resume(context);
    const start = context.currentTime + 0.01;
    for (const tone of SOUNDS[name]) {
      const t0 = start + tone.at;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = tone.type ?? 'sine';
      osc.frequency.setValueAtTime(tone.freq, t0);
      if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, t0 + tone.dur);
      // Exponential fades in and out: no clicks at either end of the note.
      gain.gain.setValueAtTime(SILENCE, t0);
      gain.gain.exponentialRampToValueAtTime(tone.gain, t0 + ATTACK);
      gain.gain.exponentialRampToValueAtTime(SILENCE, t0 + tone.dur);
      osc.connect(gain);
      gain.connect(master);
      // Detach finished notes so a long session of taps does not leave a trail of idle nodes on the graph.
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          /* already detached */
        }
      };
      osc.start(t0);
      osc.stop(t0 + tone.dur + 0.03);
    }
  } catch {
    /* audio is decoration: never let it break an interaction */
  }
}

/**
 * Vibrate on devices that support it. Returns whether a vibration was requested. Like sound, it waits for the first
 * tap or key press: browsers refuse (and log a warning about) vibration before the user has interacted.
 */
export function haptic(pattern: HapticName | number | number[] = 'tap'): boolean {
  try {
    if (!enabled() || !hadGesture() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    return navigator.vibrate(typeof pattern === 'string' ? HAPTICS[pattern] : pattern);
  } catch {
    return false;
  }
}

/** Test hook: drop the cached audio context and gesture state. */
export function resetAudioForTests(): void {
  ctx = null;
  master = null;
  unlocked = false;
}
