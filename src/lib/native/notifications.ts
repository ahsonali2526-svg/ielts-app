/**
 * Thin, never-throwing wrappers around the Capacitor local notifications plugin. Everything is a no-op outside the
 * Android app (`isNative()` false), so the web build and the tests never touch the plugin.
 *
 * Reminders are scheduled as inexact alarms (`isExactNotification: false`): they may arrive a few minutes late, but
 * the app needs no exact-alarm permission and the phone never opens the "Alarms and reminders" settings screen.
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { ALL_REMINDER_IDS, type PlannedReminder } from './reminderPlan';

/** Android channel the reminders post to (the name shows in the phone's notification settings). */
export const REMINDER_CHANNEL = 'study-reminders';
/** White cloud drawable in the Android project (res/drawable/ic_stat_reminder.xml). */
export const REMINDER_ICON = 'ic_stat_reminder';

export type NotifyPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ScheduleOutcome = 'scheduled' | 'cleared' | 'no-permission' | 'failed' | 'unsupported';

/** Running inside the Android (or iOS) app rather than a browser. */
export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function permissionFrom(display: string | undefined): NotifyPermission {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return 'prompt';
}

/** Whether the app may post notifications now, without asking. */
export async function notificationPermission(): Promise<NotifyPermission> {
  if (!isNative()) return 'unsupported';
  try {
    return permissionFrom((await LocalNotifications.checkPermissions()).display);
  } catch {
    return 'unsupported';
  }
}

/** Ask for notification permission (Android 13 and later shows the system prompt once; older phones just say yes). */
export async function askNotificationPermission(): Promise<NotifyPermission> {
  if (!isNative()) return 'unsupported';
  try {
    const now = permissionFrom((await LocalNotifications.checkPermissions()).display);
    if (now === 'granted') return now;
    return permissionFrom((await LocalNotifications.requestPermissions()).display);
  } catch {
    return 'unsupported';
  }
}

let channelReady = false;

async function ensureChannel(): Promise<void> {
  if (channelReady) return;
  try {
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL,
      name: 'Study reminders',
      description: 'Daily practice reminders, the evening before your test and the streak saver.',
      importance: 3,
      visibility: 1,
    });
    channelReady = true;
  } catch {
    /* older Android without channels, or the plugin refused: notifications use the default channel */
  }
}

/**
 * Cancel every reminder this app may have scheduled: the known ids, then everything the plugin still lists as
 * pending (an id from an older build, or one this build no longer plans), then the plugin's own cancel-all as a
 * last sweep. Each step is best effort, so one refusal never stops the others.
 */
export async function cancelAllReminders(): Promise<void> {
  if (!isNative()) return;
  try {
    await LocalNotifications.cancel({ notifications: ALL_REMINDER_IDS.map((id) => ({ id })) });
  } catch {
    /* nothing scheduled */
  }
  try {
    const { notifications } = await LocalNotifications.getPending();
    const left = notifications.map((n) => ({ id: n.id })).filter((n) => Number.isInteger(n.id));
    if (left.length > 0) await LocalNotifications.cancel({ notifications: left });
  } catch {
    /* the plugin could not list them: the known ids above are all this build schedules */
  }
  try {
    await LocalNotifications.cancelAll();
  } catch {
    /* older plugin without cancelAll */
  }
}

function toSchema(reminder: PlannedReminder): LocalNotificationSchema {
  const base: LocalNotificationSchema = {
    id: reminder.id,
    title: reminder.title,
    body: reminder.body,
    channelId: REMINDER_CHANNEL,
    smallIcon: REMINDER_ICON,
    autoCancel: true,
    isExactNotification: false,
    extra: { kind: reminder.kind },
  };
  if (reminder.weekly) {
    const { weekday, hour, minute } = reminder.weekly;
    return { ...base, schedule: { on: { weekday, hour, minute, second: 0 }, allowWhileIdle: true } };
  }
  return { ...base, schedule: { at: reminder.at, allowWhileIdle: true } };
}

/**
 * Replace whatever was scheduled with `plan`. Never prompts for permission: without it, old reminders are cleared
 * and `no-permission` comes back so Settings can say so.
 */
export async function applyReminderPlan(plan: readonly PlannedReminder[]): Promise<ScheduleOutcome> {
  if (!isNative()) return 'unsupported';
  await cancelAllReminders();
  if (plan.length === 0) return 'cleared';
  if ((await notificationPermission()) !== 'granted') return 'no-permission';
  await ensureChannel();
  try {
    await LocalNotifications.schedule({ notifications: plan.map(toSchema) });
    return 'scheduled';
  } catch {
    return 'failed';
  }
}
