/**
 * Test helpers for the recorded-audio players: a fake HTMLAudioElement that plays when told to. Not used by the app.
 *
 *   const audio = installFakeAudio();        // window.Audio now makes FakeAudio
 *   ...                                       // press play
 *   audio.last()?.finish();                   // the clip reaches its end
 */
type Listener = (event: Event) => void;

export class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  preservesPitch = false;
  volume = 1;
  preload = '';
  error: { code: number } | null = null;
  /** Every src that play() was called with, in order. */
  played: string[] = [];
  /** What the next play() does: resolve, or reject with this error name. */
  nextPlay: 'ok' | string = 'ok';
  private listeners: Record<string, Set<Listener>> = {};

  constructor() {
    FakeAudio.instances.push(this);
  }

  canPlayType(type: string): string {
    return /ogg/.test(type) ? 'probably' : '';
  }

  addEventListener(type: string, listener: Listener): void {
    (this.listeners[type] ??= new Set()).add(listener);
  }

  removeEventListener(type: string, listener: Listener): void {
    this.listeners[type]?.delete(listener);
  }

  play(): Promise<void> {
    const outcome = this.nextPlay;
    this.nextPlay = 'ok';
    if (outcome !== 'ok') {
      const error = new Error(outcome);
      error.name = outcome;
      return Promise.reject(error);
    }
    this.paused = false;
    this.played.push(this.src);
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }

  load(): void {
    this.currentTime = 0;
  }

  removeAttribute(name: string): void {
    if (name === 'src') this.src = '';
  }

  dispatch(type: string): void {
    for (const l of [...(this.listeners[type] ?? [])]) l(new Event(type));
  }

  /** The clip plays to its end. */
  finish(): void {
    this.paused = true;
    this.dispatch('ended');
  }

  /** The clip cannot be decoded or loaded. */
  fail(code = 4): void {
    this.error = { code };
    this.paused = true;
    this.dispatch('error');
  }

  static last(): FakeAudio | undefined {
    return FakeAudio.instances[FakeAudio.instances.length - 1];
  }
}

const original: { Audio?: unknown } = {};

/** Replace window.Audio with FakeAudio (and forget earlier instances). */
export function installFakeAudio(): typeof FakeAudio {
  if (!('saved' in original)) {
    original.Audio = (window as unknown as { Audio?: unknown }).Audio;
    Object.assign(original, { saved: true });
  }
  FakeAudio.instances = [];
  Object.defineProperty(window, 'Audio', { configurable: true, writable: true, value: FakeAudio });
  Object.defineProperty(globalThis, 'Audio', { configurable: true, writable: true, value: FakeAudio });
  return FakeAudio;
}

export function uninstallFakeAudio(): void {
  Object.defineProperty(window, 'Audio', { configurable: true, writable: true, value: original.Audio });
  Object.defineProperty(globalThis, 'Audio', { configurable: true, writable: true, value: original.Audio });
  FakeAudio.instances = [];
}
