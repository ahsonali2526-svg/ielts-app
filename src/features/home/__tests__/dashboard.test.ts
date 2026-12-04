import { describe, expect, it } from 'vitest';
import { attemptScore, dailyChallengeStatus, exploreLines, greetingFor, heroBand, heroMessage, insideNumbers, skillCards, skillOf, skyVariantFor, testCountdown, tipOfDay, wordAt, wordOfDayRef } from '../logic/dashboard';
import { EMPTY_BANDS, makeBank, makeCtx } from './fixtures';

describe('skillCards', () => {
  it('shows six cards with invitations for a new learner', () => {
    const cards = skillCards(makeCtx());
    expect(cards.map((c) => c.skill)).toEqual(['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar']);
    expect(cards[0]?.status).toBe('2 parts to try');
    expect(cards[1]?.status).toBe('2 passages to try');
    expect(cards[4]?.status).toBe('5 words to learn');
    expect(cards.every((c) => c.band === null)).toBe(true);
  });

  it('reflects progress and bands', () => {
    const ctx = makeCtx({
      done: { 'reading/ac-t01-p1': 1, 'writing/t2-education-1': 1, 'grammar/inversion': 1 },
      srs: { total: 4, learned: 1, due: 0, decks: new Set() },
      bands: { ...EMPTY_BANDS, reading: 6.5 },
    });
    const [, reading, writing, , vocab, grammar] = skillCards(ctx);
    expect(reading?.status).toBe('1 of 2 passages done');
    expect(reading?.band).toBe(6.5);
    expect(writing?.status).toBe('1 task written');
    expect(vocab?.status).toBe('1 word learned');
    expect(grammar?.value).toBe(1);
  });

  it('copes with an empty bank', () => {
    const bank = makeBank({ listening: [], counts: {}, vocabDecks: [] });
    const cards = skillCards(makeCtx({ bank }));
    expect(cards[0]?.status).toBe('New material on the way');
    expect(cards[0]?.max).toBe(0);
    expect(cards[4]?.status).toBe('New material on the way');
  });
});

describe('exploreLines', () => {
  it('counts mock tests for the module and articles read', () => {
    const lines = exploreLines(makeCtx({ done: { 'guide/overview-format': 1 } }));
    expect(lines.mock).toBe('1 full timed test');
    expect(lines.guide).toBe('1 of 2 articles read');
  });
});

describe('insideNumbers', () => {
  it('keeps known positive counts in order', () => {
    const out = insideNumbers({ articles: 9, questions: 1200, modelAnswers: 0, junk: 4 });
    expect(out.map((o) => o.key)).toEqual(['questions', 'articles']);
    expect(insideNumbers({})).toEqual([]);
  });
});

describe('word and tip of the day', () => {
  it('is deterministic by day and in range', () => {
    const decks = makeBank().vocabDecks;
    const a = wordOfDayRef(decks, '2026-11-28');
    expect(a).toEqual(wordOfDayRef(decks, '2026-11-28'));
    expect(a).not.toBeNull();
    if (a) {
      const deck = decks.find((d) => d.id === a.deckId);
      expect(deck).toBeDefined();
      expect(a.index).toBeLessThan(deck?.count ?? 0);
    }
    const days = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(wordOfDayRef(decks, `2026-01-${String(i + 1).padStart(2, '0')}`))));
    expect(days.size).toBeGreaterThan(1);
    expect(wordOfDayRef([], '2026-11-28')).toBeNull();
  });

  it('tipOfDay steps through with an offset', () => {
    const items = ['a', 'b', 'c'];
    const first = tipOfDay(items, '2026-11-28');
    const second = tipOfDay(items, '2026-11-28', 1);
    expect(items).toContain(first);
    expect(second).not.toBe(first);
    expect(tipOfDay(items, '2026-11-28', 3)).toBe(first);
    expect(tipOfDay([], '2026-11-28')).toBeUndefined();
  });
});

