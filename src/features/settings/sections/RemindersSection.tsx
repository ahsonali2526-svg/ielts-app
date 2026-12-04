/**
 * Reminders: a daily study reminder (time and days), a note the evening before the test, and an evening streak
 * saver. Phone only: the controls show inside the Android app; a browser gets a short note instead. Turning a
 * reminder on asks for notification permission first (Android 13 and later), and a refusal leaves it off with a
 * clear way forward. Every change reschedules at once through `@/lib/native/reminders`.
 */
import { useEffect, useState } from 'react';
import { BellOff, BellRing, CalendarHeart, Clock, Flame, Smartphone } from 'lucide-react';
import { askNotificationPermission, isNative, notificationPermission, type NotifyPermission } from '@/lib/native/notifications';
import { DAY_LABELS, timeText } from '@/lib/native/reminderPlan';
import { syncReminders } from '@/lib/native/reminders';
import { useProfile } from '@/store';
import { ALL_DAYS, cleanTime, useReminders, type ReminderData } from '@/store/reminders';
import { Chip, Input, Switch, toast } from '@/ui';
import { dailyNote, streakNote, testEveNote, toggleDay } from '../logic/reminders';
import { notifySaved } from '../logic/saved';
import type { SectionMeta } from '../logic/sections';
import { ControlNote, SettingRow, SettingsSection } from '../parts/SettingsCard';

const BLOCKED_HELP = 'Notifications are turned off for Cloud Nine. To get reminders, open your phone’s Settings, then Apps, Cloud Nine IELTS, Notifications, and allow them.';

export function RemindersSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const [native] = useState(isNative);
  const reminders = useReminders();
  const update = useReminders((s) => s.updateReminders);
  const testDate = useProfile((s) => s.profile.testDate);
  const [permission, setPermission] = useState<NotifyPermission | null>(null);
  const [asking, setAsking] = useState<keyof ReminderData | null>(null);

  useEffect(() => {
    if (!native) return;
    let live = true;
    void notificationPermission().then((p) => {
      if (live) setPermission(p);
    });
    return () => {
      live = false;
    };
  }, [native]);

  const save = (patch: Partial<ReminderData>, detail: string) => {
    update(patch);
    notifySaved(detail);
    void syncReminders(true).then((outcome) => {
      if (outcome === 'failed') toast.error('Reminders could not be set', { description: 'Your phone refused them. Try again in a moment.' });
      if (outcome === 'no-permission') setPermission('denied');
    });
  };

  /** Switch a reminder on, asking for permission first; it stays off if the learner says no. */
  const turnOn = async (key: 'daily' | 'testEve' | 'streakSaver', detail: string) => {
    setAsking(key);
    const result = await askNotificationPermission();
    setAsking(null);
    setPermission(result);
    if (result !== 'granted') {
      toast.error('Notifications are off', { description: 'Allow notifications for Cloud Nine in your phone settings, then try again.' });
      return;
    }
    save({ [key]: true }, detail);
  };

  const toggle = (key: 'daily' | 'testEve' | 'streakSaver', on: boolean, label: string) => {
    if (on) void turnOn(key, `${label} on`);
    else save({ [key]: false }, `${label} off`);
  };

  if (!native) {
    return (
      <SettingsSection meta={meta} index={index}>
        <SettingRow title="Phone reminders" description="A daily nudge, a note before your test and an evening streak saver.">
          <ControlNote icon={<Smartphone />}>Reminders work in the Cloud Nine Android app. A browser cannot send them while the app is closed.</ControlNote>
        </SettingRow>
      </SettingsSection>
    );
  }

  const anyOn = reminders.daily || reminders.testEve || reminders.streakSaver;
  const blocked = permission === 'denied';
  const eve = testEveNote(testDate);

  return (
    <SettingsSection meta={meta} index={index}>
      <SettingRow title="Daily reminder" description="A gentle nudge to practise, on the days you choose.">
        <Switch
          checked={reminders.daily}
          disabled={asking !== null}
          label={reminders.daily ? 'On' : 'Off'}
          onChange={(on) => toggle('daily', on, 'Daily reminder')}
        />
        {reminders.daily ? (
          <div className="mt-4 flex flex-col gap-3">
            <Input
              label="Time"
              type="time"
              icon={Clock}
              className="max-w-48"
              value={reminders.time}
              onValueChange={(text) => {
                const time = cleanTime(text, '');
                if (time && time !== reminders.time) save({ time }, `Daily reminder: ${timeText(time)}`);
              }}
            />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
              {ALL_DAYS.map((day) => {
                const label = DAY_LABELS[day];
                const on = reminders.days.includes(day);
                return (
                  <Chip
                    key={day}
                    size="sm"
                    selected={on}
                    aria-label={label?.long}
                    onClick={() => {
                      const days = toggleDay(reminders.days, day);
                      if (days.length !== reminders.days.length) save({ days }, dailyNote(reminders.time, days).replace('Rings', 'Daily reminder'));
                    }}
                  >
                    {label?.short}
                  </Chip>
                );
              })}
            </div>
            <ControlNote icon={<BellRing />}>{dailyNote(reminders.time, reminders.days)}</ControlNote>
          </div>
        ) : (
          <ControlNote>Pick a time that fits your day, such as after dinner.</ControlNote>
        )}
      </SettingRow>

      <SettingRow title="Before your test" description="A note the evening before your test day, with a few calm tips.">
        <Switch
          checked={reminders.testEve}
          disabled={asking !== null || (!eve.usable && !reminders.testEve)}
          label={reminders.testEve ? 'On' : 'Off'}
          onChange={(on) => toggle('testEve', on, 'Test reminder')}
        />
        <ControlNote icon={<CalendarHeart />}>{eve.text}</ControlNote>
      </SettingRow>

      <SettingRow title="Streak saver" description="An evening nudge, only on days your goal is not met yet.">
        <Switch
          checked={reminders.streakSaver}
          disabled={asking !== null}
          label={reminders.streakSaver ? 'On' : 'Off'}
          onChange={(on) => toggle('streakSaver', on, 'Streak saver')}
        />
        {reminders.streakSaver ? (
          <div className="mt-4 flex flex-col gap-3">
            <Input
              label="Time"
              type="time"
              icon={Clock}
              className="max-w-48"
              value={reminders.streakTime}
              onValueChange={(text) => {
                const time = cleanTime(text, '');
                if (time && time !== reminders.streakTime) save({ streakTime: time }, `Streak saver: ${timeText(time)}`);
              }}
            />
            <ControlNote icon={<Flame />}>{streakNote(reminders.streakTime)} Open the app at least once a week to keep it going.</ControlNote>
          </div>
        ) : null}
      </SettingRow>

      {blocked ? (
        <div className="border-t border-line/70 py-4">
          <ControlNote icon={<BellOff />} tone="warn">
            {anyOn ? BLOCKED_HELP : 'Notifications are turned off for Cloud Nine. Allow them in your phone settings to use reminders.'}
          </ControlNote>
        </div>
      ) : null}
    </SettingsSection>
  );
}
