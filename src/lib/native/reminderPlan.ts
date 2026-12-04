/**
 * Which study reminders to schedule, worked out from the learner's reminder settings and a snapshot of their day.
 * Pure (no plugins, no stores, no clock of its own), so every rule here is tested; `./reminders` turns the plan
 * into local notifications on the phone.
 *
 * Ids are fixed per kind, so a fresh plan always replaces the last one:
 *   1001..1007  the daily reminder, one per weekday (1 Sunday .. 7 Saturday), repeating every week
 *   2001        the evening before the test date, once
 *   3000..3006  the evening streak saver, one per day for the next seven days (3000 is today)
 */
import { addDays, dayKey, parseDay } from '@/lib/dates';
import type { ReminderData } from '@/store/reminders';

export const DAILY_ID_BASE = 1000;
export const TEST_EVE_ID = 2001;
export const STREAK_ID_BASE = 3000;
/** Days ahead the streak saver is scheduled. It can only be cancelled while the app is open, so a short window. */
export const STREAK_WINDOW_DAYS = 7;

/** Every id this app may have scheduled, for a full cancel. */
export const ALL_REMINDER_IDS: readonly number[] = [
  ...Array.from({ length: 7 }, (_, i) => DAILY_ID_BASE + i + 1),
  TEST_EVE_ID,
  ...Array.from({ length: STREAK_WINDOW_DAYS }, (_, i) => STREAK_ID_BASE + i),
];

export type ReminderKind = 'daily' | 'test-eve' | 'streak';

export interface PlannedReminder {
  id: number;
  kind: ReminderKind;
  title: string;
  body: string;
  /** A one-off time. */
  at?: Date;
  /** A weekly repeat: weekday 1 (Sunday) to 7 (Saturday), as the notifications plugin counts. */
  weekly?: { weekday: number; hour: number; minute: number };
}

export interface ReminderContext {
  now: Date;
  /** Test day from the profile, `YYYY-MM-DD`, or null. */
  testDate: string | null;
  /** Today's practice goal is already met. */
  goalMetToday: boolean;
  /** Learner's first name (may be empty). */
  name: string;
}

/** The evening-before-the-test note rings at this time, whatever the daily reminder's time. */
export const TEST_EVE_TIME = '18:00';

/** A notification is only worth scheduling if it is at least this far in the future. */
const LEAD_MS = 60_000;

const DAILY_BODIES = [
  'Small steps every day add up. Ready for a few minutes of practice?',
  'A short session today keeps your English moving. Your next step is waiting.',
  'Your words and passages are ready when you are. A little practice goes a long way.',
  'Fancy a quick round? Even a few flashcards count today.',
  'Your plan has something short and useful lined up for you.',
  'Practise a little today and test day will feel more familiar.',
  'No pressure, just a few minutes. Your progress is saved on this phone.',
] as const;

/** Hour and minute from `HH:MM`, or null. */
export function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? { hour, minute } : null;
}

/** The given local day at `HH:MM`. */
export function atTime(day: string, time: { hour: number; minute: number }): Date | null {
  const date = parseDay(day);
  if (!date) return null;
  date.setHours(time.hour, time.minute, 0, 0);
  return date;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0]?.slice(0, 24) ?? '';
}

/** The daily reminder's title and body for a weekday (0 Sunday). */
export function dailyMessage(weekday: number, name: string): { title: string; body: string } {
  const first = firstName(name);
  return {
    title: first ? `Time to practise, ${first}` : 'Time to practise',
    body: DAILY_BODIES[((weekday % 7) + 7) % 7] ?? DAILY_BODIES[0],
  };
}

export const TEST_EVE_MESSAGE = {
  title: 'Your IELTS test is tomorrow',
  body: 'Have a light review, pack your ID and get a good night’s sleep. Good luck!',
} as const;

export const STREAK_MESSAGE = {
  title: 'Your streak is waiting',
  body: 'Today’s goal is still open. A few minutes before bed keeps your streak going.',
} as const;

/** The reminders to schedule now. Anything switched off, already past or not needed is simply left out. */
export function planReminders(settings: ReminderData, ctx: ReminderContext): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const now = ctx.now.getTime();
  const soon = (date: Date | null): date is Date => date !== null && date.getTime() > now + LEAD_MS;
  const time = parseTime(settings.time);

  if (settings.daily && time) {
    for (const day of settings.days) {
      plan.push({ id: DAILY_ID_BASE + day + 1, kind: 'daily', ...dailyMessage(day, ctx.name), weekly: { weekday: day + 1, hour: time.hour, minute: time.minute } });
    }
  }

  const eveTime = parseTime(TEST_EVE_TIME);
  if (settings.testEve && eveTime && ctx.testDate) {
    const at = atTime(addDays(ctx.testDate, -1), eveTime);
    if (soon(at)) plan.push({ id: TEST_EVE_ID, kind: 'test-eve', ...TEST_EVE_MESSAGE, at });
  }

  const streakTime = parseTime(settings.streakTime);
  if (settings.streakSaver && streakTime) {
    const today = dayKey(ctx.now);
    for (let offset = 0; offset < STREAK_WINDOW_DAYS; offset += 1) {
      if (offset === 0 && ctx.goalMetToday) continue;
      const at = atTime(addDays(today, offset), streakTime);
      if (soon(at)) plan.push({ id: STREAK_ID_BASE + offset, kind: 'streak', ...STREAK_MESSAGE, at });
    }
  }

  return plan;
}

/** "Mon", "Tue" ... for the day chips, Monday first. */
export const DAY_LABELS: Record<number, { short: string; long: string }> = {
  1: { short: 'Mon', long: 'Monday' },
  2: { short: 'Tue', long: 'Tuesday' },
  3: { short: 'Wed', long: 'Wednesday' },
  4: { short: 'Thu', long: 'Thursday' },
  5: { short: 'Fri', long: 'Friday' },
  6: { short: 'Sat', long: 'Saturday' },
  0: { short: 'Sun', long: 'Sunday' },
};

/** "every day", "weekdays", "weekends" or "Mon, Wed and Fri". */
export function daysText(days: readonly number[]): string {
  const set = new Set(days);
  if (set.size === 7) return 'every day';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'on weekdays';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'at weekends';
  const names = [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map((d) => DAY_LABELS[d]?.short ?? '');
  if (names.length === 0) return 'on no days';
  if (names.length === 1) return `on ${names[0]}`;
  return `on ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "7:00 pm" from "19:00", the way the phone's clock usually reads in English. */
export function timeText(value: string): string {
  const t = parseTime(value);
  if (!t) return value;
  const suffix = t.hour < 12 ? 'am' : 'pm';
  const hour = t.hour % 12 === 0 ? 12 : t.hour % 12;
  return `${hour}:${String(t.minute).padStart(2, '0')} ${suffix}`;
}
