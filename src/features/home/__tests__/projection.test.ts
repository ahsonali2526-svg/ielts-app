import { describe, expect, it } from 'vitest';
import { addDays, parseDay } from '@/lib/dates';
import { projectBand, trendSlope, type TrendPoint } from '../logic/projection';

const TODAY = '2026-12-04';
const DAY = 86_400_000;
const at = (daysAgo: number) => (parseDay(addDays(TODAY, -daysAgo))?.getTime() ?? 0) + 10 * 3_600_000;
const points = (rows: [number, number][]): TrendPoint[] => rows.map(([daysAgo, band]) => ({ at: at(daysAgo), band }));

describe('trendSlope', () => {
  it('is the least-squares slope in bands per day', () => {
    expect(trendSlope([{ at: 0, band: 5 }, { at: 10 * DAY, band: 6 }])).toBeCloseTo(0.1);
    expect(trendSlope([{ at: 0, band: 5 }])).toBeNull();
    expect(trendSlope([{ at: 5, band: 5 }, { at: 5, band: 6 }])).toBeNull();
  });
});

describe('projectBand', () => {
  const rising = points([[14, 5.5], [10, 6], [7, 6], [3, 6.5], [0, 6.5]]);

  it('projects the trend to test day, rounded to half a band', () => {
    const p = projectBand({ current: 6.5, series: [rising], testDate: addDays(TODAY, 5), today: TODAY });
    expect(p).not.toBeNull();
    expect(p?.band).toBe(7);
    expect(p?.daysLeft).toBe(5);
    expect((p?.band ?? 0) * 2 % 1).toBe(0);
  });

  it('adds at most one band, and never goes beyond 9', () => {
    expect(projectBand({ current: 6.5, series: [rising], testDate: addDays(TODAY, 120), today: TODAY })?.band).toBe(7.5);
    const high = points([[20, 7.5], [10, 8.5], [0, 8.5]]);
    expect(projectBand({ current: 8.5, series: [high], testDate: addDays(TODAY, 60), today: TODAY })?.band).toBe(9);
  });

  it('never projects below the current estimate', () => {
    const falling = points([[14, 7], [7, 6.5], [0, 6]]);
    expect(projectBand({ current: 6.5, series: [falling], testDate: addDays(TODAY, 30), today: TODAY })?.band).toBe(6.5);
  });

  it('fits each skill apart, so different levels do not read as a trend', () => {
    // Flat Listening at 8 and flat Reading at 5, alternating: no real progress.
    const listening = points([[14, 8], [7, 8], [0, 8]]);
    const reading = points([[12, 5], [5, 5], [1, 5]]);
    expect(projectBand({ current: 6.5, series: [listening, reading], testDate: addDays(TODAY, 30), today: TODAY })?.band).toBe(6.5);
  });

  it('needs at least three results over at least a week', () => {
    expect(projectBand({ current: 6, series: [points([[10, 5.5], [0, 6]])], testDate: addDays(TODAY, 30), today: TODAY })).toBeNull();
    expect(projectBand({ current: 6, series: [points([[5, 5.5], [3, 6], [0, 6]])], testDate: addDays(TODAY, 30), today: TODAY })).toBeNull();
  });

  it('needs a test date ahead and a current estimate', () => {
    expect(projectBand({ current: 6.5, series: [rising], testDate: null, today: TODAY })).toBeNull();
    expect(projectBand({ current: 6.5, series: [rising], testDate: addDays(TODAY, -1), today: TODAY })).toBeNull();
    expect(projectBand({ current: null, series: [rising], testDate: addDays(TODAY, 10), today: TODAY })).toBeNull();
  });
});
