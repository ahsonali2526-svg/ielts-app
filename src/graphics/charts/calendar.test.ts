import { describe, expect, it } from 'vitest';
import { addDays, buildHeatGrid, formatDay, formatShortDay, heatLevel, parseDayKey, toDayKey, weekdayIndex } from './calendar';

describe('day keys', () => {
  it('round-trips local dates', () => {
    const d = parseDayKey('2026-11-27');
    expect(d).not.toBeNull();
    if (d) expect(toDayKey(d)).toBe('2026-11-27');
  });

  it('rejects malformed and impossible dates', () => {
    expect(parseDayKey('2026-02-30')).toBeNull();
    expect(parseDayKey('27/11/2026')).toBeNull();
    expect(parseDayKey('')).toBeNull();
  });

  it('adds days across months and years', () => {
    const d = parseDayKey('2026-12-30');
    if (!d) throw new Error('bad date');
    expect(toDayKey(addDays(d, 3))).toBe('2027-01-02');
    expect(toDayKey(addDays(d, -30))).toBe('2026-11-30');
  });

  it('counts weekdays from Monday', () => {
    expect(weekdayIndex(new Date(2026, 10, 23, 12))).toBe(0); // Monday 23 Nov 2026
    expect(weekdayIndex(new Date(2026, 10, 29, 12))).toBe(6); // Sunday
  });

  it('formats days for read-outs', () => {
    expect(formatDay(new Date(2026, 10, 3, 12))).toBe('Tue 3 Nov 2026');
    expect(formatShortDay(new Date(2026, 0, 15, 12))).toBe('15 Jan');
  });
});

describe('heatLevel', () => {
  it('splits the busiest day into four levels', () => {
    expect(heatLevel(0, 60)).toBe(0);
    expect(heatLevel(1, 60)).toBe(1);
    expect(heatLevel(30, 60)).toBe(2);
    expect(heatLevel(45, 60)).toBe(3);
    expect(heatLevel(60, 60)).toBe(4);
    expect(heatLevel(5, 0)).toBe(0);
    expect(heatLevel(Number.NaN, 10)).toBe(0);
  });
});

describe('buildHeatGrid', () => {
  const days = { '2026-11-27': 30, '2026-11-26': 60, '2026-11-02': 15, '2026-09-01': 10, junk: 99 } as Record<string, number>;

  it('builds Monday-first weeks ending with the end day', () => {
    const grid = buildHeatGrid(days, 4, '2026-11-27');
    expect(grid.columns).toHaveLength(4);
    expect(grid.endKey).toBe('2026-11-27');
    expect(grid.startKey).toBe('2026-11-02');
    const last = grid.columns[3];
    expect(last?.cells[4]?.key).toBe('2026-11-27'); // Friday
    expect(last?.cells[5]).toBeNull(); // the future stays empty
    expect(grid.columns[0]?.cells[0]?.key).toBe('2026-11-02');
  });

  it('totals the window and finds the busiest day', () => {
    const grid = buildHeatGrid(days, 4, '2026-11-27');
    expect(grid.total).toBe(105);
    expect(grid.activeDays).toBe(3);
    expect(grid.max).toBe(60);
    expect(grid.best?.key).toBe('2026-11-26');
    expect(grid.columns[3]?.cells[3]?.level).toBe(4);
  });

  it('labels the columns where months begin', () => {
    const grid = buildHeatGrid(days, 14, '2026-11-27');
    const months = grid.columns.map((c) => c.month).filter(Boolean);
    expect(months).toEqual(expect.arrayContaining(['Sep', 'Oct', 'Nov']));
  });

  it('ignores bad values and defaults to today', () => {
    const grid = buildHeatGrid({ '2026-11-20': -4, '2026-11-21': Number.NaN }, 2, undefined, new Date(2026, 10, 25, 9));
    expect(grid.endKey).toBe('2026-11-25');
    expect(grid.activeDays).toBe(0);
    expect(grid.best).toBeNull();
  });
});
