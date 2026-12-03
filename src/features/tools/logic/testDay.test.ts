import { describe, expect, it } from 'vitest';
import { CHECKLIST, CHECKLIST_SIZE, checklistKey, clockTime, countdown, formatMinutes, parseClock, phaseTip, sessionTimeline } from './testDay';
import { sectionMinutes } from './facts';

describe('countdown', () => {
  const today = '2026-11-27';
  it('works out the phase', () => {
    expect(countdown(null, today)).toMatchObject({ days: null, phase: 'none' });
    expect(countdown('2026-11-20', today)).toMatchObject({ days: -7, phase: 'past', weeks: 0, extra: 0 });
    expect(countdown('2026-11-27', today).phase).toBe('today');
    expect(countdown('2026-11-28', today).phase).toBe('tomorrow');
    expect(countdown('2026-12-02', today).phase).toBe('week');
    expect(countdown('2026-12-09', today).phase).toBe('fortnight');
    expect(countdown('2026-12-30', today).phase).toBe('month');
    expect(countdown('2027-03-01', today).phase).toBe('far');
  });
  it('splits into weeks and days', () => {
    expect(countdown('2026-12-17', today)).toMatchObject({ days: 20, weeks: 2, extra: 6 });
  });
  it('ignores a bad date', () => {
    expect(countdown('not a date', today).phase).toBe('none');
  });
  it('gives a tip for every phase', () => {
    for (const date of [null, '2026-11-01', today, '2026-11-28', '2026-11-29', '2026-12-03', '2026-12-08', '2026-12-30', '2027-06-01']) {
      const tip = phaseTip(countdown(date, today));
      expect(tip.title.length).toBeGreaterThan(3);
      expect(tip.body).not.toMatch(/—|simply|just /i);
    }
  });
});

describe('checklist', () => {
  it('has unique ids and plain copy', () => {
    const ids = CHECKLIST.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(CHECKLIST_SIZE);
    for (const g of CHECKLIST) for (const i of g.items) expect(`${i.title} ${i.detail}`).not.toMatch(/—|simply|\bjust\b/i);
    expect(checklistKey('id')).toBe('testday/id');
  });
});

describe('timeline', () => {
  it('runs Listening, Reading and Writing back to back', () => {
    const steps = sessionTimeline(sectionMinutes());
    expect(steps.map((s) => s.id)).toEqual(['checkin', 'listening', 'reading', 'writing', 'finish']);
    expect(steps.find((s) => s.id === 'reading')?.offset).toBe(32);
    expect(steps.find((s) => s.id === 'writing')?.offset).toBe(92);
    expect(steps.at(-1)?.offset).toBe(152);
  });
  it('formats and parses clock times', () => {
    expect(clockTime(9 * 60 + 32)).toBe('09:32');
    expect(clockTime(-30)).toBe('23:30');
    expect(clockTime(25 * 60)).toBe('01:00');
    expect(parseClock('09:00')).toBe(540);
    expect(parseClock('9:05')).toBe(545);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock('')).toBeNull();
  });
  it('formats durations', () => {
    expect(formatMinutes(152)).toBe('2 h 32 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(32)).toBe('32 min');
  });
});
