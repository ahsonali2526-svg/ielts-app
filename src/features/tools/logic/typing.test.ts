import { describe, expect, it } from 'vitest';
import { charStates, nextText, normaliseTyped, speedAdvice, TYPING_TEXTS, typingStats } from './typing';

describe('typing texts', () => {
  it('are plain ASCII and long enough for a fast typist', () => {
    for (const t of TYPING_TEXTS) {
      expect(/^[\x20-\x7E]+$/.test(t.text)).toBe(true);
      expect(t.text.split(/\s+/).length).toBeGreaterThanOrEqual(120);
      expect(t.text).not.toMatch(/\s{2}/);
    }
  });
  it('cycles with nextText', () => {
    const first = nextText(null);
    expect(first.id).toBe(TYPING_TEXTS[0]?.id);
    expect(nextText(first.id).id).not.toBe(first.id);
    expect(nextText(TYPING_TEXTS.at(-1)?.id ?? null).id).toBe(TYPING_TEXTS[0]?.id);
  });
});

describe('typingStats', () => {
  const target = 'The cat sat on the mat today.';
  it('scores a perfect minute', () => {
    const s = typingStats(target, target, 60);
    expect(s).toMatchObject({ typedChars: target.length, correctChars: target.length, errors: 0, accuracy: 1, correctWords: 7, typedWords: 7 });
    expect(s.wpm).toBe(Math.round(target.length / 5));
  });
  it('counts only correct characters towards speed', () => {
    const s = typingStats(target, 'The cot sat', 60);
    expect(s.correctChars).toBe(10);
    expect(s.errors).toBe(1);
    expect(s.correctWords).toBe(2);
    expect(s.accuracy).toBeCloseTo(10 / 11);
    expect(s.wpm).toBe(2);
  });
  it('scales by the time taken', () => {
    expect(typingStats(target, target, 30).wpm).toBe(Math.round((target.length / 5) * 2));
  });
  it('is safe with nothing typed and odd times', () => {
    expect(typingStats(target, '', 0)).toMatchObject({ wpm: 0, accuracy: 1, typedWords: 0 });
    expect(Number.isFinite(typingStats(target, 'The', Number.NaN).wpm)).toBe(true);
  });
  it('ignores anything typed past the end', () => {
    expect(typingStats('abc', 'abcdef', 60).typedChars).toBe(3);
  });
  it('accepts curly quotes from phone keyboards', () => {
    expect(normaliseTyped('it’s fine')).toBe("it's fine");
    expect(typingStats("it's", 'it’s', 60).errors).toBe(0);
  });
});

describe('charStates', () => {
  it('marks each character', () => {
    expect(charStates('abcd', 'axc')).toEqual(['correct', 'wrong', 'correct', 'pending']);
  });
});

describe('speedAdvice', () => {
  it('sorts speeds into four levels', () => {
    expect(speedAdvice(10).level).toBe('slow');
    expect(speedAdvice(20).level).toBe('steady');
    expect(speedAdvice(30).level).toBe('comfortable');
    expect(speedAdvice(55).level).toBe('fast');
  });
  it('works out the minutes for 250 words', () => {
    expect(speedAdvice(25).minutesFor250).toBe(10);
    expect(speedAdvice(30).minutesFor250).toBe(9);
    expect(speedAdvice(0).minutesFor250).toBeNull();
    expect(speedAdvice(Number.NaN).level).toBe('slow');
  });
  it('uses friendly copy', () => {
    for (const wpm of [5, 20, 30, 60]) expect(speedAdvice(wpm).body).not.toMatch(/—|simply|\bjust\b/i);
  });
});
