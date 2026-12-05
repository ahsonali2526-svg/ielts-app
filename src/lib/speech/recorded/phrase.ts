/**
 * playRecordedPhrase: a line recorded at build time (an examiner's question, a sound check), sentence clip after
 * sentence clip, with the same handle and outcomes as `speak()` so a caller can use either.
 */
import { clampRate } from '../text';
import { claimSpeech, releaseSpeech, type SpeakHandle, type SpeakOutcome, type TtsError } from '../tts';
import type { RecordedClip } from './manifest';

export interface PhraseOptions {
  /** 0.5..2, default 1. */
  rate?: number;
  onStart?: () => void;
  /** Called exactly once, however it finishes. */
  onEnd?: (outcome: SpeakOutcome) => void;
  onError?: (error: TtsError) => void;
  /** Silence between sentences in milliseconds. Default 250. */
  gapMs?: number;
  /** Tests: make the audio element. */
  createAudio?: () => HTMLAudioElement;
}

export function playRecordedPhrase(clips: readonly RecordedClip[], options: PhraseOptions = {}): SpeakHandle {
  let resolve: (outcome: SpeakOutcome) => void = () => {};
  const done = new Promise<SpeakOutcome>((r) => {
    resolve = r;
  });
  let settled = false;
  let index = 0;
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const rate = clampRate(options.rate ?? 1);
  const gap = Math.max(0, options.gapMs ?? 250) / rate;
  let audio: HTMLAudioElement | null = null;

  const owner = { preempt: () => finish('cancelled') };

  function finish(outcome: SpeakOutcome, error?: TtsError): void {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    const a = audio;
    audio = null;
    if (a) {
      try {
        a.pause();
        a.removeAttribute('src');
        a.load();
      } catch {
        /* best effort */
      }
    }
    releaseSpeech(owner);
    if (error) {
      try {
        options.onError?.(error);
      } catch {
        /* ignore */
      }
    }
    try {
      options.onEnd?.(outcome);
    } catch {
      /* ignore */
    }
    resolve(outcome);
  }

  const fail = (detail: string, notAllowed = false) =>
    finish('error', notAllowed ? { code: 'not-allowed', message: 'Tap play to start the audio.', detail } : { code: 'failed', message: 'The recording could not be played. Try again.', detail });

  function playNext(): void {
    if (settled) return;
    const clip = clips[index];
    if (!clip) {
      finish('ended');
      return;
    }
    try {
      if (!audio) {
        audio = options.createAudio ? options.createAudio() : new Audio();
        audio.addEventListener('ended', () => {
          if (settled) return;
          index += 1;
          if (index >= clips.length) finish('ended');
          else timer = setTimeout(playNext, gap);
        });
        audio.addEventListener('error', () => fail('media'));
      }
      const a = audio;
      a.src = clip.url;
      const keep = a as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
      keep.preservesPitch = true;
      keep.webkitPreservesPitch = true;
      a.defaultPlaybackRate = rate;
      a.playbackRate = rate;
      const p = a.play();
      if (!started) {
        started = true;
        try {
          options.onStart?.();
        } catch {
          /* ignore */
        }
      }
      if (p && typeof p.then === 'function') {
        p.catch((error: unknown) => {
          const name = error instanceof Error ? error.name : '';
          if (settled || name === 'AbortError') return;
          fail(name || 'play', name === 'NotAllowedError');
        });
      }
    } catch (error) {
      fail(error instanceof Error ? error.name : 'play');
    }
  }

  if (clips.length === 0) {
    void Promise.resolve().then(() => finish('ended'));
  } else {
    claimSpeech(owner);
    playNext();
  }
  return { cancel: () => finish('cancelled'), done };
}
