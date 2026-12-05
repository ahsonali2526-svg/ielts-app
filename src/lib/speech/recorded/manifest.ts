/**
 * The recorded-audio manifest: which scripts and sentences were recorded at build time (scripts/audio), and where
 * their clips are. The Android app ships it at `audio/manifest.json` next to index.html; a web build without it
 * simply has no recordings, and everything reads aloud with the device's voices as before.
 *
 * URLs are relative to the page, so they work from the Capacitor WebView (https://localhost/), a file host or a
 * sub-folder alike.
 */
import type { Accent } from '../voices';
import { phraseKey, phraseSentences, scriptKey, type KeyScript } from './keys';

/** [clip file name inside the clips folder, length in milliseconds]. */
export type ManifestClip = readonly [file: string, ms: number];

export interface ManifestVoice {
  accent: Accent;
  gender: 'female' | 'male';
}

export interface AudioManifest {
  v: 1;
  /** Folder of the clips, relative to the manifest. */
  base: string;
  voices: Record<string, ManifestVoice>;
  scripts: Record<string, { voices: Record<string, string>; clips: ManifestClip[] }>;
  phrases: Record<string, ManifestClip>;
}

/** One clip ready to play. */
export interface RecordedClip {
  url: string;
  /** Length in milliseconds, from the build. */
  ms: number;
}

/** A recorded script: one clip per entry, the narrator's introduction first when there is one. */
export interface RecordedScript {
  clips: RecordedClip[];
  /** Speaker id (and 'narrator') -> the recorded voice's accent and gender. */
  voices: Record<string, ManifestVoice>;
}

export const MANIFEST_PATH = 'audio/manifest.json';

/* ---------- checks ---------- */

function isClip(value: unknown): value is ManifestClip {
  return Array.isArray(value) && typeof value[0] === 'string' && /^[\w.-]+$/.test(value[0]) && typeof value[1] === 'number' && value[1] > 0;
}

/** Light shape check: a broken or foreign file counts as "no recordings", never as a crash. */
export function parseManifest(value: unknown): AudioManifest | null {
  if (!value || typeof value !== 'object') return null;
  const m = value as Partial<AudioManifest>;
  if (m.v !== 1 || typeof m.base !== 'string' || !m.scripts || !m.phrases || !m.voices) return null;
  if (typeof m.scripts !== 'object' || typeof m.phrases !== 'object' || typeof m.voices !== 'object') return null;
  if (/^[a-z]+:|^\/|\.\./i.test(m.base)) return null; // clips stay inside the app's own folder
  return m as AudioManifest;
}

/* ---------- lookups (pure) ---------- */

export function clipUrl(manifest: Pick<AudioManifest, 'base'>, file: string, root = ''): string {
  const base = manifest.base.endsWith('/') || manifest.base === '' ? manifest.base : `${manifest.base}/`;
  return `${root}${base}${file}`;
}

/** Root of the manifest's folder ("audio/") for building clip URLs. */
const ROOT = MANIFEST_PATH.slice(0, MANIFEST_PATH.lastIndexOf('/') + 1);

/** The recorded clips of a script, or null when this exact script was not recorded (or the entry is incomplete). */
export function findRecordedScript(manifest: AudioManifest | null, script: KeyScript): RecordedScript | null {
  if (!manifest) return null;
  const entry = manifest.scripts[scriptKey(script)];
  if (!entry || !Array.isArray(entry.clips)) return null;
  const narrated = typeof script.scenario === 'string' && script.scenario.trim().length > 0;
  const expected = script.script.length + (narrated ? 1 : 0);
  if (entry.clips.length !== expected || !entry.clips.every(isClip)) return null;
  const voices: Record<string, ManifestVoice> = {};
  for (const [speaker, voiceId] of Object.entries(entry.voices ?? {})) {
    const voice = manifest.voices[voiceId];
    if (voice) voices[speaker] = voice;
  }
  return { clips: entry.clips.map(([file, ms]) => ({ url: clipUrl(manifest, file, ROOT), ms })), voices };
}

/** The clips that say `text` sentence by sentence, or null unless every sentence was recorded. */
export function findRecordedPhrase(manifest: AudioManifest | null, text: string): RecordedClip[] | null {
  if (!manifest) return null;
  const sentences = phraseSentences(text);
  if (sentences.length === 0) return null;
  const clips: RecordedClip[] = [];
  for (const sentence of sentences) {
    const clip = manifest.phrases[phraseKey(sentence)];
    if (!isClip(clip)) return null;
    clips.push({ url: clipUrl(manifest, clip[0], ROOT), ms: clip[1] });
  }
  return clips;
}

/* ---------- loading (browser) ---------- */

let loaded: AudioManifest | null | undefined;
let loading: Promise<AudioManifest | null> | null = null;

/** True when this WebView can play the clips (Ogg Opus). */
export function canPlayRecordings(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.Audio !== 'function') return false;
    const probe = new window.Audio();
    return typeof probe.canPlayType === 'function' && probe.canPlayType('audio/ogg; codecs=opus') !== '';
  } catch {
    return false;
  }
}

/**
 * Fetch the manifest once (later calls share the answer). Resolves null when there are no recordings or this device
 * cannot play them. Never rejects.
 */
export function loadAudioManifest(): Promise<AudioManifest | null> {
  if (loaded !== undefined) return Promise.resolve(loaded);
  if (loading) return loading;
  loading = (async () => {
    let result: AudioManifest | null = null;
    try {
      if (canPlayRecordings() && typeof fetch === 'function') {
        const response = await fetch(MANIFEST_PATH, { cache: 'no-cache' });
        if (response.ok) result = parseManifest(await response.json());
      }
    } catch {
      result = null; // no file (a plain web build), offline, or not JSON
    }
    loaded = result;
    loading = null;
    return result;
  })();
  return loading;
}

/** The manifest if it has loaded already (undefined while still unknown; null at once where clips cannot play). */
export function getAudioManifestNow(): AudioManifest | null | undefined {
  if (loaded === undefined && !loading && !canPlayRecordings()) loaded = null;
  return loaded;
}

/** Tests only: forget the loaded manifest (or set one). */
export function resetAudioManifest(value?: AudioManifest | null): void {
  loaded = value;
  loading = null;
}
