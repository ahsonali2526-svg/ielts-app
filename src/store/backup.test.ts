import { beforeEach, describe, expect, it, vi } from 'vitest';

const cancelAllReminders = vi.fn(async () => {});
vi.mock('@/lib/native/notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/native/notifications')>()),
  cancelAllReminders: () => cancelAllReminders(),
}));

import { flushStorage } from '@/lib/storage';
import { BACKUP_APP, BACKUP_FORMAT, exportAll, importAll, isExtraKey, resetAll } from './backup';
import { useProfile } from './profile';
import { useReminders } from './reminders';

const READING_PREFS = JSON.stringify({ textSize: 1.12 });
const MYTHS = JSON.stringify(['m1', 'm4']);

function seedExtras() {
  window.localStorage.setItem('c9.reading.prefs', READING_PREFS);
  window.localStorage.setItem('c9.guide.mythsBusted', MYTHS);
  window.localStorage.setItem('c9.speaking.voice', 'false');
  window.localStorage.setItem('c9.games.deck', 'core');
  window.localStorage.setItem('c9.ui.sidebar', 'collapsed');
  window.localStorage.setItem('c9.persist-asked', '123');
  window.localStorage.setItem('other.app', 'keep me');
  useReminders.getState().updateReminders({ daily: true, time: '07:30', days: [1, 3, 5], streakSaver: true });
  flushStorage();
}

beforeEach(async () => {
  await resetAll();
  window.localStorage.clear();
  window.sessionStorage.clear();
  cancelAllReminders.mockClear();
});

