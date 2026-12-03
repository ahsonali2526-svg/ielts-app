/**
 * Seeded randomness. The same seed always gives the same result, which is what makes "today's quests", shuffled
 * question orders that survive a reload, and snapshot-stable tests possible. Leave the seed out for a fresh order.
 */

export type Rng = () => number;
export type Seed = number | string | Rng;

/** mulberry32: a tiny, fast 32-bit generator with good statistical quality. Returns floats in [0, 1). */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of a string as an unsigned 32-bit integer. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A generator from a number, a string, an existing generator, or (no seed) the clock and Math.random. */
export function rngFrom(seed?: Seed): Rng {
  if (typeof seed === 'function') return seed;
  if (typeof seed === 'string') return mulberry32(hashString(seed));
  if (typeof seed === 'number' && Number.isFinite(seed)) return mulberry32(seed);
  return mulberry32(Math.floor(Math.random() * 4294967296));
}

/** Integer in [min, max], both included. */
export function randomInt(rng: Rng, min: number, max: number): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  return lo + Math.floor(rng() * (hi - lo + 1));
}

/** Fisher-Yates shuffle into a new array; the input is left untouched. */
export function shuffle<T>(list: readonly T[], seed?: Seed): T[] {
  const rng = rngFrom(seed);
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/** Up to `n` different items in random order. */
export function sample<T>(list: readonly T[], n: number, seed?: Seed): T[] {
  return shuffle(list, seed).slice(0, Math.max(0, Math.floor(n)));
}

/** One random item, or `undefined` for an empty list. */
export function pick<T>(list: readonly T[], seed?: Seed): T | undefined {
  if (list.length === 0) return undefined;
  return list[Math.floor(rngFrom(seed)() * list.length)];
}

/** Seed for "the same thing all day": depends on the day key and an optional salt (e.g. "quests", a deck id). */
export function dailySeed(dayKey: string, salt = ''): number {
  return hashString(`${dayKey}|${salt}`);
}

let counter = 0;

/** Unique id for attempts and similar records (not seeded: uniqueness matters here, not repeatability). */
export function uid(prefix = ''): string {
  counter = (counter + 1) % 1_679_616;
  const time = Date.now().toString(36);
  const noise = Math.floor(Math.random() * 1_679_616).toString(36).padStart(4, '0');
  return `${prefix}${time}${counter.toString(36).padStart(4, '0')}${noise}`;
}
