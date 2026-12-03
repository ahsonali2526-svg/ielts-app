/**
 * Safe persistence for the Zustand stores.
 *
 * The app runs from static hosting and inside sandboxed iframes, where `localStorage` can be missing, can throw
 * on access (SecurityError) or on write (quota, private mode). Nothing here ever throws: a value that cannot be
 * written to disk is kept in memory for the rest of the session, so the app keeps working, it only forgets on reload.
 */
import { create, type StateCreator } from 'zustand';
import { persist, type PersistOptions, type PersistStorage, type StateStorage, type StorageValue } from 'zustand/middleware';

/** Version written by every persisted store. Bump only together with a `migrate` step. */
export const STORE_VERSION = 1;

type Plain = Record<string, unknown>;

/** Keys that must never be copied from untrusted JSON (an imported backup is user-supplied). */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Values that could not be written to localStorage. They shadow whatever is on disk because they are newer. */
const memory = new Map<string, string>();

function local(): Storage | null {
  try {
    // The property access itself throws in some sandboxed iframes.
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** localStorage with an in-memory fallback. Reads, writes and removals never throw. */
export const safeStorage: StateStorage<void> = {
  getItem(name) {
    const shadow = memory.get(name);
    if (shadow !== undefined) return shadow;
    try {
      return local()?.getItem(name) ?? null;
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      const store = local();
      if (!store) throw new Error('localStorage unavailable');
      store.setItem(name, value);
      memory.delete(name);
    } catch {
      memory.set(name, value);
    }
  },
  removeItem(name) {
    memory.delete(name);
    try {
      local()?.removeItem(name);
    } catch {
      /* nothing to remove */
    }
  },
};

/** 'persistent' when a test write to localStorage succeeds, 'memory' when progress will be lost on reload. */
export function storageStatus(): 'persistent' | 'memory' {
  try {
    const store = local();
    if (!store) return 'memory';
    const probe = 'c9.probe';
    store.setItem(probe, '1');
    store.removeItem(probe);
    return memory.size > 0 ? 'memory' : 'persistent';
  } catch {
    return 'memory';
  }
}

/**
 * Store states waiting to be written. Saving is write-behind: a burst of changes (typing a draft, grading a run of
 * flashcards, the several updates one finished activity makes) becomes one JSON.stringify and one disk write.
 */
const pending = new Map<string, unknown>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const WRITE_DELAY_MS = 120;

/** Write every waiting change to storage now. Runs by itself after a moment and whenever the page is hidden or left. */
export function flushStorage(): void {
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const entries = [...pending];
  pending.clear();
  for (const [name, value] of entries) {
    try {
      safeStorage.setItem(name, JSON.stringify(value));
    } catch {
      /* a value that cannot be serialised is not worth crashing for */
    }
  }
}

try {
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    // Closing the tab, navigating away or switching apps on a phone must never lose the last change.
    window.addEventListener('pagehide', flushStorage);
    window.addEventListener('beforeunload', flushStorage);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushStorage();
    });
  }
} catch {
  /* no page lifecycle events here: the timer still flushes */
}

/**
 * How much the app has saved, for a "Your data" line in Settings: the size of every `c9.*` entry (counted as
 * UTF-16, the way browsers measure their roughly 5 MB quota) and whether it survives a reload.
 */
export function storageUsage(prefix = 'c9.'): { bytes: number; keys: number; mode: 'persistent' | 'memory' } {
  flushStorage();
  const sizes = new Map<string, number>();
  try {
    const store = local();
    if (store) {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (key !== null && key.startsWith(prefix)) sizes.set(key, (key.length + (store.getItem(key)?.length ?? 0)) * 2);
      }
    }
  } catch {
    /* unreadable storage: count the memory copies only */
  }
  for (const [key, value] of memory) if (key.startsWith(prefix)) sizes.set(key, (key.length + value.length) * 2);
  let bytes = 0;
  for (const size of sizes.values()) bytes += size;
  return { bytes, keys: sizes.size, mode: storageStatus() };
}

