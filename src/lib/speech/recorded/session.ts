/**
 * RecordedScriptSession: plays a listening script from clips recorded at build time, with the same controls and
 * events as `ScriptSession` (play, pause, resume, stop, seek, speed; turn, progress, state, end, error), so the
 * player UI cannot tell them apart. One clip per turn, so the active turn and "play from here" stay exact.
 *
 * Progress counts characters, like `ScriptSession`, so the speaker timeline built by `buildTimeline` lines up:
 * inside a turn it moves with the clip's playing position.
 *
 * One HTMLAudioElement is reused for every clip: speed is its `playbackRate` (with the pitch kept), pause keeps
 * its position, and a phone that allowed the first play (from a tap) allows the rest.
 */
import { clamp, isHidden } from '../env';
import { clampRate, clampVolume, normaliseForSpeech } from '../text';
import { claimSpeech, DEFAULT_GAPS, releaseSpeech, type ScriptGaps, type ScriptSessionEvents, type ScriptState, type ScriptTurn, type TtsError } from '../tts';
import { NARRATOR } from '../voices';
import type { RecordedClip } from './manifest';

export interface RecordedSessionOptions {
  turns: readonly ScriptTurn[];
  narrator?: string | null;
  /** One clip per entry: the narrator's first when there is a narrator line, then one per turn. */
  clips: readonly RecordedClip[];
  rate?: number;
  volume?: number;
  gaps?: Partial<ScriptGaps>;
  onTurn?: ScriptSessionEvents['turn'];
  onProgress?: ScriptSessionEvents['progress'];
  onState?: ScriptSessionEvents['state'];
  onEnd?: ScriptSessionEvents['end'];
  onError?: ScriptSessionEvents['error'];
  /** Tests: make the audio element. */
  createAudio?: () => HTMLAudioElement;
}

const PROGRESS_TICK_MS = 250;

const MESSAGES = {
  'not-allowed': 'Tap play to start the audio.',
  failed: 'The recording could not be played here. Press play to hear it read aloud instead.',
} as const;

function playbackError(code: 'not-allowed' | 'failed', detail?: string): TtsError {
  return detail ? { code, message: MESSAGES[code], detail } : { code, message: MESSAGES[code] };
}

function makeAudio(): HTMLAudioElement {
  return new Audio();
}

/** Seconds -> share of a clip, for any duration the element reports (or the build's own length). */
function shareOf(position: number, duration: number): number {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return 0;
  return clamp(position / duration, 0, 1);
}

export class RecordedScriptSession {
  private readonly entries: ScriptTurn[];
  private readonly clips: RecordedClip[];
  private readonly lengths: number[];
  private readonly prefix: number[];
  private readonly total: number;
  private readonly offset: number;
  private readonly gaps: ScriptGaps;
  private readonly volume: number;
  private readonly listeners: { [K in keyof ScriptSessionEvents]: Set<ScriptSessionEvents[K]> } = {
    turn: new Set(),
    progress: new Set(),
    state: new Set(),
    end: new Set(),
    error: new Set(),
  };
  private readonly owner = { preempt: () => this.pause() };
  private readonly createAudio: () => HTMLAudioElement;

  private audio: HTMLAudioElement | null = null;
  /** The clip URL last given to the element. */
  private loadedUrl: string | null = null;
  private _state: ScriptState = 'idle';
  private _rate: number;
  private cursor = 0;
  /** Seconds into the clip at the cursor (kept while paused or between clips). */
  private position = 0;
  /** The clip at the cursor is loaded into the element and is the one playing. */
  private live = false;
  /** Bumped whenever a clip starts or stops, so late events from an old one are ignored. */
  private token = 0;
  private announcedCursor: number | null = null;
  private lastProgress = -1;
  private destroyed = false;
  private gapTimer: ReturnType<typeof setTimeout> | undefined;
  private ticker: ReturnType<typeof setInterval> | undefined;

  constructor(options: RecordedSessionOptions) {
    const narrator = typeof options.narrator === 'string' ? options.narrator.trim() : '';
    const turns = (options.turns ?? []).map((t) => ({ speaker: t.speaker, text: t.text }));
    this.entries = narrator ? [{ speaker: NARRATOR, text: narrator }, ...turns] : turns;
    this.offset = narrator ? 1 : 0;
    this.clips = [...options.clips];
    this.lengths = this.entries.map((e) => normaliseForSpeech(e.text).length);
    this.prefix = [];
    let sum = 0;
    for (const length of this.lengths) {
      this.prefix.push(sum);
      sum += length;
    }
    this.total = sum;
    this.gaps = { ...DEFAULT_GAPS, ...options.gaps };
    this.volume = clampVolume(options.volume ?? 1);
    this._rate = clampRate(options.rate ?? 1);
    this.createAudio = options.createAudio ?? makeAudio;
    if (options.onTurn) this.listeners.turn.add(options.onTurn);
    if (options.onProgress) this.listeners.progress.add(options.onProgress);
    if (options.onState) this.listeners.state.add(options.onState);
    if (options.onEnd) this.listeners.end.add(options.onEnd);
    if (options.onError) this.listeners.error.add(options.onError);
  }