describe('time of day', () => {
  it('greets by hour', () => {
    expect(greetingFor(7)).toBe('Good morning');
    expect(greetingFor(13)).toBe('Good afternoon');
    expect(greetingFor(20)).toBe('Good evening');
    expect(greetingFor(2)).toBe('Hello');
  });
  it('picks the sky', () => {
    expect(skyVariantFor(12, true)).toBe('night');
    expect(skyVariantFor(12, false)).toBe('day');
    expect(skyVariantFor(7, false)).toBe('dawn');
    expect(skyVariantFor(19, false)).toBe('dawn');
  });
  it('counts down to the test', () => {
    expect(testCountdown(null)).toBeNull();
    expect(testCountdown(-2)).toBeNull();
    expect(testCountdown(0)).toMatch(/test day/);
    expect(testCountdown(1)).toBe('Your test is tomorrow');
    expect(testCountdown(49)).toBe('49 days to your test');
  });
  it('chooses a hero message and mood', () => {
    const base = { isNew: false, goalDone: false, streak: 0, doneToday: false, atRisk: false };
    expect(heroMessage({ ...base, isNew: true }).mood).toBe('wave');
    expect(heroMessage({ ...base, goalDone: true, streak: 3 }).text).toMatch(/3 days in a row/);
    expect(heroMessage({ ...base, atRisk: true, streak: 4 }).mood).toBe('think');
    expect(heroMessage(base).mood).toBe('happy');
  });
});

describe('bands and scores', () => {
  it('heroBand uses overall, else the mean of known skills', () => {
    expect(heroBand(EMPTY_BANDS).band).toBeNull();
    expect(heroBand({ ...EMPTY_BANDS, reading: 6, listening: 6.5 })).toEqual({ band: 6.5, label: 'Estimate from 2 skills', skills: 2, fromPlacement: 0 });
    expect(heroBand({ listening: 7, reading: 7, writing: 6, speaking: 6, overall: 6.5 }).label).toBe('Estimated overall');
  });
  it('attemptScore formats marked, banded and unscored attempts', () => {
    expect(attemptScore({ correct: 11, total: 13 })).toEqual({ text: '11/13', pct: 85, band: null });
    expect(attemptScore({ band: 6.5 })).toEqual({ text: 'Band 6.5', pct: null, band: 6.5 });
    expect(attemptScore({}).text).toBe('');
  });
  it('skillOf maps kinds to art scopes', () => {
    expect(skillOf('game')).toBe('games');
    expect(skillOf('any')).toBe('brand');
    expect(skillOf(null)).toBe('brand');
    expect(skillOf('reading')).toBe('reading');
  });
});

describe('wordAt', () => {
  it('returns undefined for an empty deck instead of indexing with NaN', () => {
    expect(wordAt([], 5)).toBeUndefined();
  });
  it('wraps when the deck is shorter than the manifest promised', () => {
    expect(wordAt(['a', 'b', 'c'], 7)).toBe('b');
    expect(wordAt(['a', 'b', 'c'], 0)).toBe('a');
  });
  it('copes with odd indexes', () => {
    expect(wordAt(['a', 'b'], -1)).toBe('b');
    expect(wordAt(['a', 'b'], Number.NaN)).toBeUndefined();
  });
});

describe('dailyChallengeStatus', () => {
  const dayOf = (ts: number) => `2026-12-0${ts}`;
  const go = (day: number, over: Partial<{ mode: string; correct: number; total: number; refId: string }> = {}) => ({ kind: 'game' as const, refId: 'daily-challenge', at: day, correct: 7, total: 10, ...over });

  it('reports today\'s scored go and the run of days', () => {
    const status = dailyChallengeStatus([go(4, { correct: 8 }), go(3), go(2), go(1, { refId: 'word-scramble' })], '2026-12-04', dayOf);
    expect(status).toEqual({ result: { correct: 8, total: 10 }, streak: 3 });
  });

  it('ignores practice replays, and keeps yesterday\'s run open', () => {
    const status = dailyChallengeStatus([go(4, { mode: 'practice' }), go(3), go(2)], '2026-12-04', dayOf);
    expect(status).toEqual({ result: null, streak: 2 });
  });
});

describe('placement bands on the dashboard', () => {
  it('heroBand says when the estimate rests on the placement test', () => {
    expect(heroBand({ ...EMPTY_BANDS, reading: 6, listening: 6.5, fromPlacement: ['reading', 'listening'] })).toEqual({ band: 6.5, label: 'Estimate from 2 skills, from your placement test', skills: 2, fromPlacement: 2 });
    expect(heroBand({ listening: 7, reading: 7, writing: 6, speaking: 6, overall: 6.5, fromPlacement: ['writing'] }).label).toBe('Estimated overall, partly from placement');
  });

  it('skill cards flag a band from the placement test', () => {
    const cards = skillCards(makeCtx({ bands: { ...EMPTY_BANDS, reading: 6, writing: 5.5, fromPlacement: ['writing'] } }));
    expect(cards.find((c) => c.skill === 'writing')?.fromPlacement).toBe(true);
    expect(cards.find((c) => c.skill === 'reading')?.fromPlacement).toBe(false);
  });
});
