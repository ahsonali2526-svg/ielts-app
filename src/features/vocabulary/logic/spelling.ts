/**
 * Spelling bee: forgiving about case and spacing, strict about letters, with a letter-by-letter comparison so the
 * feedback can show exactly where a spelling went wrong. Pure.
 */
import type { SpellingItem } from '@/content';
import { shuffle, type Seed } from '@/lib/random';

/** Lower case, straight apostrophes, one kind of hyphen, single inner spaces, trimmed. */
export function normaliseSpelling(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[‐-–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Levenshtein distance (insert, delete, substitute all cost 1). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

export interface SpellingCheck {
  ok: boolean;
  /** Wrong, but only one letter off: worth a "So close!". */
  close: boolean;
  empty: boolean;
  distance: number;
}

export function checkSpelling(given: string, word: string): SpellingCheck {
  const a = normaliseSpelling(given);
  const b = normaliseSpelling(word);
  if (!a) return { ok: false, close: false, empty: true, distance: b.length };
  const distance = editDistance(a, b);
  return { ok: distance === 0, close: distance === 1, empty: false, distance };
}

export interface Letter {
  ch: string;
  /** False when this letter is where the spellings differ. */
  ok: boolean;
}

/**
 * Line the learner's spelling up against the right one. `target` marks the letters of the right spelling that the
 * learner missed or changed; `given` marks the learner's extra or changed letters. Comparison ignores case.
 */
export function alignSpelling(given: string, word: string): { target: Letter[]; given: Letter[] } {
  const a = [...given.trim()];
  const b = [...word.trim()];
  const lower = (c: string | undefined) => (c ?? '').toLowerCase();
  // Full DP table so the path can be traced back.
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  const at = (i: number, j: number) => d[i]?.[j] ?? 0;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = lower(a[i - 1]) === lower(b[j - 1]) ? 0 : 1;
      const row = d[i];
      if (row) row[j] = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
    }
  }
  const target: Letter[] = [];
  const out: Letter[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    const same = i > 0 && j > 0 && lower(a[i - 1]) === lower(b[j - 1]);
    if (i > 0 && j > 0 && at(i, j) === at(i - 1, j - 1) + (same ? 0 : 1)) {
      out.unshift({ ch: a[i - 1] ?? '', ok: same });
      target.unshift({ ch: b[j - 1] ?? '', ok: same });
      i -= 1;
      j -= 1;
    } else if (j > 0 && at(i, j) === at(i, j - 1) + 1) {
      target.unshift({ ch: b[j - 1] ?? '', ok: false });
      j -= 1;
    } else {
      out.unshift({ ch: a[i - 1] ?? '', ok: false });
      i -= 1;
    }
  }
  return { target, given: out };
}

/**
 * A round of words: the ones the learner got wrong before come first (up to half the round), the rest is a seeded
 * random pick, so every round mixes old mistakes with new words.
 */
export function spellingRound(items: readonly SpellingItem[], missed: ReadonlySet<string>, seed: Seed, size = 10): SpellingItem[] {
  const n = Math.max(0, Math.floor(size));
  const again = shuffle(items.filter((i) => missed.has(i.id)), `${String(seed)}|missed`).slice(0, Math.ceil(n / 2));
  const taken = new Set(again.map((i) => i.id));
  const fresh = shuffle(items.filter((i) => !taken.has(i.id)), seed).slice(0, n - again.length);
  return shuffle([...again, ...fresh], `${String(seed)}|mix`);
}

/** The example with the word hidden ("I ____ a lot"), or null when the exact word is not in it. */
export function hideWord(example: string, word: string): string | null {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return null;
  const re = new RegExp(`(^|[^\\p{L}])${escaped}(?![\\p{L}])`, 'iu');
  const m = re.exec(example);
  if (!m) return null;
  const start = m.index + (m[1]?.length ?? 0);
  return `${example.slice(0, start)}____${example.slice(start + word.trim().length)}`;
}

/** Mistakes-log key of a spelling word, the same in both modes (`vocabulary/spelling#spelling-<id>`). */
export const spellingMistakeKey = (itemId: string) => `vocabulary/spelling#spelling-${itemId}`;

const MISTAKE_PREFIX = 'vocabulary/spelling#spelling-';

/** Ids of spelling words with an open (unfixed) mistake: they come back first in the next round. */
export function missedSpellingIds(mistakes: readonly { key: string; resolved: boolean }[]): Set<string> {
  const out = new Set<string>();
  for (const m of mistakes) if (!m.resolved && m.key.startsWith(MISTAKE_PREFIX)) out.add(m.key.slice(MISTAKE_PREFIX.length));
  return out;
}
