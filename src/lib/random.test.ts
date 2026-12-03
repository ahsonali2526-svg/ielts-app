import { describe, expect, it } from 'vitest';
import { dailySeed, hashString, mulberry32, pick, randomInt, rngFrom, sample, shuffle, uid } from './random';

describe('mulberry32', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const seqA = [a(), a(), a(), a()];
    expect(seqA).toEqual([b(), b(), b(), b()]);
    expect(seqA).not.toEqual([c(), c(), c(), c()]);
  });

  it('stays inside [0, 1) and is roughly uniform', () => {
    const rng = mulberry32(7);
    let sum = 0;
    for (let i = 0; i < 5000; i += 1) {
      const x = rng();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      sum += x;
    }
    expect(sum / 5000).toBeGreaterThan(0.47);
    expect(sum / 5000).toBeLessThan(0.53);
  });
});

describe('hashString and dailySeed', () => {
  it('hashes to stable unsigned 32-bit integers', () => {
    expect(hashString('')).toBe(0x811c9dc5);
    expect(hashString('cloud nine')).toBe(hashString('cloud nine'));
    expect(hashString('cloud nine')).not.toBe(hashString('cloud nin'));
    expect(Number.isInteger(hashString('abc'))).toBe(true);
    expect(hashString('abc')).toBeGreaterThanOrEqual(0);
    expect(hashString('abc')).toBeLessThan(2 ** 32);
  });

  it('gives one seed per day and salt', () => {
    expect(dailySeed('2026-11-27')).toBe(dailySeed('2026-11-27'));
    expect(dailySeed('2026-11-27')).not.toBe(dailySeed('2026-11-28'));
    expect(dailySeed('2026-11-27', 'quests')).not.toBe(dailySeed('2026-11-27', 'games'));
  });
});

describe('shuffle, sample, pick', () => {
  const list = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it('shuffles deterministically without touching the input', () => {
    const copy = list.slice();
    const first = shuffle(list, 123);
    expect(first).toEqual(shuffle(list, 123));
    expect(list).toEqual(copy);
    expect(first.slice().sort((a, b) => a - b)).toEqual(copy);
    expect(first).not.toEqual(copy);
    expect(shuffle(list, 'seed-a')).toEqual(shuffle(list, 'seed-a'));
    expect(shuffle(list, 'seed-a')).not.toEqual(shuffle(list, 'seed-b'));
  });

  it('copes with empty and single lists', () => {
    expect(shuffle([], 1)).toEqual([]);
    expect(shuffle(['only'], 1)).toEqual(['only']);
  });

  it('samples n distinct items', () => {
    const three = sample(list, 3, 9);
    expect(three).toHaveLength(3);
    expect(new Set(three).size).toBe(3);
    expect(three).toEqual(sample(list, 3, 9));
    expect(sample(list, 99, 9)).toHaveLength(list.length);
    expect(sample(list, 0, 9)).toEqual([]);
  });

  it('picks one item, or undefined from nothing', () => {
    expect(list).toContain(pick(list, 5));
    expect(pick(list, 5)).toBe(pick(list, 5));
    expect(pick([], 5)).toBeUndefined();
  });

  it('still works with no seed', () => {
    expect(shuffle(list)).toHaveLength(list.length);
    expect(list).toContain(pick(list));
  });
});

describe('rngFrom, randomInt, uid', () => {
  it('builds a generator from any kind of seed', () => {
    expect(rngFrom(5)()).toBe(mulberry32(5)());
    expect(rngFrom('abc')()).toBe(mulberry32(hashString('abc'))());
    const existing = mulberry32(1);
    expect(rngFrom(existing)).toBe(existing);
  });

  it('draws integers inside the range, ends included', () => {
    const rng = mulberry32(11);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i += 1) seen.add(randomInt(rng, 1, 6));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(randomInt(rng, 4, 4)).toBe(4);
  });

  it('makes unique ids', () => {
    const ids = new Set(Array.from({ length: 500 }, () => uid('a')));
    expect(ids.size).toBe(500);
    expect([...ids][0]?.startsWith('a')).toBe(true);
  });
});
