import { describe, expect, it } from 'vitest';
import type { MistakeItem, VocabItem } from '@/content';
import colloJson from '@/content/data/vocab/collocations-verb-noun.json';
import adjJson from '@/content/data/vocab/collocations-adjective-noun.json';
import mistakesJson from '@/content/data/grammar/mistakes-2.json';
import { markExercise } from '@/engine/exercises';
import { chunkSentence, collocationRounds, MAX_TILES, sentenceRounds, splitCollocation, toHalves, type OrderExercise } from './builders';
import { norm } from './text';

const mistakes = (mistakesJson as { items: MistakeItem[] }).items;
const collocations = [...(colloJson as { items: VocabItem[] }).items, ...(adjJson as { items: VocabItem[] }).items];

describe('chunkSentence', () => {
  it('keeps short sentences as words and groups long ones into at most nine tiles', () => {
    expect(chunkSentence('I have two sisters.')).toEqual(['I', 'have', 'two', 'sisters.']);
    const long = 'The number of students who study abroad has risen sharply over the last ten years.';
    const tiles = chunkSentence(long);
    expect(tiles).not.toBeNull();
    expect(tiles?.length).toBeLessThanOrEqual(MAX_TILES);
    expect(tiles?.join(' ')).toBe(long);
    expect(chunkSentence('Too short.')).toBeNull();
  });
});

describe('sentenceRounds', () => {
  const orders: OrderExercise[] = [
    { kind: 'order', id: 'o1', tokens: ['She', 'has', 'lived', 'here'], explanation: 'x' },
    { kind: 'order', id: 'o2', tokens: ['They', 'were', 'late', 'again'], explanation: 'y' },
  ];
  it('mixes both sources and every round is markable by the engine', () => {
    const rounds = sentenceRounds(orders, mistakes, 8, 'x');
    expect(rounds).toHaveLength(8);
    expect(rounds.filter((r) => r.id.startsWith('mistake-')).length).toBeGreaterThanOrEqual(4);
    for (const r of rounds) {
      expect(r.tokens.length).toBeGreaterThanOrEqual(3);
      expect(r.tokens.length).toBeLessThanOrEqual(12);
      expect(markExercise(r, r.tokens)).toBe(true);
    }
  });
  it('works with only one source and with none', () => {
    expect(sentenceRounds([], mistakes, 5, 1)).toHaveLength(5);
    expect(sentenceRounds(orders, [], 5, 1)).toHaveLength(2);
    expect(sentenceRounds([], [], 5, 1)).toEqual([]);
  });
  it('skips repeated sentences without coming up short', () => {
    const dupes: OrderExercise[] = [
      ...orders,
      { kind: 'order', id: 'o3', tokens: ['She', 'has', 'lived', 'here'], explanation: 'dup' },
      { kind: 'order', id: 'o4', tokens: ['We', 'can', 'start', 'now'], explanation: 'z' },
    ];
    const rounds = sentenceRounds(dupes, [], 3, 'd');
    expect(rounds).toHaveLength(3);
    expect(new Set(rounds.map((r) => norm(r.tokens.join(' ')))).size).toBe(3);
  });
});

describe('collocations', () => {
  it('splits into two halves', () => {
    expect(splitCollocation('heavy traffic')).toEqual(['heavy', 'traffic']);
    expect(splitCollocation('pose a threat')).toEqual(['pose', 'a threat']);
    expect(splitCollocation('in recent decades of')).toEqual(['in recent', 'decades of']);
    expect(splitCollocation('alone')).toBeNull();
  });

  it('builds boards with one solution each', () => {
    const halves = toHalves(collocations);
    expect(halves.length).toBeGreaterThan(80);
    const known = new Set(halves.map((h) => norm(`${h.left} ${h.right}`)));
    const rounds = collocationRounds(halves, 10, 4, 'c');
    expect(rounds).toHaveLength(10);
    const used = new Set<string>();
    for (const board of rounds) {
      expect(board).toHaveLength(4);
      expect(new Set(board.map((b) => norm(b.left))).size).toBe(4);
      expect(new Set(board.map((b) => norm(b.right))).size).toBe(4);
      for (const a of board) for (const b of board) if (a !== b) expect(known.has(norm(`${a.left} ${b.right}`))).toBe(false);
      for (const b of board) {
        expect(used.has(b.id)).toBe(false);
        used.add(b.id);
      }
    }
  });

  it('stops when the pool runs out', () => {
    const halves = toHalves(collocations).slice(0, 6);
    expect(collocationRounds(halves, 5, 4, 1).length).toBeLessThanOrEqual(1);
  });
});
