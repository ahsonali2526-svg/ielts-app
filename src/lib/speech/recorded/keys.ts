/**
 * Keys that tie a recording made at build time (scripts/audio) to the content it was made from. The build and the
 * app both call these, so a script or a sentence finds its clips only while its words are exactly the same: change
 * one word and the app quietly reads it with the device's voices until the next build records it again.
 * Pure functions, no browser APIs (the generator runs them under Node).
 */

/** Bumped when the key recipe changes, so old manifests stop matching. */
export const KEY_VERSION = 'k1';

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;

function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** FNV-1a, 64 bits, over the UTF-8 bytes of `text`: 16 lower-case hex digits. */
export function hash64(text: string): string {
  let h = FNV_OFFSET;
  for (const byte of utf8(text)) {
    h ^= BigInt(byte);
    h = (h * FNV_PRIME) & MASK_64;
  }
  return h.toString(16).padStart(16, '0');
}

/** Spaces of any kind become one space; ends trimmed. */
export function tidySpaces(text: string): string {
  return String(text ?? '')
    .replace(/[\s  -​  　]+/g, ' ')
    .trim();
}

export interface KeySpeaker {
  id: string;
  gender?: string;
  accent?: string;
}

export interface KeyScript {
  scenario?: string | null;
  speakers: readonly KeySpeaker[];
  script: readonly { speaker: string; text: string }[];
}

const SEP = '\u001f';
const ROW = '\u001e';

/** The key of a whole listening script: narrator line, who speaks (with accent and gender) and every turn. */
export function scriptKey({ scenario, speakers, script }: KeyScript): string {
  const parts: string[] = [KEY_VERSION, 'script', tidySpaces(scenario ?? '')];
  for (const s of speakers) parts.push([s.id, s.gender ?? '', s.accent ?? ''].join(SEP));
  parts.push('turns');
  for (const t of script) parts.push([t.speaker, tidySpaces(t.text)].join(SEP));
  return hash64(parts.join(ROW));
}

/** The key of one spoken sentence (examiner lines, sound checks). */
export function phraseKey(sentence: string): string {
  return hash64([KEY_VERSION, 'phrase', tidySpaces(sentence)].join(ROW));
}

const CLOSERS = new Set(['"', "'", '”', '’', ')', ']']);
const STARTS = /["'“‘(\p{Lu}\p{N}]/u;

/**
 * A line split into sentences, the unit phrase clips are recorded in: "Good morning. My name is Nimbus." gives two.
 * A sentence ends at . ! or ? (and any closing quote) followed by a space and a capital, digit or opening quote.
 */
export function phraseSentences(text: string): string[] {
  const t = tidySpaces(text);
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < t.length; i += 1) {
    const c = t.charAt(i);
    if (c !== '.' && c !== '!' && c !== '?') continue;
    let j = i + 1;
    while (j < t.length && CLOSERS.has(t.charAt(j))) j += 1;
    if (t.charAt(j) === ' ' && STARTS.test(t.charAt(j + 1))) {
      const piece = t.slice(start, j).trim();
      if (piece) out.push(piece);
      start = j + 1;
      i = j;
    }
  }
  const last = t.slice(start).trim();
  if (last) out.push(last);
  return out;
}
