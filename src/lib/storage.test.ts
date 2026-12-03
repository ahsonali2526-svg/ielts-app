import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearMemoryStorage, createPersisted, dataOf, deepMerge, flushStorage, formatBytes, isPlainObject, mapDict, num, safeStorage, storageStatus, storageUsage, STORE_VERSION,
} from './storage';

beforeEach(() => {
  clearMemoryStorage();
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  clearMemoryStorage();
});

describe('safeStorage', () => {
  it('reads and writes through localStorage when it works', () => {
    safeStorage.setItem('c9.test', 'hello');
    expect(window.localStorage.getItem('c9.test')).toBe('hello');
    expect(safeStorage.getItem('c9.test')).toBe('hello');
    safeStorage.removeItem('c9.test');
    expect(safeStorage.getItem('c9.test')).toBeNull();
    expect(storageStatus()).toBe('persistent');
  });

  it('falls back to memory when a write throws (quota exceeded)', () => {
    window.localStorage.setItem('c9.test', 'old value on disk');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });
    expect(() => safeStorage.setItem('c9.test', 'new value')).not.toThrow();
    // The newer in-memory copy wins over the stale one on disk.
    expect(safeStorage.getItem('c9.test')).toBe('new value');
    expect(storageStatus()).toBe('memory');
    safeStorage.removeItem('c9.test');
    expect(safeStorage.getItem('c9.test')).toBeNull();
  });

  it('goes back to disk once writes succeed again', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    safeStorage.setItem('c9.test', 'in memory');
    spy.mockRestore();
    safeStorage.setItem('c9.test', 'on disk');
    expect(window.localStorage.getItem('c9.test')).toBe('on disk');
    expect(safeStorage.getItem('c9.test')).toBe('on disk');
  });

  it('survives reads that throw', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(safeStorage.getItem('c9.test')).toBeNull();
  });

  it('works when localStorage cannot even be accessed', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
    expect(() => safeStorage.setItem('c9.test', 'kept in memory')).not.toThrow();
    expect(safeStorage.getItem('c9.test')).toBe('kept in memory');
    expect(storageStatus()).toBe('memory');
    expect(() => safeStorage.removeItem('c9.test')).not.toThrow();
    expect(safeStorage.getItem('c9.test')).toBeNull();
  });
});

describe('storageUsage and formatBytes', () => {
  it('measures the app entries only, on disk and in memory', () => {
    window.localStorage.setItem('c9.a', '12345');
    window.localStorage.setItem('other.app', 'x'.repeat(500));
    expect(storageUsage()).toEqual({ bytes: (4 + 5) * 2, keys: 1, mode: 'persistent' });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });
    safeStorage.setItem('c9.b', 'abc');
    expect(storageUsage()).toEqual({ bytes: (4 + 5) * 2 + (4 + 3) * 2, keys: 2, mode: 'memory' });
  });

  it('copes with storage that cannot be read', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
    expect(storageUsage()).toEqual({ bytes: 0, keys: 0, mode: 'memory' });
  });

  it('formats sizes for people', () => {
    expect(formatBytes(820)).toBe('820 bytes');
    expect(formatBytes(48 * 1024 + 100)).toBe('48 KB');
    expect(formatBytes(1.24 * 1024 * 1024)).toBe('1.2 MB');
    expect(formatBytes(Number.NaN)).toBe('0 bytes');
    expect(formatBytes(-5)).toBe('0 bytes');
  });
});

