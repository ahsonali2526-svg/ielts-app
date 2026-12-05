/**
 * Keeps the phone's scheduled reminders in step with the learner: reminder settings, test date, name and whether
 * today's goal is met. `installReminders()` runs once at app start (Android app only) and reschedules whenever any
 * of those change and when the app comes back to the front (a new day moves the streak saver's week along).
 *
 * The streak saver needs no background service: it is pre-scheduled for each evening of the coming week and
 * today's is cancelled as soon as the goal is met, which can only happen while the app is open.
 */
import { goalToday } from '@/lib/gamification';
import { dayKey } from '@/lib/dates';
import { useGame } from '@/store/game';
import { useProfile } from '@/store/profile';
import { useReminders, type ReminderData } from '@/store/reminders';
import { applyReminderPlan, cancelAllReminders, isNative, type ScheduleOutcome } from './notifications';
import { planReminders, type ReminderContext } from './reminderPlan';

/** The current reminder settings (data only). */
export function reminderSettings(): ReminderData {
  const { daily, time, days, testEve, streakSaver, streakTime } = useReminders.getState();
  return { daily, time, days, testEve, streakSaver, streakTime };
}

/** A snapshot of the learner's day for `planReminders`. */
export function reminderContext(now: Date = new Date()): ReminderContext {
  const { profile } = useProfile.getState();
  const goal = goalToday(useGame.getState().days, profile.dailyGoalMin, dayKey(now));
  return { now, testDate: profile.testDate, goalMetToday: goal.done, name: profile.name };
}

/** Everything a plan depends on, as a string: equal signatures give the same plan, so no reschedule is needed. */
export function planSignature(settings: ReminderData, ctx: ReminderContext): string {
  return JSON.stringify([settings, ctx.testDate, ctx.goalMetToday, ctx.name.trim(), dayKey(ctx.now)]);
}

let lastSignature: string | null = null;
let lastOutcome: ScheduleOutcome | null = null;
let queue: Promise<unknown> = Promise.resolve();

/**
 * Reschedule now (one sync at a time, in order). `force` reschedules even when nothing changed, for example after
 * permission was just granted.
 */
export function syncReminders(force = false): Promise<ScheduleOutcome> {
  const run = queue.then(async (): Promise<ScheduleOutcome> => {
    if (!isNative()) return 'unsupported';
    const settings = reminderSettings();
    const ctx = reminderContext();
    const signature = planSignature(settings, ctx);
    if (!force && signature === lastSignature && lastOutcome !== null && lastOutcome !== 'failed') return lastOutcome;
    const outcome = await applyReminderPlan(planReminders(settings, ctx));
    lastSignature = signature;
    lastOutcome = outcome;
    return outcome;
  });
  queue = run.catch(() => undefined);
  return run.catch((): ScheduleOutcome => 'failed');
}

/** Forget the last sync, so the next one always reschedules. */
export function forgetReminderSync(): void {
  lastSignature = null;
  lastOutcome = null;
}

/**
 * Cancel every scheduled reminder after "Reset all progress". It waits its turn behind any sync already under way,
 * so a reschedule that started just before the reset cannot land after this cancel and leave alarms behind. The
 * reset has already put the settings back to their defaults (every reminder off), so later syncs plan nothing
 * until the learner turns a reminder on again.
 */
export function clearAllReminders(): Promise<void> {
  const run = queue.then(async () => {
    try {
      await cancelAllReminders();
    } finally {
      // Whatever the last sync remembered no longer describes the phone.
      forgetReminderSync();
    }
  });
  queue = run.catch(() => undefined);
  return run.catch(() => undefined);
}

let installed = false;

/** Start keeping reminders in step. Safe to call more than once; does nothing in a browser. */
export function installReminders(): void {
  if (installed || !isNative()) return;
  installed = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const later = () => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void syncReminders();
    }, 500);
  };
  useReminders.subscribe(later);
  useProfile.subscribe((state, prev) => {
    if (state.profile !== prev.profile) later();
  });
  useGame.subscribe((state, prev) => {
    if (state.days !== prev.days) later();
  });
  try {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') later();
    });
  } catch {
    /* no document events here */
  }
  void syncReminders(true);
}
