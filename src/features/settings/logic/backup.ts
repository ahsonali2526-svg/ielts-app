/**
 * Read a backup before restoring it, so the confirm step can say what is inside ("Sam, 48 activities, 1,240 XP,
 * saved 3 days ago") and refuse a wrong file early with a friendly reason. `importAll` in `@/store` repeats the
 * same checks and does the real restore; this module only reads.
 */
import { BACKUP_APP } from '@/store';
import { isPlainObject, STORE_VERSION } from '@/lib/storage';

/** What a backup (or the current device) holds, in numbers a learner recognises. */
export interface BackupSummary {
  /** When the backup was made (ms), or null when the file does not say or it is the live device. */
  exportedAt: number | null;
  name: string;
  module: 'academic' | 'general' | null;
  attempts: number;
  /** Flashcards the learner has started. */
  words: number;
  xp: number;
  badges: number;
  /** Days with any practice. */
  days: number;
  /** Which of the four stores the file carries. */
  stores: string[];
}

export type BackupCheck = { ok: true; summary: BackupSummary } | { ok: false; error: string };

/** A real backup is well under a megabyte; anything this big is not one (and would freeze the tab to parse). */
export const MAX_BACKUP_CHARS = 20_000_000;

const STORE_NAMES = ['profile', 'progress', 'game', 'srs'] as const;

const size = (value: unknown): number => (Array.isArray(value) ? value.length : isPlainObject(value) ? Object.keys(value).length : 0);
const number = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0);

/** The numbers in a summary, from the four stores' data (a parsed backup or the live state). */
export function summarise(stores: Partial<Record<(typeof STORE_NAMES)[number], unknown>>, exportedAt: number | null = null): BackupSummary {
  const profileData = isPlainObject(stores.profile) ? stores.profile : {};
  const profile = isPlainObject(profileData.profile) ? profileData.profile : {};
  const progress = isPlainObject(stores.progress) ? stores.progress : {};
  const game = isPlainObject(stores.game) ? stores.game : {};
  const srs = isPlainObject(stores.srs) ? stores.srs : {};
  const module = profile.module === 'academic' || profile.module === 'general' ? profile.module : null;
  return {
    exportedAt,
    name: typeof profile.name === 'string' ? profile.name.trim().slice(0, 40) : '',
    module,
    attempts: size(progress.attempts),
    words: size(srs.cards),
    xp: Math.round(number(game.xp)),
    badges: size(game.badges),
    days: size(game.days),
    stores: STORE_NAMES.filter((name) => stores[name] !== undefined),
  };
}

/** Check a backup's text and summarise it. Mirrors the checks in `importAll`, with the same friendly messages. */
export function inspectBackup(text: string): BackupCheck {
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, error: 'That file is empty. Choose a backup exported from Cloud Nine.' };
  if (text.length > MAX_BACKUP_CHARS) return { ok: false, error: 'That file is too big to be a Cloud Nine backup.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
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
  if (present.some((name) => !isPlainObject(stores[name]))) return { ok: false, error: 'That backup is damaged and cannot be restored.' };
  // Newer backups also carry the app's other saved entries (reminders, reading and speaking preferences).
  if (parsed.extras !== undefined && !isPlainObject(parsed.extras)) return { ok: false, error: 'That backup is damaged and cannot be restored.' };
  const at = typeof parsed.exportedAt === 'string' ? Date.parse(parsed.exportedAt) : Number.NaN;
  return { ok: true, summary: summarise(stores, Number.isFinite(at) ? at : null) };
}

/** "48 activities", "1 activity". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
}

/** True when restoring would bring back less than the device has now, so the confirm step can warn about it. */
export function restoreLosesProgress(incoming: BackupSummary, current: BackupSummary): boolean {
  return incoming.xp < current.xp || incoming.attempts < current.attempts || incoming.words < current.words;
}
