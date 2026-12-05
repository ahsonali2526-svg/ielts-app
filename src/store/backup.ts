/**
 * Backup, restore and reset for everything the app remembers. There is no account and no server, so an exported
 * file is the only way to move progress to another browser or device.
 *
 *   download(exportAll());                       // a JSON string
 *   const result = importAll(text);              // { ok: true } or { ok: false, error: 'friendly message' }
 *   resetAll();                                  // back to a brand-new learner
 */
import { clearAllReminders } from '@/lib/native/reminders';
import { clearMemoryStorage, dataOf, deepMerge, flushStorage, isPlainObject, safeStorage, STORE_VERSION } from '@/lib/storage';
import { cleanGame, initialGame, useGame, type GameData } from './game';
import { cleanProfile, initialProfile, useProfile, type ProfileData } from './profile';
import { cleanProgress, initialProgress, useProgress, type ProgressData } from './progress';
import { cleanReminders, initialReminders, useReminders } from './reminders';
import { cleanSrs, initialSrs, useSrs, type SrsData } from './srs';

export const BACKUP_APP = 'cloud-nine-ielts';

/**
 * Layout of the backup file, separate from the stores' own `version` (which older builds check, so it stays 1).
 *   1  the four stores only (files without a `format` field)
 *   2  adds `extras`: the app's other saved entries (reminders, reading sessions and text size, myths busted,
 *      the games deck, speaking voice and captions, and any newer `c9.*` entry), as their saved text
 * Older builds ignore `extras`; this build reads both layouts.
 */
export const BACKUP_FORMAT = 2;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  format?: number;
  /** ISO timestamp of the export. */
  exportedAt: string;
  stores: { profile: ProfileData; progress: ProgressData; game: GameData; srs: SrsData };
  /** Saved entries outside the four stores, keyed by their storage name (`c9.reading.prefs`), as saved text. */
  extras?: Record<string, string>;
}

const STORE_NAMES = ['profile', 'progress', 'game', 'srs'] as const;

/** Prefix of every entry the app saves (localStorage, and sessionStorage for the onboarding draft). */
export const APP_KEY_PREFIX = 'c9.';

/**
 * Saved entries that never go into a backup: the four stores (they have their own section), and things that belong
 * to this device or this visit rather than to the learner.
 */
const NOT_EXTRAS = new Set(['c9.profile', 'c9.progress', 'c9.game', 'c9.srs', 'c9.ui.sidebar', 'c9.persist-asked', 'c9.probe', 'c9.onboarding.draft']);
const REMINDERS_KEY = 'c9.reminders';
/** A sane entry name, and a cap well above any real entry, so a hand-made file cannot flood storage. */
const EXTRA_KEY = /^c9\.[a-z0-9][a-z0-9._-]{0,63}$/i;
const EXTRA_MAX_CHARS = 2_000_000;

/** Is this saved entry learner data that a backup should carry? */
export function isExtraKey(key: string): boolean {
  return EXTRA_KEY.test(key) && !NOT_EXTRAS.has(key);
}

function localKeys(storage: () => Storage | null | undefined): string[] {
  try {
    const store = storage();
    if (!store) return [];
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key !== null) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}

const localStore = () => (typeof window !== 'undefined' ? window.localStorage : null);
const sessionStore = () => (typeof window !== 'undefined' ? window.sessionStorage : null);

/** The extra entries saved on this device, as text. */
function collectExtras(): Record<string, string> {
  flushStorage();
  const keys = new Set([...localKeys(localStore).filter(isExtraKey), REMINDERS_KEY]);
  const out: Record<string, string> = {};
  for (const key of [...keys].sort()) {
    const value = safeStorage.getItem(key);
    if (typeof value === 'string' && value.length <= EXTRA_MAX_CHARS) out[key] = value;
  }
  return out;
}

/** Everything the app remembers as a JSON string: the four stores, the extras, a version and a timestamp. */
export function exportAll(): string {
  const file = {
    app: BACKUP_APP,
    version: STORE_VERSION,
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    stores: {
      profile: dataOf(useProfile.getState()),
      progress: dataOf(useProgress.getState()),
      game: dataOf(useGame.getState()),
      srs: dataOf(useSrs.getState()),
    },
    extras: collectExtras(),
  };
  return JSON.stringify(file);
}

