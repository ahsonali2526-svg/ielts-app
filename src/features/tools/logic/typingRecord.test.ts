import { describe, expect, it } from 'vitest';
import { TYPING_MODE, TYPING_REF, bestTyping, typingHistory } from './typingRecord';

const att = (wpm: unknown, at: number, extra: Partial<{ refId: string; mode: string; accuracy: unknown }> = {}) => ({
  refId: extra.refId ?? TYPING_REF,
  mode: extra.mode ?? TYPING_MODE,
  at,
  detail: { wpm, accuracy: extra.accuracy ?? 0.95 },
});

describe('typingHistory', () => {
  it('keeps only typing checks with a numeric wpm', () => {
    const list = [att(30, 3), att('fast', 2), att(40, 1, { mode: 'essay' }), att(20, 0, { refId: 'other' }), { refId: TYPING_REF, mode: TYPING_MODE, at: 5 }];
    expect(typingHistory(list)).toEqual([{ wpm: 30, accuracy: 0.95, at: 3 }]);
  });

  it('defaults a missing or broken accuracy to 1', () => {
    expect(typingHistory([att(25, 1, { accuracy: Number.NaN })])[0]?.accuracy).toBe(1);
  });
});

describe('bestTyping', () => {
  it('is null with no checks', () => {
    expect(bestTyping([])).toBeNull();
  });

  it('picks the fastest, breaking ties on accuracy', () => {
    const best = bestTyping([att(30, 1, { accuracy: 0.8 }), att(42, 2, { accuracy: 0.9 }), att(42, 3, { accuracy: 0.97 }), att(12, 4)]);
    expect(best).toEqual({ wpm: 42, accuracy: 0.97, at: 3 });
  });
});
