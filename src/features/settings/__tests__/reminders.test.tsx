/**
 * The Reminders card: the browser note, the permission ask on the phone (granted and refused), and the small rules
 * behind it. The notification wrappers are mocked, so nothing here touches the Capacitor plugin.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  on: false,
  permission: 'prompt' as 'granted' | 'denied' | 'prompt' | 'unsupported',
  answer: 'granted' as 'granted' | 'denied',
  applied: [] as unknown[][],
}));

vi.mock('@/lib/native/notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/native/notifications')>()),
  isNative: () => native.on,
  notificationPermission: vi.fn(async () => (native.on ? native.permission : 'unsupported')),
  askNotificationPermission: vi.fn(async () => {
    native.permission = native.answer;
    return native.answer;
  }),
  applyReminderPlan: vi.fn(async (plan: unknown[]) => {
    native.applied.push(plan);
    return plan.length === 0 ? 'cleared' : native.permission === 'granted' ? 'scheduled' : 'no-permission';
  }),
  cancelAllReminders: vi.fn(async () => {}),
}));

import { resetAll, useProfile } from '@/store';
import { useReminders } from '@/store/reminders';
import { Toaster } from '@/ui';
import { dailyNote, streakNote, testEveNote, toggleDay } from '../logic/reminders';
import { SECTIONS } from '../logic/sections';
import { RemindersSection } from '../sections/RemindersSection';

const meta = SECTIONS.find((s) => s.id === 'reminders');

function renderCard() {
  if (!meta) throw new Error('no reminders section');
  return render(
    <MemoryRouter>
      <Toaster />
      <RemindersSection meta={meta} index={0} />
    </MemoryRouter>,
  );
}

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

beforeEach(() => {
  resetAll();
  native.on = false;
  native.permission = 'prompt';
  native.answer = 'granted';
  native.applied = [];
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
});

describe('reminder rules', () => {
  it('never lets the last day go', () => {
    expect(toggleDay([1, 3], 3)).toEqual([1]);
    expect(toggleDay([1], 1)).toEqual([1]);
    expect(toggleDay([0, 1], 6)).toEqual([1, 6, 0]);
  });

  it('describes each reminder', () => {
    expect(dailyNote('19:00', [1, 2, 3, 4, 5])).toBe('Rings at 7:00 pm on weekdays.');
    expect(streakNote('20:30')).toBe('Rings at 8:30 pm on any day your goal is not met by then.');
    expect(testEveNote(null, '2026-12-04')).toEqual({ text: 'Add your test date in Profile to use this.', usable: false });
    expect(testEveNote('2026-12-01', '2026-12-04').usable).toBe(false);
    expect(testEveNote('2026-12-20', '2026-12-04')).toEqual({ text: 'Rings at 6:00 pm on 19 December 2026, the evening before your test.', usable: true });
    expect(testEveNote('2026-12-05', '2026-12-04').text).toMatch(/today/);
  });
});

describe('RemindersSection', () => {
  it('shows a short note in a browser instead of controls', () => {
    renderCard();
    expect(screen.getByText(/Reminders work in the Cloud Nine Android app/)).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('asks for permission, then turns the daily reminder on and schedules it', async () => {
    native.on = true;
    renderCard();
    await flush();
    const row = screen.getByText('Daily reminder').closest('div');
    if (!row?.parentElement) throw new Error('no daily row');
    fireEvent.click(within(row.parentElement).getByRole('switch'));
    await flush();
    expect(useReminders.getState().daily).toBe(true);
    expect(screen.getByRole('group', { name: 'Days' })).toBeTruthy();
    expect(screen.getByText('Rings at 7:00 pm every day.')).toBeTruthy();
    const last = native.applied.at(-1) as { kind: string }[];
    expect(last.filter((p) => p.kind === 'daily')).toHaveLength(7);

    // Wednesday off: six days left, and the plan follows.
    fireEvent.click(screen.getByRole('button', { name: 'Wednesday' }));
    await flush();
    expect(useReminders.getState().days).toEqual([1, 2, 4, 5, 6, 0]);
    expect((native.applied.at(-1) as unknown[]).length).toBe(6);
  });

  it('keeps a reminder off and explains when notifications are refused', async () => {
    native.on = true;
    native.answer = 'denied';
    renderCard();
    await flush();
    const switches = screen.getAllByRole('switch');
    const streak = switches[switches.length - 1];
    if (!streak) throw new Error('no switch');
    fireEvent.click(streak);
    await flush();
    expect(useReminders.getState().streakSaver).toBe(false);
    expect(screen.getAllByText(/phone settings/).length).toBeGreaterThan(0);
    expect(native.applied).toEqual([]);
  });

  it('only offers the test reminder once a test date is set', async () => {
    native.on = true;
    native.permission = 'granted';
    renderCard();
    await flush();
    expect(screen.getByText('Add your test date in Profile to use this.')).toBeTruthy();
    const testSwitch = () => {
      const label = screen.getByText('Before your test').closest('div')?.parentElement;
      if (!label) throw new Error('no test row');
      return within(label).getByRole('switch') as HTMLButtonElement;
    };
    expect(testSwitch().disabled).toBe(true);
    act(() => useProfile.getState().updateProfile({ testDate: '2099-06-10' }));
    expect(testSwitch().disabled).toBe(false);
    fireEvent.click(testSwitch());
    await flush();
    expect(useReminders.getState().testEve).toBe(true);
    expect((native.applied.at(-1) as { kind: string }[]).map((p) => p.kind)).toEqual(['test-eve']);
  });
});
