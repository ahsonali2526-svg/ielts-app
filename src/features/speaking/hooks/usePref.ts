/**
 * A small per-browser preference (examiner voice on or off, captions on or off). Stored in localStorage when it
 * works and kept in memory when it does not (private mode, sandboxed frames), so the screen never breaks.
 */
import { useCallback, useState } from 'react';

const memory = new Map<string, boolean>();

function read(key: string, fallback: boolean): boolean {
  if (memory.has(key)) return memory.get(key) ?? fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    /* storage blocked: use the default */
  }
  return fallback;
}

export function useBoolPref(key: string, fallback: boolean): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(() => read(key, fallback));
  const set = useCallback(
    (next: boolean) => {
      memory.set(key, next);
      setValue(next);
      try {
        window.localStorage.setItem(key, String(next));
      } catch {
        /* memory only */
      }
    },
    [key],
  );
  return [value, set];
}

export const PREF_VOICE = 'c9.speaking.voice';
export const PREF_CAPTIONS = 'c9.speaking.captions';
