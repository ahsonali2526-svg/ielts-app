import { describe, expect, it } from 'vitest';
import { heatStats } from './overview';

describe('heatStats', () => {
  it('is empty-safe', () => {
    expect(heatStats({}, '2026-11-28')).toEqual({ avgMinutes: 0, best: null, last30: 0 });
  });

  it('averages active days, finds the best (latest on a tie) and counts the last 30 days', () => {
    const heat = { '2026-11-28': 20, '2026-11-20': 40, '2026-11-10': 40, '2026-10-01': 12, '2026-11-29': 8 };
    const s = heatStats(heat, '2026-11-28');
    expect(s.avgMinutes).toBe(24);
    expect(s.best).toEqual({ day: '2026-11-20', minutes: 40 });
    // 28th, 20th and 10th fall inside the window; 1 Oct is too old and the 29th is in the future.
    expect(s.last30).toBe(3);
  });

  it('ignores zero and non-finite values', () => {
    expect(heatStats({ '2026-11-28': 0, '2026-11-27': Number.NaN }, '2026-11-28').best).toBeNull();
  });
});
