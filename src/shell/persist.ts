/**
 * Ask the browser to keep the learner's data (progress lives in localStorage, which a browser may clear under
 * storage pressure unless the site is "persistent"). Asked once, after onboarding, and never again: Firefox shows a
 * prompt for it. Everything is feature-detected and silent on failure.
 */
export type PersistOutcome = 'granted' | 'denied' | 'already' | 'skipped' | 'unsupported' | 'failed';

/** localStorage flag: set once the question has been asked. */
export const PERSIST_FLAG = 'c9.persist-asked';

interface StorageManagerLike {
  persist?: () => Promise<boolean>;
  persisted?: () => Promise<boolean>;
}

interface FlagStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function readFlag(flags: FlagStore | null): boolean {
  try {
    return flags?.getItem(PERSIST_FLAG) !== null && flags?.getItem(PERSIST_FLAG) !== undefined;
  } catch {
    return false;
  }
}

function writeFlag(flags: FlagStore | null) {
  try {
    flags?.setItem(PERSIST_FLAG, String(Date.now()));
  } catch {
    /* storage blocked: we may ask again next visit, which is harmless */
  }
}

/** The real browser objects, each of which may be missing or throw on access in a sandboxed frame. */
function browserEnv(): { storage: StorageManagerLike | null; flags: FlagStore | null } {
  let storage: StorageManagerLike | null = null;
  let flags: FlagStore | null = null;
  try {
    storage = typeof navigator !== 'undefined' && navigator.storage ? navigator.storage : null;
  } catch {
    storage = null;
  }
  try {
    flags = typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    flags = null;
  }
  return { storage, flags };
}

/** Request persistent storage once. Never throws, never rejects. */
export async function requestPersistentStorage(env = browserEnv()): Promise<PersistOutcome> {
  const { storage, flags } = env;
  if (readFlag(flags)) return 'skipped';
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  try {
    if (typeof storage.persisted === 'function' && (await storage.persisted())) {
      writeFlag(flags);
      return 'already';
    }
    const granted = await storage.persist();
    writeFlag(flags);
    return granted ? 'granted' : 'denied';
  } catch {
    writeFlag(flags);
    return 'failed';
  }
}