describe('backup extras', () => {
  it('picks the learner entries outside the four stores, not device ones', () => {
    for (const key of ['c9.reading.sessions', 'c9.reading.prefs', 'c9.guide.mythsBusted', 'c9.guide.textSize', 'c9.games.deck', 'c9.speaking.voice', 'c9.speaking.captions', 'c9.reminders', 'c9.something.new']) {
      expect(isExtraKey(key)).toBe(true);
    }
    for (const key of ['c9.profile', 'c9.progress', 'c9.game', 'c9.srs', 'c9.ui.sidebar', 'c9.persist-asked', 'c9.onboarding.draft', 'other.app', 'c9.__proto__x/..', 'c9.']) {
      expect(isExtraKey(key)).toBe(false);
    }
  });

  it('exports format 2 with the extras and the reminder settings', () => {
    seedExtras();
    const file = JSON.parse(exportAll()) as { app: string; version: number; format: number; extras: Record<string, string>; stores: Record<string, unknown> };
    expect(file.app).toBe(BACKUP_APP);
    expect(file.version).toBe(1); // older builds check this number, so it stays put
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(Object.keys(file.stores).sort()).toEqual(['game', 'profile', 'progress', 'srs']);
    expect(file.extras['c9.reading.prefs']).toBe(READING_PREFS);
    expect(file.extras['c9.guide.mythsBusted']).toBe(MYTHS);
    expect(file.extras['c9.speaking.voice']).toBe('false');
    expect(file.extras['c9.games.deck']).toBe('core');
    expect(JSON.parse(file.extras['c9.reminders'] ?? '{}').state).toMatchObject({ daily: true, time: '07:30', days: [1, 3, 5], streakSaver: true });
    for (const key of ['c9.ui.sidebar', 'c9.persist-asked', 'other.app', 'c9.profile', 'c9.game']) expect(file.extras).not.toHaveProperty([key]);
  });

  it('restores the extras and the reminders after a reset', () => {
    seedExtras();
    useProfile.getState().updateProfile({ name: 'Ana' });
    const json = exportAll();
    resetAll();
    expect(window.localStorage.getItem('c9.reading.prefs')).toBeNull();
    expect(useReminders.getState().daily).toBe(false);

    expect(importAll(json)).toEqual({ ok: true });
    expect(useProfile.getState().profile.name).toBe('Ana');
    expect(window.localStorage.getItem('c9.reading.prefs')).toBe(READING_PREFS);
    expect(window.localStorage.getItem('c9.guide.mythsBusted')).toBe(MYTHS);
    expect(window.localStorage.getItem('c9.speaking.voice')).toBe('false');
    expect(window.localStorage.getItem('c9.games.deck')).toBe('core');
    expect(window.localStorage.getItem('c9.ui.sidebar')).toBeNull(); // device-only entries do not travel
    expect(useReminders.getState()).toMatchObject({ daily: true, time: '07:30', days: [1, 3, 5], streakSaver: true });
    expect(JSON.parse(window.localStorage.getItem('c9.reminders') ?? '{}').state.time).toBe('07:30');
  });

  it('still imports a format 1 backup and leaves the extras alone', () => {
    seedExtras();
    const old = { app: BACKUP_APP, version: 1, exportedAt: '2026-11-01T10:00:00.000Z', stores: { profile: { profile: { name: 'Old', onboarded: true } } } };
    expect(importAll(JSON.stringify(old))).toEqual({ ok: true });
    expect(useProfile.getState().profile.name).toBe('Old');
    expect(window.localStorage.getItem('c9.reading.prefs')).toBe(READING_PREFS);
    expect(useReminders.getState().daily).toBe(true);
  });

  it('drops unknown or odd extras and cleans reminder values', () => {
    const file = {
      app: BACKUP_APP,
      version: 1,
      format: 3, // a later layout: read what this build understands
      stores: { profile: { profile: { name: 'Kit' } } },
      extras: {
        'c9.profile': '{"state":{"profile":{"name":"Hacker"}}}',
        'other.app': 'x',
        'c9.games.deck': 42,
        'c9.guide.textSize': 'lg',
        'c9.reminders': JSON.stringify({ state: { daily: true, time: '29:99', days: [9, 'x'], streakTime: '6:05' }, version: 1 }),
      },
    };
    expect(importAll(JSON.stringify(file))).toEqual({ ok: true });
    expect(useProfile.getState().profile.name).toBe('Kit');
    expect(window.localStorage.getItem('other.app')).toBeNull();
    expect(window.localStorage.getItem('c9.games.deck')).toBeNull();
    expect(window.localStorage.getItem('c9.guide.textSize')).toBe('lg');
    expect(useReminders.getState()).toMatchObject({ daily: true, time: '19:00', days: [1, 2, 3, 4, 5, 6, 0], streakTime: '06:05' });
  });

  it('refuses damaged extras and changes nothing', () => {
    useProfile.getState().updateProfile({ name: 'Sam' });
    const result = importAll(JSON.stringify({ app: BACKUP_APP, version: 1, stores: { profile: { profile: { name: 'Lee' } } }, extras: ['c9.games.deck'] }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/damaged/);
    expect(useProfile.getState().profile.name).toBe('Sam');
  });
});

describe('resetAll', () => {
  it('removes every c9 entry, resets reminders and cancels the scheduled ones', async () => {
    seedExtras();
    window.sessionStorage.setItem('c9.onboarding.draft', '{"step":2}');
    window.sessionStorage.setItem('other.session', 'keep');
    window.localStorage.setItem('c9.future.feature', '1');
    const done = resetAll();
    // The stores are back to their defaults straight away; the phone's cancel follows.
    expect(useReminders.getState()).toMatchObject({ daily: false, streakSaver: false, testEve: false });
    await done;
    const left: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) left.push(window.localStorage.key(i) ?? '');
    expect(left.filter((key) => key.startsWith('c9.'))).toEqual([]);
    expect(window.localStorage.getItem('other.app')).toBe('keep me');
    expect(window.sessionStorage.getItem('c9.onboarding.draft')).toBeNull();
    expect(window.sessionStorage.getItem('other.session')).toBe('keep');
    expect(useReminders.getState()).toMatchObject({ daily: false, streakSaver: false, testEve: false });
    expect(cancelAllReminders).toHaveBeenCalledTimes(1);
    // the stores keep working afterwards
    useReminders.getState().updateReminders({ testEve: true });
    flushStorage();
    expect(window.localStorage.getItem('c9.reminders')).not.toBeNull();
  });
});
