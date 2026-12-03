/**
 * Per-viewer shell conveniences (not progress): kept in localStorage when it works, in memory when it does not.
 */
import { useCallback, useState } from 'react';

const SIDEBAR_KEY = 'c9.ui.sidebar';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* blocked storage: the choice lasts for this visit */
  }
}

/** Desktop sidebar collapsed to icons? Remembered between visits. */
export function useSidebarCollapsed(): [boolean, (next: boolean) => void] {
  const [collapsed, setCollapsed] = useState(() => read(SIDEBAR_KEY) === 'collapsed');
  const update = useCallback((next: boolean) => {
    setCollapsed(next);
    write(SIDEBAR_KEY, next ? 'collapsed' : 'expanded');
  }, []);
  return [collapsed, update];
}
