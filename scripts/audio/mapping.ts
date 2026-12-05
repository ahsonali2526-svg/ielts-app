/**
 * Which recorded voice reads which speaker (pure, so it is unit-tested): same gender always, the script's accent
 * where a free voice for it exists, otherwise the nearest one (fallback chain in voices.json, British last), and
 * never one voice for two speakers of the same script. The starting voice in each pool turns with the script's id,
 * so the bank uses every voice rather than the same two again and again.
 */
import { hash64 } from '../../src/lib/speech/recorded/keys';

export interface CatalogueVoice {
  model: string;
  speaker?: string;
  accent: string;
  gender: 'female' | 'male';
}

export interface CatalogueModel {
  path: string;
  licence: string;
  cardMustContain: string;
}

export interface Catalogue {
  source: string;
  models: Record<string, CatalogueModel>;
  voices: Record<string, CatalogueVoice>;
  narrators: string[];
  examiner: string;
  fallback: Record<string, string[]>;
}

export interface MapSpeaker {
  id: string;
  gender?: string;
  accent?: string;
}

/** Voices of one accent and gender, in catalogue order. */
export function pool(catalogue: Catalogue, accent: string, gender: string): string[] {
  return Object.entries(catalogue.voices)
    .filter(([, v]) => v.accent === accent && v.gender === gender)
    .map(([id]) => id);
}

function rotate<T>(list: readonly T[], by: number): T[] {
  if (list.length === 0) return [];
  const k = ((by % list.length) + list.length) % list.length;
  return [...list.slice(k), ...list.slice(0, k)];
}

/** A stable number from a string (for the pool rotation). */
function spin(seed: string): number {
  return parseInt(hash64(seed).slice(0, 8), 16);
}

/**
 * Speaker id -> voice id for one script, plus `narrator` when `withNarrator`. Throws only when the catalogue has no
 * voice of a gender at all (a broken catalogue, caught by the tests).
 */
export function assignScriptVoices(catalogue: Catalogue, scriptId: string, speakers: readonly MapSpeaker[], withNarrator: boolean): Record<string, string> {
  const used = new Set<string>();
  const out: Record<string, string> = {};
  speakers.forEach((speaker, index) => {
    if (out[speaker.id]) return;
    const gender = speaker.gender === 'male' ? 'male' : 'female';
    const accent = speaker.accent && catalogue.fallback[speaker.accent] ? speaker.accent : 'british';
    const accents = [accent, ...(catalogue.fallback[accent] ?? []), 'british'];
    let chosen: string | undefined;
    for (const a of accents) {
      const candidates = rotate(pool(catalogue, a, gender), spin(`${scriptId}|${a}|${gender}|${index}`));
      chosen = candidates.find((id) => !used.has(id));
      if (chosen) break;
    }
    // Every pool of this gender is used up (more speakers than voices): any unused voice of the gender.
    chosen ??= Object.keys(catalogue.voices).find((id) => catalogue.voices[id]?.gender === gender && !used.has(id));
    if (!chosen) throw new Error(`No ${gender} voice left for speaker ${speaker.id} of ${scriptId}`);
    used.add(chosen);
    out[speaker.id] = chosen;
  });
  if (withNarrator) {
    const narrator = catalogue.narrators.find((id) => !used.has(id)) ?? catalogue.narrators[0];
    if (!narrator) throw new Error('The catalogue names no narrator voice');
    out.narrator = narrator;
  }
  return out;
}
