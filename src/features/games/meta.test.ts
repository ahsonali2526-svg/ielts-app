import { describe, expect, it } from 'vitest';
import { EMPTY_MANIFEST } from '@/content/manifest';
import { hasContent } from './content';
import { GAME_IDS, GAMES, gameById, isGameId } from './meta';
import { PLAYERS } from './players';

describe('games catalogue', () => {
  it('has one entry and one player per id, with three rules each', () => {
    expect(GAMES.map((g) => g.id)).toEqual([...GAME_IDS]);
    for (const g of GAMES) {
      expect(PLAYERS[g.id]).toBeDefined();
      expect(g.rules).toHaveLength(3);
      expect(`${g.title} ${g.blurb} ${g.rules.join(' ')}`).not.toMatch(/—|\bsimply\b|\bjust\b/i);
    }
    expect(gameById('nope')).toBeUndefined();
    expect(isGameId('error-hunt')).toBe(true);
  });
  it('reports every game as unplayable on an empty bank and playable on the real one', () => {
    for (const g of GAMES) {
      expect(hasContent(g.needs, EMPTY_MANIFEST)).toBe(false);
      expect(hasContent(g.needs)).toBe(true);
    }
  });
});