/** The usable extras of a parsed backup (unknown names and odd values are dropped), or null when they are damaged. */
function readExtras(value: unknown): [string, string][] | null {
  if (value === undefined) return [];
  if (!isPlainObject(value)) return null;
  const out: [string, string][] = [];
  for (const key of Object.keys(value)) {
    const entry = value[key];
    if (isExtraKey(key) && typeof entry === 'string' && entry.length <= EXTRA_MAX_CHARS) out.push([key, entry]);
  }
  return out;
}

/** Reminder settings from their saved text (a persisted store: `{ state, version }`), or null when unreadable. */
function remindersFrom(text: string) {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) return null;
    return cleanReminders(deepMerge(initialReminders(), parsed.state));
  } catch {
    return null;
  }
}

/** Suggested file name for a download, e.g. "cloud-nine-backup-2026-11-27.json". */
export function backupFileName(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `cloud-nine-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/**
 * Restore a backup made by `exportAll`. The file is checked first and nothing changes unless it is usable; stores
 * missing from the file are left alone, and every value goes through the same defensive merge as saved data.
 */
export function importAll(json: string): { ok: boolean; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'That file could not be read. Choose a backup exported from Cloud Nine.' };
  }
  if (!isPlainObject(parsed) || parsed.app !== BACKUP_APP || !isPlainObject(parsed.stores)) {
    return { ok: false, error: 'That file is not a Cloud Nine backup.' };
  }
  if (typeof parsed.version === 'number' && parsed.version > STORE_VERSION) {
    return { ok: false, error: 'That backup comes from a newer version of Cloud Nine. Update the app, then try again.' };
  }
  const stores = parsed.stores;
  const present = STORE_NAMES.filter((name) => stores[name] !== undefined);
  if (present.length === 0) return { ok: false, error: 'That backup is empty.' };
  for (const name of present) {
    if (!isPlainObject(stores[name])) return { ok: false, error: 'That backup is damaged and cannot be restored.' };
  }
  const extras = readExtras(parsed.extras);
  if (extras === null) return { ok: false, error: 'That backup is damaged and cannot be restored.' };

  try {
    // Build every new state before applying any of them, so a failure cannot leave a half-restored app.
    const profile = stores.profile === undefined ? null : cleanProfile(deepMerge(initialProfile(), stores.profile));
    const progress = stores.progress === undefined ? null : cleanProgress(deepMerge(initialProgress(), stores.progress));
    const game = stores.game === undefined ? null : cleanGame(deepMerge(initialGame(), stores.game));
    const srs = stores.srs === undefined ? null : cleanSrs(deepMerge(initialSrs(), stores.srs));
    const reminderText = extras.find(([key]) => key === REMINDERS_KEY)?.[1];
    const reminders = reminderText === undefined ? null : remindersFrom(reminderText);
    if (profile) useProfile.setState(profile);
    if (progress) useProgress.setState(progress);
    if (game) useGame.setState(game);
    if (srs) useSrs.setState(srs);
    // Reminders live in a store too: update it in memory (it saves itself) so the phone reschedules at once.
    if (reminders) useReminders.setState(reminders);
    for (const [key, text] of extras) {
      if (key !== REMINDERS_KEY) safeStorage.setItem(key, text);
    }
    // Write now rather than a moment later: Settings may reload the page straight after a restore.
    flushStorage();
    return { ok: true };
  } catch {
    return { ok: false, error: 'That backup is damaged and cannot be restored.' };
  }
}

/** Remove every saved entry whose name starts with `c9.` from one storage area. */
function removeAppKeys(storage: () => Storage | null | undefined): void {
  const keys = localKeys(storage).filter((key) => key.startsWith(APP_KEY_PREFIX));
  for (const key of keys) {
    try {
      storage()?.removeItem(key);
    } catch {
      /* already gone, or storage blocked */
    }
  }
}

/**
 * Wipe everything: profile, progress, game, flashcards and reminders go back to their starting state, every other
 * `c9.*` entry (reading sessions, preferences, drafts) is removed, and reminders scheduled on the phone are cancelled.
 * The stores change at once; the returned promise settles once the phone has cancelled its reminders, so a caller
 * that moves on (to the welcome screen) can wait for that first.
 */
export function resetAll(): Promise<void> {
  useProfile.setState(initialProfile());
  useProgress.setState(initialProgress());
  useGame.setState(initialGame());
  useSrs.setState(initialSrs());
  useReminders.setState(initialReminders());
  for (const store of [useProfile, useProgress, useGame, useSrs, useReminders]) {
    try {
      store.persist.clearStorage();
    } catch {
      /* nothing saved to clear */
    }
  }
  removeAppKeys(localStore);
  removeAppKeys(sessionStore);
  clearMemoryStorage();
  return clearAllReminders();
}
