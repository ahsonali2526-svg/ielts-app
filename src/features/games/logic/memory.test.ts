import { describe, expect, it } from 'vitest';
import { buildBoard, flip, isSolved, memoryAccuracy, settle, startMemory, type PairSource } from './memory';

const src: PairSource[] = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, term: `word${i}`, definition: `meaning ${i}` }));

describe('buildBoard', () => {
  it('makes two cards per pair, one of each face, shuffled and seeded', () => {
    const board = buildBoard(src, 6, 'seed');
    expect(board).toHaveLength(12);
    const pairs = new Set(board.map((c) => c.pairId));
    expect(pairs.size).toBe(6);
    for (const p of pairs) expect(board.filter((c) => c.pairId === p).map((c) => c.face).sort()).toEqual(['definition', 'term']);
    expect(buildBoard(src, 6, 'seed')).toEqual(board);
    expect(buildBoard(src, 6, 'other')).not.toEqual(board);
  });

  it('drops duplicate terms and definitions and copes with a short source', () => {
    const dupes = [...src.slice(0, 2), { id: 'x', term: 'WORD0', definition: 'other' }, { id: 'y', term: 'fresh', definition: 'meaning 1' }];
    expect(buildBoard(dupes, 8, 1)).toHaveLength(4);
    expect(buildBoard([], 6, 1)).toEqual([]);
  });
});

describe('flip', () => {
  const board = buildBoard(src, 3, 'b');
  const indexOf = (pairId: string, face: 'term' | 'definition') => board.findIndex((c) => c.pairId === pairId && c.face === face);
  const first = board[0];
  if (!first) throw new Error('empty board');

  it('matches a term with its definition', () => {
    let s = startMemory(board);
    let r = flip(s, indexOf(first.pairId, 'term'));
    expect(r.outcome).toBe('opened');
    r = flip(r.state, indexOf(first.pairId, 'definition'));
    expect(r.outcome).toBe('match');
    s = r.state;
    expect(s.matched).toEqual([first.pairId]);
    expect(s.moves).toBe(1);
    // A matched card cannot be flipped again.
    expect(flip(s, indexOf(first.pairId, 'term')).outcome).toBe('ignored');
  });

  it('a mismatch stays open until settled, and a third tap hides it at once', () => {
    const other = board.find((c) => c.pairId !== first.pairId);
    if (!other) throw new Error('no other');
    let r = flip(startMemory(board), indexOf(first.pairId, 'term'));
    r = flip(r.state, indexOf(other.pairId, other.face));
    expect(r.outcome).toBe('mismatch');
    expect(r.state.open).toHaveLength(2);
    expect(settle(r.state).open).toEqual([]);
    const third = flip(r.state, indexOf(first.pairId, 'definition'));
    expect(third.outcome).toBe('opened');
    expect(third.state.open).toEqual([indexOf(first.pairId, 'definition')]);
  });

  it('ignores the same card twice and out-of-range indexes', () => {
    const r = flip(startMemory(board), 0);
    expect(flip(r.state, 0).outcome).toBe('ignored');
    expect(flip(r.state, 99).outcome).toBe('ignored');
  });

  it('is solved when every pair is found', () => {
    let s = startMemory(board);
    for (const pairId of new Set(board.map((c) => c.pairId))) {
      s = flip(s, indexOf(pairId, 'term')).state;
      s = flip(s, indexOf(pairId, 'definition')).state;
    }
    expect(isSolved(s)).toBe(true);
    expect(isSolved(startMemory([]))).toBe(false);
  });
});

describe('memoryAccuracy', () => {
  it('rates a near-perfect run as 100% and many flips lower', () => {
    expect(memoryAccuracy(6, 9)).toBe(1);
    expect(memoryAccuracy(6, 20)).toBeCloseTo(0.48);
    expect(memoryAccuracy(0, 5)).toBe(0);
  });
});