  /* ---------- read-only state ---------- */

  get state(): ScriptState {
    return this._state;
  }

  get currentTurn(): number {
    return this.cursor - this.offset;
  }

  get turnCount(): number {
    return this.entries.length - this.offset;
  }

  get rate(): number {
    return this._rate;
  }

  /** 0..1 by characters, like ScriptSession (inside a turn: how far its clip has played). */
  get progress(): number {
    if (this._state === 'ended') return 1;
    if (this.total === 0) return 0;
    const length = this.lengths[this.cursor] ?? 0;
    const chars = (this.prefix[this.cursor] ?? this.total) + length * this.clipShare();
    return clamp(chars / this.total, 0, 1);
  }

  /** The recording's real length at the current speed, gaps included, in whole seconds. */
  get estimatedSeconds(): number {
    let ms = 0;
    this.entries.forEach((entry, i) => {
      ms += (this.clips[i]?.ms ?? 0) / this._rate;
      const next = this.entries[i + 1];
      if (next) ms += this.gapAfter(entry.speaker, next.speaker);
    });
    return Math.round(ms / 1000);
  }

  /* ---------- events ---------- */

  on<K extends keyof ScriptSessionEvents>(event: K, listener: ScriptSessionEvents[K]): () => void {
    const set = this.listeners[event] as Set<ScriptSessionEvents[K]>;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  private emit<K extends keyof ScriptSessionEvents>(event: K, ...args: Parameters<ScriptSessionEvents[K]>): void {
    for (const listener of [...this.listeners[event]]) {
      try {
        (listener as (...a: Parameters<ScriptSessionEvents[K]>) => void)(...args);
      } catch {
        /* a throwing listener must never break playback */
      }
    }
  }

  /* ---------- controls ---------- */

  play(): void {
    if (this.destroyed || this._state === 'playing') return;
    if (this.entries.length === 0) {
      this.finish();
      return;
    }
    if (this._state === 'ended') {
      this.cursor = 0;
      this.position = 0;
      this.live = false;
      this.announcedCursor = null;
    }
    claimSpeech(this.owner);
    this.setState('playing');
    this.startClip();
  }

  pause(): void {
    if (this.destroyed || this._state !== 'playing') return;
    this.halt(true);
    releaseSpeech(this.owner);
    this.setState('paused');
    this.emitProgress();
  }

  resume(): void {
    if (this._state === 'paused') this.play();
  }

  stop(): void {
    if (this.destroyed) return;
    this.halt(false);
    releaseSpeech(this.owner);
    this.cursor = 0;
    this.position = 0;
    this.announcedCursor = null;
    this.setState('idle');
    this.emitProgress();
  }

  seekTo(turnIndex: number): void {
    if (this.destroyed || this.entries.length === 0) return;
    const target = clamp(Math.round(Number.isFinite(turnIndex) ? turnIndex : 0) + this.offset, 0, this.entries.length - 1);
    const playing = this._state === 'playing';
    this.halt(false);
    this.cursor = target;
    this.position = 0;
    this.announcedCursor = null;
    if (this._state === 'ended') this.setState('paused');
    if (playing) this.startClip();
    else {
      this.announce();
      this.emitProgress();
    }
  }

  /** Change speed (0.5..2) at once; the voice keeps its pitch. */
  setRate(rate: number): void {
    if (this.destroyed) return;
    this._rate = clampRate(rate);
    if (this.audio) this.applyRate(this.audio);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.halt(false);
    releaseSpeech(this.owner);
    clearInterval(this.ticker);
    this.ticker = undefined;
    this.destroyed = true;
    this._state = 'idle';
    const audio = this.audio;
    this.audio = null;
    this.loadedUrl = null;
    if (audio) {
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        /* releasing is best effort */
      }
    }
    for (const set of Object.values(this.listeners)) set.clear();
  }

  /* ---------- internals ---------- */

  private element(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const audio = this.createAudio();
    audio.preload = 'auto';
    audio.addEventListener('ended', () => this.onClipEnded());
    audio.addEventListener('error', () => this.onClipError());
    this.audio = audio;
    return audio;
  }

