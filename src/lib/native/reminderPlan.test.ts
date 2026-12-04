import { describe, expect, it } from 'vitest';
import { initialReminders, type ReminderData } from '@/store/reminders';
import {
  ALL_REMINDER_IDS,
  dailyMessage,
  daysText,
  planReminders,
  STREAK_ID_BASE,
  STREAK_WINDOW_DAYS,
  TEST_EVE_ID,
  timeText,
  type ReminderContext,
} from './reminderPlan';

/** Friday 4 December 2026, 10:00 local time. */
const NOW = new Date(2026, 11, 4, 10, 0, 0);
const ctx = (patch: Partial<ReminderContext> = {}): ReminderContext => ({ now: NOW, testDate: null, goalMetToday: false, name: '', ...patch });
const settings = (patch: Partial<ReminderData> = {}): ReminderData => ({ ...initialReminders(), ...patch });

describe('planReminders', () => {
  it('plans nothing while every reminder is off', () => {
    expect(planReminders(settings(), ctx({ testDate: '2026-12-20' }))).toEqual([]);
  });

  it('repeats the daily reminder weekly on each chosen day, with the plugin weekday numbers', () => {
    const plan = planReminders(settings({ daily: true, time: '07:45', days: [1, 3, 0] }), ctx({ name: 'Sam Lee' }));
    expect(plan.map((p) => p.id)).toEqual([1002, 1004, 1001]);
    expect(plan.map((p) => p.weekly)).toEqual([
      { weekday: 2, hour: 7, minute: 45 },
      { weekday: 4, hour: 7, minute: 45 },
      { weekday: 1, hour: 7, minute: 45 },
    ]);
    expect(plan.every((p) => p.kind === 'daily' && p.at === undefined)).toBe(true);
    expect(plan[0]?.title).toBe('Time to practise, Sam');
  });

  it('rings the evening before the test, once, and never for a past date', () => {
    const plan = planReminders(settings({ testEve: true }), ctx({ testDate: '2026-12-20' }));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ id: TEST_EVE_ID, kind: 'test-eve' });
    expect(plan[0]?.at).toEqual(new Date(2026, 11, 19, 18, 0, 0));
    expect(planReminders(settings({ testEve: true }), ctx({ testDate: '2026-12-04' }))).toEqual([]); // eve was yesterday
    expect(planReminders(settings({ testEve: true }), ctx({ testDate: '2026-12-05' }))[0]?.at).toEqual(new Date(2026, 11, 4, 18, 0, 0));
    expect(planReminders(settings({ testEve: true }), ctx({ testDate: null }))).toEqual([]);
    expect(planReminders(settings({ testEve: true }), ctx({ testDate: 'soon' }))).toEqual([]);
  });

  it('pre-schedules the streak saver for a week and skips today once the goal is met', () => {
    const open = planReminders(settings({ streakSaver: true, streakTime: '20:30' }), ctx());
    expect(open).toHaveLength(STREAK_WINDOW_DAYS);
    expect(open[0]).toMatchObject({ id: STREAK_ID_BASE, kind: 'streak' });
    expect(open[0]?.at).toEqual(new Date(2026, 11, 4, 20, 30, 0));
    expect(open.at(-1)?.at).toEqual(new Date(2026, 11, 10, 20, 30, 0));

    const met = planReminders(settings({ streakSaver: true, streakTime: '20:30' }), ctx({ goalMetToday: true }));
    expect(met.map((p) => p.id)).toEqual(open.slice(1).map((p) => p.id));
  });

  it('leaves out a streak saver whose time has already passed today', () => {
    const late = planReminders(settings({ streakSaver: true, streakTime: '09:00' }), ctx());
    expect(late[0]?.id).toBe(STREAK_ID_BASE + 1);
    expect(late).toHaveLength(STREAK_WINDOW_DAYS - 1);
  });

  it('uses ids that are unique and all cancellable', () => {
    const plan = planReminders(settings({ daily: true, testEve: true, streakSaver: true }), ctx({ testDate: '2027-01-15' }));
    const ids = plan.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(ALL_REMINDER_IDS).toContain(id);
  });
});

describe('reminder words', () => {
  it('writes gentle messages without dashes', () => {
    for (let day = 0; day < 7; day += 1) {
      const message = dailyMessage(day, '');
      expect(message.title).toBe('Time to practise');
      expect(message.body).not.toMatch(/[–—]/);
    }
  });

  it('describes days and times', () => {
    expect(daysText([0, 1, 2, 3, 4, 5, 6])).toBe('every day');
    expect(daysText([1, 2, 3, 4, 5])).toBe('on weekdays');
    expect(daysText([6, 0])).toBe('at weekends');
    expect(daysText([5, 1, 3])).toBe('on Mon, Wed and Fri');
    expect(daysText([2])).toBe('on Tue');
    expect(timeText('19:00')).toBe('7:00 pm');
    expect(timeText('00:05')).toBe('12:05 am');
    expect(timeText('12:30')).toBe('12:30 pm');
  });
});
