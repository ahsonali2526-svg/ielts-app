/**
 * Study reminders on the phone: persisted under `c9.reminders`. Only the Android app schedules them (see
 * `@/lib/native/reminders`); in a browser the settings are kept but nothing is scheduled.
 *
 *   const on = useReminders((s) => s.daily);
 *   useReminders.getState().updateReminders({ time: '19:30' });
 */
import { createPersisted } from '@/lib/storage';

/** Days of the week as JavaScript counts them: 0 is Sunday, 6 is Saturday. */
export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const ALL_DAYS: readonly WeekdayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export interface ReminderData {
  /** A daily study reminder on the chosen days. */
  daily: boolean;
  /** `HH:MM`, 24-hour clock, the phone's own time. */
  time: string;
  /** Which days the daily reminder rings (JavaScript weekdays). Never empty while `daily` is on. */
  days: WeekdayIndex[];
  /** A note the evening before the test date in the profile. */
  testEve: boolean;
  /** An evening nudge when today's goal is not met yet. */
  streakSaver: boolean;
  /** `HH:MM` for the evening nudge. */
  streakTime: string;
}

export interface RemindersState extends ReminderData {
  updateReminders: (patch: Partial<ReminderData>) => void;
}

export const DEFAULT_REMINDER_TIME = '19:00';
export const DEFAULT_STREAK_TIME = '20:30';

export function initialReminders(): ReminderData {
  return { daily: false, time: DEFAULT_REMINDER_TIME, days: [...ALL_DAYS], testEve: false, streakSaver: false, streakTime: DEFAULT_STREAK_TIME };
}

/** `HH:MM` from anything: a valid time is kept (zero padded), anything else falls back. */
export function cleanTime(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return fallback;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Unique weekdays in Monday-first order; an empty or broken list means every day. */
export function cleanDays(value: unknown): WeekdayIndex[] {
  if (!Array.isArray(value)) return [...ALL_DAYS];
  const set = new Set(value.filter((d): d is WeekdayIndex => Number.isInteger(d) && d >= 0 && d <= 6));
  const days = ALL_DAYS.filter((d) => set.has(d));
  return days.length > 0 ? days : [...ALL_DAYS];
}

export function cleanReminders<T extends ReminderData>(state: T): T {
  const base = initialReminders();
  return {
    ...state,
    daily: state.daily === true,
    time: cleanTime(state.time, base.time),
    days: cleanDays(state.days),
    testEve: state.testEve === true,
    streakSaver: state.streakSaver === true,
    streakTime: cleanTime(state.streakTime, base.streakTime),
  };
}

export const useReminders = createPersisted<RemindersState>(
  'c9.reminders',
  (set, get) => ({
    ...initialReminders(),
    updateReminders: (patch) => {
      const next = cleanReminders({ ...get(), ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) });
      set(next);
    },
  }),
  { sanitize: cleanReminders },
);
