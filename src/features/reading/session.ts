/**
 * Small per-browser extras for a half-finished passage that the progress store has no field for: the reading mode
 * and the flagged questions (answers and time live in `useProgress.inProgress`). Plus the passage text size.
 * Everything goes through `safeStorage`, so blocked storage only means these extras are forgotten on reload.
 */
import { safeStorage } from '@/lib/storage';

export type ReadMode = 'timed' | 'relaxed';

export interface SessionMeta {
  mode: ReadMode;
  flagged: number[];
  at: number;
}

const SESSIONS_KEY = 'c9.reading.sessions';
const PREFS_KEY = 'c9.reading.prefs';
const SESSION_CAP = 20;

/** Passage text sizes (multipliers of the 17px passage type). */
export const TEXT_SIZES = [0.9, 1, 1.12, 1.25] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const DEFAULT_TEXT_SIZE: TextSize = 1;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function readJson(key: string): unknown {
  const raw = safeStorage.getItem(key);
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    safeStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* safeStorage never throws; JSON.stringify of plain data cannot either */
  }
}

/** Parse saved sessions, dropping anything malformed (old builds, hand-edited storage). */
export function parseSessions(value: unknown): Record<string, SessionMeta> {
  if (!isRecord(value)) return {};
  const out: Record<string, SessionMeta> = {};
  for (const [id, entry] of Object.entries(value)) {
    if (!isRecord(entry) || (entry.mode !== 'timed' && entry.mode !== 'relaxed')) continue;
    const flagged = Array.isArray(entry.flagged) ? entry.flagged.filter((n): n is number => Number.isInteger(n) && n > 0 && n <= 40) : [];
    out[id] = { mode: entry.mode, flagged: [...new Set(flagged)].sort((a, b) => a - b), at: typeof entry.at === 'number' ? entry.at : 0 };
  }
  return out;
}

/** Keep the newest sessions only. */
export function capSessions(sessions: Record<string, SessionMeta>, cap = SESSION_CAP): Record<string, SessionMeta> {
  const entries = Object.entries(sessions);
  if (entries.length <= cap) return sessions;
  return Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, cap));
}

export function loadSession(id: string): SessionMeta | undefined {
  return parseSessions(readJson(SESSIONS_KEY))[id];
}

export function saveSession(id: string, meta: Omit<SessionMeta, 'at'>): void {
  const all = parseSessions(readJson(SESSIONS_KEY));
  all[id] = { mode: meta.mode, flagged: [...meta.flagged].sort((a, b) => a - b), at: Date.now() };
  writeJson(SESSIONS_KEY, capSessions(all));
}

export function clearSession(id: string): void {
  const all = parseSessions(readJson(SESSIONS_KEY));
  if (!(id in all)) return;
  delete all[id];
  writeJson(SESSIONS_KEY, all);
}

export function parseTextSize(value: unknown): TextSize {
  const size = isRecord(value) ? value.textSize : undefined;
  return TEXT_SIZES.find((s) => s === size) ?? DEFAULT_TEXT_SIZE;
}

export function loadTextSize(): TextSize {
  return parseTextSize(readJson(PREFS_KEY));
}

export function saveTextSize(size: TextSize): void {
  writeJson(PREFS_KEY, { textSize: size });
}
