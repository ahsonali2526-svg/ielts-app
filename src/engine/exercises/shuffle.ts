/**
 * Deterministic orders for word tiles and match columns. The same seed always gives the same order, and a
 * shuffle never hands the learner the answer (the correct sentence, or every right item beside its partner).
 */
import { hashString, shuffle, type Seed } from '@/lib/random';

const seedFor = (seed: Seed | undefined, salt: string): Seed =>
  typeof seed === 'function' ? seed : hashString(`${String(seed ?? '')}|${salt}`);

/**
 * A shuffled order (indices into `tokens`) whose words never read as the correct sentence, so a learner cannot
 * win by tapping the tiles left to right. Repeated words ("the ... the") are compared as text.
 */
export function tileOrder(tokens: readonly string[], seed?: Seed): number[] {
  const n = tokens.length;
  const identity = tokens.map((_, i) => i);
  if (n < 2) return identity;
  const correct = tokens.join('\u0000');
  const reads = (order: readonly number[]) => order.map((i) => tokens[i] ?? '').join('\u0000');
  if (tokens.every((t) => t === tokens[0])) return identity; // nothing can look different
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const order = shuffle(identity, seedFor(seed, `tiles:${attempt}:${tokens.join(' ')}`));
    if (reads(order) !== correct) return order;
  }
  // Rotating by one always changes the reading when at least two tokens differ.
  for (let k = 1; k < n; k += 1) {
    const order = identity.map((i) => (i + k) % n);
    if (reads(order) !== correct) return order;
  }
  return identity;
}

/**
 * A shuffled order for the right-hand column of a match exercise. It avoids leaving partners side by side
 * (ideally none, never all of them), so the columns never start out solved.
 */
export function columnOrder(rights: readonly string[], seed?: Seed): number[] {
  const n = rights.length;
  const identity = rights.map((_, i) => i);
  if (n < 2) return identity;
  const beside = (order: readonly number[]) => order.reduce((sum, r, i) => sum + (rights[r] === rights[i] ? 1 : 0), 0);
  let best = identity;
  let bestBeside = n;
  for (let attempt = 0; attempt < 12 && bestBeside > 0; attempt += 1) {
    const order = shuffle(identity, seedFor(seed, `column:${attempt}:${rights.join('|')}`));
    const count = beside(order);
    if (count < bestBeside) {
      best = order;
      bestBeside = count;
    }
  }
  if (bestBeside < n) return best;
  // Every shuffle left the column solved (tiny or repetitive lists): a rotation, if that helps.
  const rotated = identity.map((i) => (i + 1) % n);
  return beside(rotated) < n ? rotated : identity;
}
