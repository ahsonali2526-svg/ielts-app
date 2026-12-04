/**
 * Words and small rules for the Reminders card. Scheduling itself is in `@/lib/native/reminderPlan`.
 */
import { addDays, dayKey, daysBetween, formatDate, isDayKey } from '@/lib/dates';
import { daysText, TEST_EVE_TIME, timeText } from '@/lib/native/reminderPlan';
import { ALL_DAYS, type WeekdayIndex } from '@/store/reminders';

/** Toggle one day, keeping at least one day chosen (the last day cannot be switched off). */
export function toggleDay(days: readonly WeekdayIndex[], day: WeekdayIndex): WeekdayIndex[] {
  const set = new Set(days);
  if (set.has(day)) {
    if (set.size === 1) return [...days];
    set.delete(day);
  } else {
    set.add(day);
  }
  return ALL_DAYS.filter((d) => set.has(d));
}

/** "Rings at 7:00 pm every day." */
export function dailyNote(time: string, days: readonly number[]): string {
  return `Rings at ${timeText(time)} ${daysText(days)}.`;
}

/** What the "before your test" reminder will do, given the profile's test date. */
export function testEveNote(testDate: string | null, today: string = dayKey()): { text: string; usable: boolean } {
  if (!testDate || !isDayKey(testDate)) return { text: 'Add your test date in Profile to use this.', usable: false };
  const eve = addDays(testDate, -1);
  const until = daysBetween(today, eve);
  if (until < 0) return { text: 'Your test date has passed. Add your next one in Profile.', usable: false };
  if (until === 0) return { text: `Rings at ${timeText(TEST_EVE_TIME)} today, the evening before your test.`, usable: true };
  return { text: `Rings at ${timeText(TEST_EVE_TIME)} on ${formatDate(eve, 'long')}, the evening before your test.`, usable: true };
}

/** "Rings at 8:30 pm if today's goal is not met by then." */
export function streakNote(time: string): string {
  return `Rings at ${timeText(time)} on any day your goal is not met by then.`;
}