/** "820 bytes", "48 KB", "1.2 MB". */
export function formatBytes(bytes: number): string {
  const b = Number.isFinite(bytes) ? Math.max(0, Math.round(bytes)) : 0;
  if (b < 1024) return `${b} bytes`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

/** Forget the in-memory fallback copies and any unwritten changes (used by tests and by "reset everything"). */
export function clearMemoryStorage(): void {
  memory.clear();
  pending.clear();
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

export function isPlainObject(value: unknown): value is Plain {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function copyDict(source: Plain): Plain {
  const out: Plain = {};
  for (const key of Object.keys(source)) if (!UNSAFE_KEYS.has(key)) out[key] = source[key];
  return out;
}

/**
 * Lay persisted data over defaults so partial, older or damaged data can never crash the app.
 *
 * - objects are merged key by key, and only keys that exist in the defaults survive (unknown keys are dropped)
 * - a default of `{}` is an open dictionary (`best`, `cards`, `days` ...): the persisted object replaces it whole
 * - arrays are replaced, never merged
 * - a value of the wrong type falls back to the default (a `null` default accepts any primitive)
 * - functions (store actions) always come from the defaults
 */
export function deepMerge<T>(defaults: T, persisted: unknown): T {
  if (typeof defaults === 'function') return defaults;
  if (persisted === undefined) return defaults;
  if (Array.isArray(defaults)) return (Array.isArray(persisted) ? persisted : defaults) as T;
  if (isPlainObject(defaults)) {
    if (!isPlainObject(persisted)) return defaults;
    const keys = Object.keys(defaults);
    if (keys.length === 0) return copyDict(persisted) as T;
    const out: Plain = {};
    for (const key of keys) out[key] = deepMerge(defaults[key], persisted[key]);
    return out as T;
  }
  if (defaults === null) {
    const ok = persisted === null || typeof persisted === 'string' || typeof persisted === 'boolean' || (typeof persisted === 'number' && Number.isFinite(persisted));
    return (ok ? persisted : defaults) as T;
  }
  if (typeof persisted !== typeof defaults) return defaults;
  if (typeof persisted === 'number' && !Number.isFinite(persisted)) return defaults;
  return persisted as T;
}

/** The data half of a store state: everything except actions. This is what gets persisted and exported. */
export function dataOf<T extends object>(state: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(state) as (keyof T)[]) {
    if (typeof state[key] !== 'function') out[key] = state[key];
  }
  return out;
}

/** Rebuild a dictionary keeping only the entries `read` accepts. Used by the stores' sanitisers. */
export function mapDict<V>(value: unknown, read: (entry: unknown, key: string) => V | undefined): Record<string, V> {
  const out: Record<string, V> = {};
  if (!isPlainObject(value)) return out;
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) continue;
    const entry = read(value[key], key);
    if (entry !== undefined) out[key] = entry;
  }
  return out;
}

/** A finite number, or the fallback. */
export function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Write-behind JSON storage on top of `safeStorage`; unreadable or malformed JSON is treated as "nothing saved". */
function jsonStorage<S>(): PersistStorage<S, void> {
  return {
    getItem(name) {
      // A change that has not reached the disk yet is newer than anything on it.
      if (pending.has(name)) return pending.get(name) as StorageValue<S>;
      const raw = safeStorage.getItem(name);
      if (typeof raw !== 'string') return null;
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!isPlainObject(parsed) || !isPlainObject(parsed.state)) return null;
        return parsed as unknown as StorageValue<S>;
      } catch {
        return null;
      }
    },
    setItem(name, value) {
      pending.set(name, value);
      if (flushTimer === null) flushTimer = setTimeout(flushStorage, WRITE_DELAY_MS);
    },
    removeItem(name) {
      pending.delete(name);
      safeStorage.removeItem(name);
    },
  };
}

export interface PersistHelperOptions<T> {
  /** Final clean-up after the deep merge: clamp numbers, validate enums, drop malformed dictionary entries. */
  sanitize?: (state: T) => T;
  /**
   * The store's pristine initial state, once it exists. Saved data must be laid over THIS, not over the live state:
   * a live dictionary such as `best` already has keys, and merging into it would drop every key it has not seen.
   */
  initial?: () => T | undefined;
}

/** Is there a saved copy in localStorage itself? An unreadable storage answers yes, so nothing is wiped on a guess. */
function onDisk(name: string): boolean {
  try {
    const store = local();
    return store === null || store.getItem(name) !== null;
  } catch {
    return true;
  }
}

/** Persist options shared by every store: version 1, safe JSON storage, defensive deep merge. */
export function persistOptions<T extends object>(name: string, options: PersistHelperOptions<T> = {}): PersistOptions<T, Partial<T>> {
  return {
    name,
    version: STORE_VERSION,
    storage: jsonStorage<Partial<T>>(),
    partialize: dataOf,
    // Data from another version still goes through the defensive merge instead of being thrown away.
    migrate: (persisted) => persisted as Partial<T>,
    merge: (persisted, current) => {
      if (persisted === undefined || persisted === null) return current;
      const merged = deepMerge(options.initial?.() ?? current, persisted);
      return options.sanitize ? options.sanitize(merged) : merged;
    },
  };
}

/**
 * Create a persisted Zustand store (hook + vanilla API).
 *
 *   export const useThing = createPersisted<ThingState>('c9.thing', (set, get) => ({ ... }), { sanitize });
 *
 * Hydration is synchronous, so the saved state is already there on first render. Saving happens a moment after each
 * change (see `flushStorage`).
 */
export function createPersisted<T extends object>(
  name: string,
  creator: StateCreator<T, [['zustand/persist', unknown]], []>,
  options: PersistHelperOptions<T> = {},
) {
  // During creation the live state IS the initial state; afterwards (a re-read triggered by another tab) the
  // pristine copy kept by Zustand is used as the base.
  let initial: T | undefined;
  const store = create<T>()(persist(creator, persistOptions<T>(name, { ...options, initial: () => initial })));
  initial = store.getInitialState();
  try {
    // Keep two open tabs in step: when another tab saves, pick its state up here.
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        // `key` is null when the other tab cleared all of storage.
        if (event.key !== name && event.key !== null) return;
        if (!onDisk(name)) {
          // The other tab reset everything. Follow it: keeping the old state here would write it straight back
          // on this tab's next change and undo the reset in both tabs.
          pending.delete(name);
          memory.delete(name);
          store.setState(store.getInitialState(), true);
          return;
        }
        void store.persist.rehydrate();
      });
    }
  } catch {
    /* no window events in this environment */
  }
  return store;
}
