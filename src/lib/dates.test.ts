import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daysBetween, daysUntil, formatDate, formatDuration, formatRelative, isDayKey, lastNDays, parseDay, startOfWeek, weekdayLabel } from './dates';

describe('dayKey', () => {
  it('formats the local calendar day with zero padding', () => {
    expect(dayKey(new Date(2026, 0, 5, 9, 30))).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 10, 27, 23, 59, 59))).toBe('2026-11-27');
  });

  it('accepts a timestamp and stays on the local day late at night', () => {
    const late = new Date(2026, 11, 31, 23, 59, 59);
    expect(dayKey(late.getTime())).toBe('2026-12-31');
    expect(dayKey(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
  });

  it('defaults to today', () => {
    expect(dayKey()).toBe(dayKey(new Date()));
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-03-15', 0)).toBe('2026-03-15');
  });

  it('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('returns a Date for a Date and leaves the original alone', () => {
    const start = new Date(2026, 5, 30, 14, 0);
    const next = addDays(start, 1);
    expect(dayKey(next)).toBe('2026-07-01');
    expect(next.getHours()).toBe(14);
    expect(dayKey(start)).toBe('2026-06-30');
  });

  it('gives an invalid key back unchanged', () => {
    expect(addDays('not-a-date', 3)).toBe('not-a-date');
  });
});

describe('daysBetween', () => {
  it('counts whole calendar days, signed', () => {
    expect(daysBetween('2026-11-27', '2026-11-27')).toBe(0);
    expect(daysBetween('2026-11-27', '2026-11-28')).toBe(1);
    expect(daysBetween('2026-11-28', '2026-11-27')).toBe(-1);
    expect(daysBetween('2026-12-25', '2027-01-05')).toBe(11);
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('ignores the time of day', () => {
    expect(daysBetween(new Date(2026, 4, 1, 23, 59), new Date(2026, 4, 2, 0, 1))).toBe(1);
    expect(daysBetween(new Date(2026, 4, 1, 0, 1), new Date(2026, 4, 1, 23, 59))).toBe(0);
  });

  it('mixes keys, dates and timestamps, and treats invalid input as 0', () => {
    expect(daysBetween('2026-05-01', new Date(2026, 4, 4, 12).getTime())).toBe(3);
    expect(daysBetween('nonsense', '2026-05-01')).toBe(0);
  });
});

describe('startOfWeek and lastNDays', () => {
  it('finds the Monday of the week', () => {
    expect(startOfWeek('2026-11-27')).toBe('2026-11-23'); // a Friday
    expect(startOfWeek('2026-11-23')).toBe('2026-11-23'); // a Monday
    expect(startOfWeek('2026-11-29')).toBe('2026-11-23'); // a Sunday belongs to the week that started on Monday
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28'); // across the year boundary
  });

  it('lists the last n days oldest first', () => {
    expect(lastNDays(3, '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(lastNDays(1, '2026-03-01')).toEqual(['2026-03-01']);
    expect(lastNDays(0, '2026-03-01')).toEqual([]);
    expect(lastNDays(7).at(-1)).toBe(dayKey());
    // Unreadable input means "today", never "NaN-NaN-NaN"; absurd lengths never throw.
    expect(lastNDays(2, 'not a date')).toEqual(lastNDays(2));
    expect(lastNDays(2, new Date(Number.NaN))).toEqual(lastNDays(2));
    expect(lastNDays(2, new Date(2026, 0, 1).getTime())).toEqual(['2025-12-31', '2026-01-01']);
    expect(lastNDays(Number.POSITIVE_INFINITY, '2026-03-01')).toEqual([]);
    expect(lastNDays(Number.NaN, '2026-03-01')).toEqual([]);
    expect(lastNDays(1e9, '2026-03-01')).toHaveLength(3660);
  });
});

describe('labels', () => {
  it('names weekdays and formats dates', () => {
    expect(weekdayLabel('2026-11-23')).toBe('Mon');
    expect(weekdayLabel('2026-11-29')).toBe('Sun');
    expect(formatDate('2026-11-27')).toBe('27 Nov');
    expect(formatDate('2026-11-27', 'long')).toBe('27 November 2026');
    expect(formatDate('garbage')).toBe('');
  });

  it('validates day keys', () => {
    expect(isDayKey('2026-02-28')).toBe(true);
    expect(isDayKey('2026-02-31')).toBe(false);
    expect(isDayKey('2026-2-3')).toBe(false);
    expect(isDayKey(20260228)).toBe(false);
    expect(parseDay('2026-02-31')).toBeNull();
    expect(parseDay('2026-07-04')?.getDate()).toBe(4);
  });
});

describe('formatDuration', () => {
  it('uses seconds, minutes, then hours and minutes', () => {
    expect(formatDuration(45)).toBe('45 sec');
    expect(formatDuration(0)).toBe('0 sec');
    expect(formatDuration(60)).toBe('1 min');
    expect(formatDuration(12 * 60)).toBe('12 min');
    expect(formatDuration(3900)).toBe('1 h 5 min');
    expect(formatDuration(7200)).toBe('2 h');
  });

  it('never shows negative or broken values', () => {
    expect(formatDuration(-20)).toBe('0 sec');
    expect(formatDuration(Number.NaN)).toBe('0 sec');
    expect(formatDuration(59.6)).toBe('1 min');
  });
});

describe('formatRelative', () => {
  const now = new Date(2026, 10, 27, 10, 0);
  const ago = (days: number) => new Date(2026, 10, 27 - days, 22, 0).getTime();

  it('speaks in days first', () => {
    expect(formatRelative(now.getTime() - 60_000, now)).toBe('today');
    expect(formatRelative(ago(1), now)).toBe('yesterday');
    expect(formatRelative(ago(3), now)).toBe('3 days ago');
    expect(formatRelative(ago(13), now)).toBe('13 days ago');
  });

  it('then weeks, months and years', () => {
    expect(formatRelative(ago(14), now)).toBe('2 weeks ago');
    expect(formatRelative(ago(45), now)).toBe('6 weeks ago');
    expect(formatRelative(ago(90), now)).toBe('3 months ago');
    expect(formatRelative(ago(400), now)).toBe('a year ago');
    expect(formatRelative(ago(800), now)).toBe('2 years ago');
  });

  it('handles the future', () => {
    expect(formatRelative('2026-11-28', now)).toBe('tomorrow');
    expect(formatRelative('2026-12-01', now)).toBe('in 4 days');
  });
});

describe('daysUntil', () => {
  it('counts down to an ISO date', () => {
    expect(daysUntil('2026-12-25', '2026-11-27')).toBe(28);
    expect(daysUntil('2026-11-27', '2026-11-27')).toBe(0);
    expect(daysUntil('2026-11-20', '2026-11-27')).toBe(-7);
  });

  it('returns null without a usable date', () => {
    expect(daysUntil(null)).toBeNull();
    expect(daysUntil('')).toBeNull();
    expect(daysUntil('soon')).toBeNull();
  });
});
