/** Small text helpers shared by the game builders. Pure. */

/** Comparison key: lower case, curly quotes straightened, spaces collapsed, edge punctuation trimmed. */
export function norm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,!?;:"]+|[\s.,!?;:"]+$/g, '')
    .trim();
}

/** A single word of plain letters (no spaces, hyphens or apostrophes), lower case. */
export function isPlainWord(text: string, min = 1, max = 99): boolean {
  return /^[a-z]+$/i.test(text) && text.length >= min && text.length <= max;
}

/** Removes the term itself (and simple inflections) from a clue, so a definition never gives the answer away. */
export function hideWord(clue: string, word: string): string {
  if (word.length < 3) return clue;
  const stem = word.toLowerCase().replace(/(e|y|s)$/, '');
  if (stem.length < 3) return clue;
  const re = new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*\\b`, 'gi');
  return clue.replace(re, '____');
}

/** Distinct values by a key, first occurrence wins. */
export function uniqueBy<T>(list: readonly T[], keyOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of list) {
    const k = keyOf(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}
