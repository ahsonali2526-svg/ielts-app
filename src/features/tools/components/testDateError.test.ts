import { describe, expect, it } from 'vitest';
import { testDateError } from './TestDateField';

describe('testDateError', () => {
  const today = '2026-11-28';
  it('accepts today and later days', () => {
    expect(testDateError('2026-11-28', today)).toBeNull();
    expect(testDateError('2027-03-01', today)).toBeNull();
  });
  it('explains each problem in plain words', () => {
    expect(testDateError('', today)).toMatch(/Pick/);
    expect(testDateError('28/11/2026', today)).toMatch(/does not look like a date/);
    expect(testDateError('2026-11-27', today)).toMatch(/passed/);
    expect(testDateError('2029-01-01', today)).toMatch(/two years/);
  });
});
