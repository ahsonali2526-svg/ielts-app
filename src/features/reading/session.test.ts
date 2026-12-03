import { beforeEach, describe, expect, it } from 'vitest';
import { safeStorage } from '@/lib/storage';
import {
  capSessions, clearSession, DEFAULT_TEXT_SIZE, loadSession, loadTextSize, parseSessions, parseTextSize, saveSession, saveTextSize, type SessionMeta,
} from './session';

describe('session parsing', () => {
  it('drops malformed entries and cleans flags', () => {
    const parsed = parseSessions({
      a: { mode: 'timed', flagged: [3, 1, 3, 0, 41, 2.5, 'x'], at: 5 },
      b: { mode: 'fast', flagged: [] },
      c: 'nope',
      d: { mode: 'relaxed' },
    });
    expect(parsed).toEqual({ a: { mode: 'timed', flagged: [1, 3], at: 5 }, d: { mode: 'relaxed', flagged: [], at: 0 } });
    expect(parseSessions(null)).toEqual({});
    expect(parseSessions([1, 2])).toEqual({});
  });

  it('keeps the newest sessions when capped', () => {
    const many: Record<string, SessionMeta> = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`s${i}`, { mode: 'timed', flagged: [], at: i }]));
    expect(Object.keys(capSessions(many, 2)).sort()).toEqual(['s3', 's4']);
    expect(capSessions(many, 10)).toBe(many);
  });

  it('accepts only known text sizes', () => {
    expect(parseTextSize({ textSize: 1.25 })).toBe(1.25);
    expect(parseTextSize({ textSize: 3 })).toBe(DEFAULT_TEXT_SIZE);
    expect(parseTextSize('junk')).toBe(DEFAULT_TEXT_SIZE);
  });
});

describe('session storage', () => {
  beforeEach(() => {
    safeStorage.removeItem('c9.reading.sessions');
    safeStorage.removeItem('c9.reading.prefs');
  });

  it('saves, loads and clears a session', () => {
    expect(loadSession('ac-t02-p1')).toBeUndefined();
    saveSession('ac-t02-p1', { mode: 'relaxed', flagged: [7, 2] });
    expect(loadSession('ac-t02-p1')).toMatchObject({ mode: 'relaxed', flagged: [2, 7] });
    clearSession('ac-t02-p1');
    expect(loadSession('ac-t02-p1')).toBeUndefined();
    clearSession('never-saved');
  });

  it('survives corrupt storage', () => {
    safeStorage.setItem('c9.reading.sessions', '{not json');
    expect(loadSession('x')).toBeUndefined();
    saveSession('x', { mode: 'timed', flagged: [] });
    expect(loadSession('x')?.mode).toBe('timed');
  });

  it('remembers the text size', () => {
    expect(loadTextSize()).toBe(DEFAULT_TEXT_SIZE);
    saveTextSize(1.12);
    expect(loadTextSize()).toBe(1.12);
  });
});
