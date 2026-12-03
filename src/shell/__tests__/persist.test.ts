import { describe, expect, it, vi } from 'vitest';
import { PERSIST_FLAG, requestPersistentStorage } from '../persist';

function memoryFlags(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('requestPersistentStorage', () => {
  it('asks once and remembers that it asked', async () => {
    const flags = memoryFlags();
    const persist = vi.fn(async () => true);
    expect(await requestPersistentStorage({ storage: { persist, persisted: async () => false }, flags })).toBe('granted');
    expect(flags.data.has(PERSIST_FLAG)).toBe(true);
    expect(await requestPersistentStorage({ storage: { persist, persisted: async () => false }, flags })).toBe('skipped');
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('does not ask when the site is already persistent', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistentStorage({ storage: { persist, persisted: async () => true }, flags: memoryFlags() })).toBe('already');
    expect(persist).not.toHaveBeenCalled();
  });

  it('reports a refusal', async () => {
    expect(await requestPersistentStorage({ storage: { persist: async () => false }, flags: memoryFlags() })).toBe('denied');
  });

  it('is silent when the API is missing or throws', async () => {
    expect(await requestPersistentStorage({ storage: null, flags: null })).toBe('unsupported');
    expect(await requestPersistentStorage({ storage: {}, flags: memoryFlags() })).toBe('unsupported');
    const broken = { persist: async () => Promise.reject(new Error('blocked')) };
    expect(await requestPersistentStorage({ storage: broken, flags: memoryFlags() })).toBe('failed');
    const throwingFlags = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };
    expect(await requestPersistentStorage({ storage: { persist: async () => true }, flags: throwingFlags })).toBe('granted');
  });
});
