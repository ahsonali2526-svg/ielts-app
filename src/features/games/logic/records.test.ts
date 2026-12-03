import { describe, expect, it } from 'vitest';
import { gameRecord, gamesPlayed } from './records';

describe('gameRecord', () => {
  const attempts = [
    { kind: 'game', refId: 'word-match', at: 300, detail: { score: 900, stars: 2 } },
    { kind: 'game', refId: 'word-match', at: 200, detail: { score: 1200, stars: 3 } },
    { kind: 'game', refId: 'word-match', at: 100 },
    { kind: 'game', refId: 'error-hunt', at: 400, detail: { score: 5000 } },
    { kind: 'reading', refId: 'word-match', at: 500 },
  ];
  it('reads best score, stars, plays and last time for one game', () => {
    const r = gameRecord('word-match', attempts, { 'game/word-match': { pct: 0.8, at: 300, count: 5 } });
    expect(r).toEqual({ pct: 0.8, plays: 5, bestScore: 1200, bestStars: 3, lastAt: 300 });
  });
  it('is empty for a game never played, and ignores bad detail values', () => {
    expect(gameRecord('spelling-bee', attempts, {})).toEqual({ pct: null, plays: 0, bestScore: null, bestStars: 0, lastAt: null });
    expect(gameRecord('x', [{ kind: 'game', refId: 'x', at: 1, detail: { score: 'lots', stars: Number.NaN } }], {}).bestScore).toBeNull();
  });
  it('counts game rounds only', () => {
    expect(gamesPlayed(attempts)).toBe(4);
  });
});