  private applyRate(audio: HTMLAudioElement): void {
    try {
      const keep = audio as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean; mozPreservesPitch?: boolean };
      keep.preservesPitch = true;
      keep.webkitPreservesPitch = true;
      keep.mozPreservesPitch = true;
      audio.defaultPlaybackRate = this._rate;
      audio.playbackRate = this._rate;
    } catch {
      /* an element that refuses a rate still plays at normal speed */
    }
  }

  private clipShare(): number {
    const clip = this.clips[this.cursor];
    const audio = this.audio;
    if (this.live && audio) {
      const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (clip?.ms ?? 0) / 1000;
      return shareOf(audio.currentTime, duration);
    }
    return shareOf(this.position, (clip?.ms ?? 0) / 1000);
  }

  private setState(state: ScriptState): void {
    if (this._state === state) return;
    this._state = state;
    clearInterval(this.ticker);
    this.ticker = undefined;
    if (state === 'playing') this.ticker = setInterval(() => this.emitProgress(), PROGRESS_TICK_MS);
    this.emit('state', state);
  }

  private emitProgress(): void {
    const value = this.progress;
    if (Math.abs(value - this.lastProgress) < 0.0005) return;
    this.lastProgress = value;
    this.emit('progress', value);
  }

  private announce(): void {
    if (this.announcedCursor === this.cursor) return;
    const entry = this.entries[this.cursor];
    if (!entry) return;
    this.announcedCursor = this.cursor;
    this.emit('turn', this.cursor - this.offset, entry);
  }

  private gapAfter(previous: string, next: string): number {
    if (previous === NARRATOR) return this.gaps.afterNarrator;
    return previous === next ? this.gaps.sameSpeaker : this.gaps.speakerChange;
  }

  /** Stop the sound and any pending gap; `keep` remembers the playing position for a resume. */
  private halt(keep: boolean): void {
    clearTimeout(this.gapTimer);
    this.gapTimer = undefined;
    this.token += 1;
    const audio = this.audio;
    if (audio && this.live) {
      if (keep) this.position = Number.isFinite(audio.currentTime) ? audio.currentTime : this.position;
      try {
        audio.pause();
      } catch {
        /* already stopped */
      }
    }
    this.live = false;
  }

  private startClip(): void {
    if (this.destroyed || this._state !== 'playing') return;
    const clip = this.clips[this.cursor];
    if (!clip) {
      this.finish();
      return;
    }
    this.announce();
    const audio = this.element();
    const token = ++this.token;
    try {
      if (this.loadedUrl !== clip.url) {
        audio.src = clip.url;
        this.loadedUrl = clip.url;
      }
      audio.volume = this.volume;
      this.applyRate(audio);
      try {
        audio.currentTime = this.position;
      } catch {
        /* some engines refuse a seek before metadata: the clip starts from its beginning */
      }
      this.live = true;
      const started = audio.play();
      if (started && typeof started.then === 'function') {
        started.catch((error: unknown) => {
          if (token !== this.token) return; // replaced by a newer clip, a pause or a seek
          const name = error instanceof Error ? error.name : '';
          if (name === 'AbortError') return;
          this.fail(name === 'NotAllowedError' ? 'not-allowed' : 'failed', name || 'play');
        });
      }
    } catch (error) {
      this.fail('failed', error instanceof Error ? error.name : 'play');
    }
    this.emitProgress();
  }

  private onClipEnded(): void {
    if (this.destroyed || this._state !== 'playing' || !this.live) return;
    this.live = false;
    this.token += 1;
    const finished = this.entries[this.cursor];
    const next = this.entries[this.cursor + 1];
    if (!finished || !next) {
      this.finish();
      return;
    }
    this.cursor += 1;
    this.position = 0;
    this.emitProgress();
    const gap = this.gapAfter(finished.speaker, next.speaker);
    if (gap <= 0 || isHidden()) {
      this.startClip();
      return;
    }
    this.gapTimer = setTimeout(() => {
      this.gapTimer = undefined;
      this.startClip();
    }, gap);
  }

  private onClipError(): void {
    if (this.destroyed || !this.live) return;
    const code = this.audio?.error?.code;
    this.fail('failed', code ? `media-${code}` : 'media');
  }

  private fail(code: 'not-allowed' | 'failed', detail: string): void {
    if (this.destroyed) return;
    if (this.live && this.audio && Number.isFinite(this.audio.currentTime)) this.position = this.audio.currentTime;
    this.halt(false);
    releaseSpeech(this.owner);
    this.setState('paused');
    this.emit('error', playbackError(code, detail));
  }

  private finish(): void {
    this.halt(false);
    releaseSpeech(this.owner);
    this.setState('ended');
    this.emitProgress();
    this.emit('end');
  }
}