describe('deepMerge', () => {
  const defaults = { name: '', level: 1, on: true, when: null as string | null, tags: ['a'], nested: { a: 1, b: 'x' }, dict: {} as Record<string, number>, act: () => 'default' };

  it('keeps defaults for anything missing', () => {
    const merged = deepMerge(defaults, { name: 'Sam' });
    expect(merged.name).toBe('Sam');
    expect(merged.level).toBe(1);
    expect(merged.nested).toEqual({ a: 1, b: 'x' });
    expect(merged.tags).toEqual(['a']);
  });

  it('merges nested objects key by key and drops unknown keys', () => {
    const merged = deepMerge(defaults, { nested: { a: 5, extra: true }, stray: 'gone' });
    expect(merged.nested).toEqual({ a: 5, b: 'x' });
    expect('stray' in merged).toBe(false);
    expect('extra' in merged.nested).toBe(false);
  });

  it('replaces arrays instead of merging them', () => {
    expect(deepMerge(defaults, { tags: ['x', 'y', 'z'] }).tags).toEqual(['x', 'y', 'z']);
    expect(deepMerge(defaults, { tags: [] }).tags).toEqual([]);
    expect(deepMerge(defaults, { tags: 'not an array' }).tags).toEqual(['a']);
  });

  it('treats an empty-object default as an open dictionary', () => {
    expect(deepMerge(defaults, { dict: { one: 1, two: 2 } }).dict).toEqual({ one: 1, two: 2 });
    expect(deepMerge(defaults, { dict: [1, 2] }).dict).toEqual({});
  });

  it('falls back to the default when the type is wrong', () => {
    const merged = deepMerge(defaults, { name: 42, level: 'high', on: 'yes', nested: 'flat', when: { bad: true } });
    expect(merged.name).toBe('');
    expect(merged.level).toBe(1);
    expect(merged.on).toBe(true);
    expect(merged.nested).toEqual({ a: 1, b: 'x' });
    expect(merged.when).toBeNull();
    expect(deepMerge(defaults, { level: Number.NaN }).level).toBe(1);
  });

  it('lets a null default take a primitive, and null override nothing typed', () => {
    expect(deepMerge(defaults, { when: '2027-01-15' }).when).toBe('2027-01-15');
    expect(deepMerge(defaults, { name: null }).name).toBe('');
  });

  it('always keeps functions from the defaults', () => {
    const merged = deepMerge(defaults, { act: 'overwritten' });
    expect(merged.act()).toBe('default');
  });

  it('copes with persisted state that is not an object at all', () => {
    expect(deepMerge(defaults, null)).toBe(defaults);
    expect(deepMerge(defaults, 'corrupt')).toBe(defaults);
    expect(deepMerge(defaults, undefined)).toBe(defaults);
  });

  it('does not copy prototype-polluting keys out of imported JSON', () => {
    const hostile: unknown = JSON.parse('{"dict":{"__proto__":{"polluted":true},"ok":1}}');
    const merged = deepMerge(defaults, hostile);
    expect(merged.dict).toEqual({ ok: 1 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('helpers', () => {
  it('recognises plain objects', () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject(new Date())).toBe(false);
  });

  it('strips actions with dataOf', () => {
    expect(dataOf({ a: 1, b: { c: 2 }, go: () => undefined })).toEqual({ a: 1, b: { c: 2 } });
  });

  it('filters dictionaries with mapDict and reads numbers safely', () => {
    expect(mapDict({ a: 1, b: 'x', c: 3 }, (v) => (typeof v === 'number' ? v * 2 : undefined))).toEqual({ a: 2, c: 6 });
    expect(mapDict('nope', () => 1)).toEqual({});
    expect(num(5)).toBe(5);
    expect(num('5')).toBe(0);
    expect(num(Number.POSITIVE_INFINITY, 7)).toBe(7);
  });
});

describe('createPersisted', () => {
  interface Demo {
    count: number;
    prefs: { theme: string; size: number };
    seen: Record<string, number>;
    inc: () => void;
  }
  const make = (name: string) =>
    createPersisted<Demo>(name, (set) => ({ count: 0, prefs: { theme: 'light', size: 2 }, seen: {}, inc: () => set((s) => ({ count: s.count + 1 })) }));

  it('writes versioned JSON without the actions', () => {
    const store = make('c9.demo.write');
    store.getState().inc();
    flushStorage();
    const saved = JSON.parse(window.localStorage.getItem('c9.demo.write') ?? '{}') as { version: number; state: Record<string, unknown> };
    expect(saved.version).toBe(STORE_VERSION);
    expect(saved.state.count).toBe(1);
    expect('inc' in saved.state).toBe(false);
  });

  it('hydrates synchronously and deep-merges partial data over the defaults', () => {
    window.localStorage.setItem('c9.demo.partial', JSON.stringify({ state: { prefs: { theme: 'dark' }, seen: { a: 1 }, legacy: true }, version: 1 }));
    const store = make('c9.demo.partial');
    const state = store.getState();
    expect(state.prefs).toEqual({ theme: 'dark', size: 2 });
    expect(state.count).toBe(0);
    expect(state.seen).toEqual({ a: 1 });
    expect('legacy' in state).toBe(false);
    expect(typeof state.inc).toBe('function');
    state.inc();
    expect(store.getState().count).toBe(1);
  });

  it('still reads data saved by another version', () => {
    window.localStorage.setItem('c9.demo.old', JSON.stringify({ state: { count: 7 }, version: 0 }));
    expect(make('c9.demo.old').getState().count).toBe(7);
    window.localStorage.setItem('c9.demo.unversioned', JSON.stringify({ state: { count: 3 } }));
    expect(make('c9.demo.unversioned').getState().count).toBe(3);
  });

  it('starts from defaults when the saved JSON is corrupt', () => {
    window.localStorage.setItem('c9.demo.corrupt', '{not json');
    expect(make('c9.demo.corrupt').getState().count).toBe(0);
    window.localStorage.setItem('c9.demo.shape', JSON.stringify(['not', 'a', 'store']));
    expect(make('c9.demo.shape').getState().prefs.theme).toBe('light');
    window.localStorage.setItem('c9.demo.nostate', JSON.stringify({ state: 'oops', version: 1 }));
    expect(make('c9.demo.nostate').getState().count).toBe(0);
  });

  it('runs the sanitiser after the merge', () => {
    window.localStorage.setItem('c9.demo.clean', JSON.stringify({ state: { count: -5 }, version: 1 }));
    const store = createPersisted<{ count: number }>('c9.demo.clean', () => ({ count: 0 }), { sanitize: (s) => ({ ...s, count: Math.max(0, s.count) }) });
    expect(store.getState().count).toBe(0);
  });

  it('keeps working in memory when storage is full', () => {
    const store = make('c9.demo.full');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => store.getState().inc()).not.toThrow();
    expect(() => flushStorage()).not.toThrow();
    expect(store.getState().count).toBe(1);
    expect(JSON.parse(safeStorage.getItem('c9.demo.full') as string).state.count).toBe(1);
  });

  it('saves a burst of changes with a single write, a moment later', () => {
    vi.useFakeTimers();
    try {
      const store = make('c9.demo.burst');
      const write = vi.spyOn(Storage.prototype, 'setItem');
      for (let i = 0; i < 25; i += 1) store.getState().inc();
      expect(write).not.toHaveBeenCalled();
      expect(window.localStorage.getItem('c9.demo.burst')).toBeNull();
      vi.advanceTimersByTime(200);
      expect(write).toHaveBeenCalledTimes(1);
      expect(JSON.parse(window.localStorage.getItem('c9.demo.burst') ?? '{}').state.count).toBe(25);
    } finally {
      vi.useRealTimers();
    }
  });

  it('writes at once when the page is hidden or left', () => {
    const store = make('c9.demo.hide');
    store.getState().inc();
    expect(window.localStorage.getItem('c9.demo.hide')).toBeNull();
    window.dispatchEvent(new Event('pagehide'));
    expect(JSON.parse(window.localStorage.getItem('c9.demo.hide') ?? '{}').state.count).toBe(1);
    store.getState().inc();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(JSON.parse(window.localStorage.getItem('c9.demo.hide') ?? '{}').state.count).toBe(2);
  });

  it('reads back a change that has not been written yet', async () => {
    const store = make('c9.demo.pending');
    store.getState().inc();
    await store.persist.rehydrate();
    expect(store.getState().count).toBe(1);
  });

  it('picks up a change written by another tab', async () => {
    const store = make('c9.demo.tabs');
    window.localStorage.setItem('c9.demo.tabs', JSON.stringify({ state: { count: 41 }, version: 1 }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'c9.demo.tabs' }));
    await Promise.resolve();
    expect(store.getState().count).toBe(41);
  });

  it('takes whole dictionaries from the other tab, including keys this tab has never seen', async () => {
    const store = make('c9.demo.dict');
    store.setState({ seen: { a: 1, gone: 9 }, count: 5 });
    flushStorage();
    window.localStorage.setItem('c9.demo.dict', JSON.stringify({ state: { count: 6, seen: { a: 2, b: 3 } }, version: 1 }));
    await store.persist.rehydrate();
    expect(store.getState().seen).toEqual({ a: 2, b: 3 });
    expect(store.getState().count).toBe(6);
    expect(store.getState().prefs).toEqual({ theme: 'light', size: 2 });
    expect(typeof store.getState().inc).toBe('function');
  });

  it('follows a reset made in another tab instead of writing the old data back', () => {
    const store = make('c9.demo.reset');
    store.setState({ count: 12, seen: { a: 1 } });
    flushStorage();
    // The other tab pressed "Reset everything": the key is removed there and this tab hears about it.
    window.localStorage.removeItem('c9.demo.reset');
    window.dispatchEvent(new StorageEvent('storage', { key: 'c9.demo.reset', oldValue: '{}', newValue: null }));
    expect(store.getState()).toMatchObject({ count: 0, seen: {}, prefs: { theme: 'light', size: 2 } });
    expect(typeof store.getState().inc).toBe('function');
    // This tab's next change must not resurrect the old numbers.
    store.getState().inc();
    flushStorage();
    expect(JSON.parse(window.localStorage.getItem('c9.demo.reset') ?? '{}').state).toMatchObject({ count: 1, seen: {} });
  });

  it('follows another tab clearing all of storage, and ignores other keys', () => {
    const store = make('c9.demo.clear');
    store.setState({ count: 7 });
    window.dispatchEvent(new StorageEvent('storage', { key: 'someone.else', newValue: null }));
    expect(store.getState().count).toBe(7);
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(store.getState().count).toBe(0);
  });

  it('keeps the live state when a re-read finds nothing saved', async () => {
    const store = make('c9.demo.empty');
    store.setState({ count: 12, seen: { a: 1 } });
    flushStorage();
    window.localStorage.removeItem('c9.demo.empty');
    await store.persist.rehydrate();
    expect(store.getState().count).toBe(12);
    expect(store.getState().seen).toEqual({ a: 1 });
  });
});
