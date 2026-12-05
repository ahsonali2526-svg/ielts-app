/**
 * Reminders on the phone, with the notifications plugin replaced by an in-memory fake that behaves like Android's
 * pending list: "Reset all progress" must leave nothing scheduled, even when a reschedule is still running, and
 * nothing may come back until the learner turns a reminder on again.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Schema = { id: number; title?: string };

const plugin = vi.hoisted(() => {
  const pending = new Map<number, { id: number }>();
  let gate: Promise<void> | null = null;
  return {
    pending,
    /** While set, `schedule` waits for it: a reschedule caught half way. */
    hold(promise: Promise<void> | null) {
      gate = promise;
    },
    api: {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      createChannel: async () => {},
      schedule: async ({ notifications }: { notifications: Schema[] }) => {
        if (gate) await gate;
        for (const n of notifications) pending.set(n.id, { id: n.id });
        return { notifications: notifications.map((n) => ({ id: n.id })) };
      },
      cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
        for (const n of notifications) pending.delete(n.id);
      },
      getPending: async () => ({ notifications: [...pending.values()] }),
      cancelAll: async () => {
        pending.clear();
      },
    },
  };
});

vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: () => true } };
});
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin.api }));

import { useReminders } from '@/store/reminders';
import { resetAll } from '@/store/backup';
import { cancelAllReminders } from './notifications';
import { forgetReminderSync, syncReminders } from './reminders';

beforeEach(async () => {
  plugin.hold(null);
  await resetAll();
  plugin.pending.clear();
  forgetReminderSync();
});
afterEach(() => {
  vi.useRealTimers();
});

function turnOn() {
  useReminders.getState().updateReminders({ daily: true, streakSaver: true, testEve: true });
}

describe('cancelAllReminders', () => {
  it('cancels the known ids, anything else still pending, and sweeps with cancel-all', async () => {
    const cancel = vi.spyOn(plugin.api, 'cancel');
    const cancelAll = vi.spyOn(plugin.api, 'cancelAll');
    plugin.pending.set(1003, { id: 1003 });
    plugin.pending.set(4242, { id: 4242 }); // an id no plan of this build makes
    await cancelAllReminders();
    expect(plugin.pending.size).toBe(0);
    expect(cancel.mock.calls[0]?.[0].notifications.map((n) => n.id)).toContain(3006);
    expect(cancel.mock.calls[1]?.[0].notifications).toEqual([{ id: 4242 }]);
    expect(cancelAll).toHaveBeenCalledTimes(1);
    cancel.mockRestore();
    cancelAll.mockRestore();
  });

  it('keeps going when one step is refused', async () => {
    const cancel = vi.spyOn(plugin.api, 'cancel').mockRejectedValueOnce(new Error('busy'));
    plugin.pending.set(1001, { id: 1001 });
    await expect(cancelAllReminders()).resolves.toBeUndefined();
    expect(plugin.pending.size).toBe(0);
    cancel.mockRestore();
  });
});

describe('reset all progress', () => {
  it('schedules reminders when turned on, and reset leaves none', async () => {
    turnOn();
    expect(await syncReminders()).toBe('scheduled');
    expect(plugin.pending.size).toBeGreaterThan(7);
    await resetAll();
    expect(plugin.pending.size).toBe(0);
    expect(useReminders.getState()).toMatchObject({ daily: false, streakSaver: false, testEve: false });
  });

  it('wins against a reschedule that was still running when the learner reset', async () => {
    turnOn();
    let release!: () => void;
    plugin.hold(new Promise<void>((done) => (release = done)));
    const inFlight = syncReminders(true);
    // Let the sync reach the plugin's schedule call, then reset while it is stuck there.
    await new Promise((done) => setTimeout(done, 0));
    const reset = resetAll();
    // Give the reset every chance to cancel before the stuck schedule goes through.
    await new Promise((done) => setTimeout(done, 0));
    release();
    expect(await inFlight).toBe('scheduled');
    await reset;
    expect(plugin.pending.size).toBe(0);
  });

  it('schedules nothing afterwards until a reminder is turned on again', async () => {
    turnOn();
    await syncReminders();
    await resetAll();
    expect(await syncReminders(true)).toBe('cleared');
    expect(plugin.pending.size).toBe(0);
    useReminders.getState().updateReminders({ daily: true });
    expect(await syncReminders()).toBe('scheduled');
    expect(plugin.pending.size).toBe(7);
  });
});
