/**
 * Backup, restore and reset for everything the app remembers. There is no account and no server, so an exported
 * file is the only way to move progress to another browser or device.
 *
 *   download(exportAll());                       // a JSON string
 *   const result = importAll(text);              // { ok: true } or { ok: false, error: 'friendly message' }
 *   resetAll();                                  // back to a brand-new learner
 */
import { clearMemoryStorage, dataOf, deepMerge, flushStorage, isPlainObject, STORE_VERSION } from '@/lib/storage';
import { cleanGame, initialGame, useGame, type GameData } from './game';
import { cleanProfile, initialProfile, useProfile, type ProfileData } from './profile';
import { cleanProgress, initialProgress, useProgress, type ProgressData } from './progress';
import { cleanSrs, initialSrs, useSrs, type SrsData } from './srs';

export const BACKUP_APP = 'cloud-nine-ielts';

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  /** ISO timestamp of the export. */
  exportedAt: string;
  stores: { profile: ProfileData; progress: ProgressData; game: GameData; srs: SrsData };
}

const STORE_NAMES = ['profile', 'progress', 'game', 'srs'] as const;

/** Everything in all four stores as a JSON string, with a version and a timestamp. */
export function exportAll(): string {
  const file = {
    app: BACKUP_APP,
    version: STORE_VERSION,
    exportedAt: new Date().toISOString(),
    stores: {
      profile: dataOf(useProfile.getState()),
      progress: dataOf(useProgress.getState()),
      game: dataOf(useGame.getState()),
      srs: dataOf(useSrs.getState()),
    },
  };
  return JSON.stringify(file);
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

  try {
    // Build every new state before applying any of them, so a failure cannot leave a half-restored app.
    const profile = stores.profile === undefined ? null : cleanProfile(deepMerge(initialProfile(), stores.profile));
    const progress = stores.progress === undefined ? null : cleanProgress(deepMerge(initialProgress(), stores.progress));
    const game = stores.game === undefined ? null : cleanGame(deepMerge(initialGame(), stores.game));
    const srs = stores.srs === undefined ? null : cleanSrs(deepMerge(initialSrs(), stores.srs));
    if (profile) useProfile.setState(profile);
    if (progress) useProgress.setState(progress);
    if (game) useGame.setState(game);
    if (srs) useSrs.setState(srs);
    // Write now rather than a moment later: Settings may reload the page straight after a restore.
    flushStorage();
    return { ok: true };
  } catch {
    return { ok: false, error: 'That backup is damaged and cannot be restored.' };
  }
}

/** Wipe everything: profile, progress, game and flashcards go back to their starting state. */
export function resetAll(): void {
  useProfile.setState(initialProfile());
  useProgress.setState(initialProgress());
  useGame.setState(initialGame());
  useSrs.setState(initialSrs());
  for (const store of [useProfile, useProgress, useGame, useSrs]) {
    try {
      store.persist.clearStorage();
    } catch {
      /* nothing saved to clear */
    }
  }
  clearMemoryStorage();
}
