import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Manifest } from '@/content/manifest';
import manifestJson from '@/content/generated/manifest.json';
import { BADGE_GROUPS, BADGES, dailyQuests, xpFor, type Quest } from '@/lib/gamification';
import { clearMemoryStorage, flushStorage, safeStorage } from '@/lib/storage';
import { applyActivity, badgeContext, badgeShelf, closestBadges, earnedBadges, initialGame, questsToday, useGame, type GameEnv } from './game';
import { onCelebrate, type CelebrationEvent } from './celebrate';
import { exportAll, importAll, resetAll, BACKUP_APP, backupFileName } from './backup';
import { TTS_RATE_MAX, TTS_RATE_MIN, useProfile } from './profile';
import { ATTEMPT_CAP, estimateBands, useProgress, type Attempt } from './progress';
import { deckStats, dueKeys, newLeftToday, reviewForecast, srsSummary, useSrs } from './srs';

const at = (day: number, hour = 10, minute = 0) => new Date(2026, 10, day, hour, minute, 0);
const DAY = 86_400_000;

let events: CelebrationEvent[] = [];
let stop = () => {};

/** XP paid out by quests so far today: lets tests assert on XP whatever today's quests happen to be. */
function questBonus(): number {
  const game = useGame.getState();
  const quests: Quest[] = game.today.day ? dailyQuests(game.today.day, useProfile.getState().profile.module) : [];
  return quests.filter((q) => game.today.quests.includes(q.id)).reduce((sum, q) => sum + q.xp, 0);
}

const reading = (over: Partial<Parameters<ReturnType<typeof useProgress.getState>['recordAttempt']>[0]> = {}) =>
  useProgress.getState().recordAttempt({ kind: 'reading', refId: 'ac-t01-p1', title: 'The history of tea', seconds: 300, correct: 7, total: 13, ...over });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(27));
  resetAll();
  events = [];
  stop = onCelebrate((event) => events.push(event));
});

afterEach(() => {
  stop();
  vi.restoreAllMocks();
  vi.useRealTimers();
  clearMemoryStorage();
});

describe('profile store', () => {
  it('starts with sensible defaults', () => {
    const { profile, settings } = useProfile.getState();
    expect(profile).toEqual({ name: '', module: 'academic', targetBand: 7, currentBand: null, testDate: null, dailyGoalMin: 10, onboarded: false, createdAt: '2026-11-27', avatar: 0, placement: { date: null, bands: { listening: null, reading: null, writing: null, speaking: null }, languageBand: null } });
    expect(settings).toEqual({ theme: 'system', sound: true, motion: 'system', fontScale: 1, ttsRate: 1, ttsAccent: 'auto', hints: true });
  });

  it('updates and validates the profile', () => {
    const { updateProfile } = useProfile.getState();
    updateProfile({ name: '  Sam', module: 'general', targetBand: 7.3, currentBand: 5.75, testDate: '2027-01-15', dailyGoalMin: 20, onboarded: true });
    expect(useProfile.getState().profile).toMatchObject({ name: 'Sam', module: 'general', targetBand: 7.5, currentBand: 6, testDate: '2027-01-15', dailyGoalMin: 20, onboarded: true });
    updateProfile({ targetBand: 14, dailyGoalMin: 9999, testDate: 'whenever', currentBand: null });
    expect(useProfile.getState().profile).toMatchObject({ targetBand: 9, dailyGoalMin: 240, testDate: null, currentBand: null, name: 'Sam' });
  });

  it('lets a name with a space be typed into a bound field, and trims it once saved', async () => {
    const { updateProfile } = useProfile.getState();
    let typed = '';
    for (const ch of 'Sam  Lee ') {
      typed = `${useProfile.getState().profile.name}${ch}`;
      updateProfile({ name: typed });
    }
    expect(useProfile.getState().profile.name).toBe('Sam Lee ');
    updateProfile({ name: 'x'.repeat(60) });
    expect(useProfile.getState().profile.name).toHaveLength(40);
    flushStorage();
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { name: '  Sam   Lee  ' } }, version: 1 }));
    await useProfile.persist.rehydrate();
    expect(useProfile.getState().profile.name).toBe('Sam Lee');
  });

  it('ignores undefined in a patch and rejects unknown enum values', () => {
    const { updateProfile, updateSettings } = useProfile.getState();
    updateProfile({ name: 'Ana' });
    updateProfile({ name: undefined, avatar: 3 });
    expect(useProfile.getState().profile).toMatchObject({ name: 'Ana', avatar: 3 });
    updateSettings({ theme: 'dark', fontScale: 1.2, ttsRate: 0.8, ttsAccent: 'australian', hints: false });
    expect(useProfile.getState().settings).toMatchObject({ theme: 'dark', fontScale: 1.2, ttsRate: 0.8, ttsAccent: 'australian', hints: false });
    updateSettings({ theme: 'neon' as 'dark', fontScale: 1.14 as 1.1, ttsRate: 9, ttsAccent: 'martian' as 'auto' });
    expect(useProfile.getState().settings).toMatchObject({ theme: 'system', fontScale: 1.1, ttsRate: 1.2, ttsAccent: 'auto' });
  });

  it('keeps the speech rate inside the contract range of 0.7 to 1.2', () => {
    const { updateSettings } = useProfile.getState();
    updateSettings({ ttsRate: 0.5 });
    expect(useProfile.getState().settings.ttsRate).toBe(TTS_RATE_MIN);
    updateSettings({ ttsRate: 0.8500000001 });
    expect(useProfile.getState().settings.ttsRate).toBe(0.85);
    updateSettings({ ttsRate: Number.NaN });
    expect(useProfile.getState().settings.ttsRate).toBe(1);
    expect([TTS_RATE_MIN, TTS_RATE_MAX]).toEqual([0.7, 1.2]);
  });

  it('repairs a creation date that is not a day key', async () => {
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { createdAt: '2026-10-03T09:30:00' } }, version: 1 }));
    await useProfile.persist.rehydrate();
    expect(useProfile.getState().profile.createdAt).toBe('2026-10-03');
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: { createdAt: 'long ago' } }, version: 1 }));
    await useProfile.persist.rehydrate();
    expect(useProfile.getState().profile.createdAt).toBe('2026-11-27');
  });

  it('persists under c9.profile', () => {
    useProfile.getState().updateProfile({ name: 'Sam', onboarded: true });
    flushStorage();
    const saved = JSON.parse(window.localStorage.getItem('c9.profile') ?? '{}') as { version: number; state: { profile: { name: string } } };
    expect(saved.version).toBe(1);
    expect(saved.state.profile.name).toBe('Sam');
  });

  it('merges the partial profile that the screenshot script seeds', async () => {
    // tests/e2e/shot.cjs writes a settings object with only `theme`, and a profile without `avatar`.
    const seed = { state: { profile: { name: 'Sam', module: 'academic', targetBand: 7, currentBand: 6, testDate: null, dailyGoalMin: 20, onboarded: true, createdAt: '2026-11-01' }, settings: { theme: 'dark' } }, version: 1 };
    window.localStorage.setItem('c9.profile', JSON.stringify(seed));
    await useProfile.persist.rehydrate();
    const { profile, settings } = useProfile.getState();
    expect(profile).toMatchObject({ name: 'Sam', onboarded: true, dailyGoalMin: 20, createdAt: '2026-11-01', avatar: 0 });
    expect(settings).toEqual({ theme: 'dark', sound: true, motion: 'system', fontScale: 1, ttsRate: 1, ttsAccent: 'auto', hints: true });
    expect(typeof useProfile.getState().updateProfile).toBe('function');
  });

  it('survives damaged saved data', async () => {
    window.localStorage.setItem('c9.profile', JSON.stringify({ state: { profile: 'broken', settings: { theme: 7, fontScale: 'huge', sound: 'loud' } }, version: 1 }));
    await useProfile.persist.rehydrate();
    expect(useProfile.getState().profile.targetBand).toBe(7);
    expect(useProfile.getState().settings).toMatchObject({ theme: 'system', fontScale: 1, sound: true });
    window.localStorage.setItem('c9.profile', '%%% not json %%%');
    await expect(useProfile.persist.rehydrate()).resolves.toBeUndefined();
    expect(useProfile.getState().settings.theme).toBe('system');
  });
});

describe('recordAttempt', () => {
  it('fills a missing title from the content bank and weighs real Writing ids', () => {
    const manifest = manifestJson as unknown as Manifest;
    const set = manifest.reading[0];
    if (set) expect(useProgress.getState().recordAttempt({ kind: 'reading', refId: set.id, title: '', seconds: 60, correct: 1, total: 2 }).title).toBe(set.title);
    expect(useProgress.getState().recordAttempt({ kind: 'reading', refId: 'not-in-bank', title: '', seconds: 61 }).title).toBe('');
    const task1 = manifest.task1[0];
    const task2 = manifest.task2[0];
    if (task1 && task2) {
      useProgress.getState().recordAttempt({ kind: 'writing', refId: task2.id, title: task2.title, seconds: 2400, band: 6 });
      useProgress.getState().recordAttempt({ kind: 'writing', refId: task1.id, title: task1.title, seconds: 1200, band: 7.5 });
      expect(estimateBands(useProgress.getState().attempts, 'academic').writing).toBe(6.5); // (7.5 + 2 x 6) / 3 = 6.5, not the plain mean 6.75 -> 7
    }
  });

  it('stores the attempt and awards its XP exactly once', () => {
    const attempt = reading();
    expect(attempt).toMatchObject({ kind: 'reading', refId: 'ac-t01-p1', title: 'The history of tea', seconds: 300, correct: 7, total: 13 });
    expect(attempt.xp).toBe(xpFor({ kind: 'reading', correct: 7, total: 13 }));
    expect(attempt.xp).toBe(24);
    expect(attempt.at).toBe(at(27).getTime());
    expect(attempt.id.length).toBeGreaterThan(5);
    expect(useProgress.getState().attempts).toEqual([attempt]);
    expect(useGame.getState().xp - questBonus()).toBe(24);
    expect(useGame.getState().days['2026-11-27']).toMatchObject({ seconds: 300, activities: 1 });
    expect(events.filter((e) => e.type === 'xp' && e.source === 'activity')).toHaveLength(1);
    expect(events.find((e) => e.type === 'xp')).toMatchObject({ amount: 24, kind: 'reading', title: '+24 XP' });
  });

  it('ignores a double-fired identical call (React StrictMode effects)', () => {
    const first = reading();
    const second = reading();
    expect(second).toBe(first);
    expect(useProgress.getState().attempts).toHaveLength(1);
    expect(useGame.getState().xp - questBonus()).toBe(24);
    expect(useGame.getState().counters['reading.sets']).toBe(1);
    vi.setSystemTime(at(27, 10, 1));
    const third = reading();
    expect(third.id).not.toBe(first.id);
    expect(useProgress.getState().attempts).toHaveLength(2);
    expect(useGame.getState().xp - questBonus()).toBe(48);
  });

  it('honours an explicit XP value', () => {
    expect(reading({ xp: 5 }).xp).toBe(5);
    expect(useGame.getState().xp - questBonus()).toBe(5);
    vi.setSystemTime(at(27, 11));
    expect(reading({ xp: -3 }).xp).toBe(24); // nonsense falls back to the rules
  });

  it('keeps the best score, the last time and the count', () => {
    reading({ correct: 5, total: 10 });
    expect(useProgress.getState().best['reading/ac-t01-p1']).toEqual({ pct: 0.5, at: at(27).getTime(), count: 1 });
    vi.setSystemTime(at(27, 11));
    reading({ correct: 8, total: 10 });
    expect(useProgress.getState().best['reading/ac-t01-p1']).toEqual({ pct: 0.8, at: at(27, 11).getTime(), count: 2 });
    vi.setSystemTime(at(27, 12));
    reading({ correct: 6, total: 10 });
    expect(useProgress.getState().best['reading/ac-t01-p1']).toEqual({ pct: 0.8, at: at(27, 12).getTime(), count: 3 });
    expect(Object.keys(useProgress.getState().best)).toEqual(['reading/ac-t01-p1']);
  });

  it('scores band-only and unscored attempts sensibly', () => {
    useProgress.getState().recordAttempt({ kind: 'writing', refId: 'task2/w1', title: 'Essay', seconds: 2400, band: 6.5, detail: { words: 270 } });
    useProgress.getState().recordAttempt({ kind: 'speaking', refId: 'cue/c1', title: 'Cue card', seconds: 120 });
    expect(useProgress.getState().best['writing/task2/w1']?.pct).toBeCloseTo(6.5 / 9, 10);
    expect(useProgress.getState().best['speaking/cue/c1']?.pct).toBe(1);
    expect(useGame.getState().counters['writing.words']).toBe(270);
  });

  it('marks the item done once and clears its half-finished state', () => {
    useProgress.getState().saveInProgress('reading/ac-t01-p1', { answers: { 1: 'A' }, elapsed: 40 });
    useProgress.getState().saveInProgress('reading/other', { answers: { 1: 'B' }, elapsed: 10 });
    reading();
    const first = useProgress.getState().done['reading/ac-t01-p1'];
    expect(first).toBe(at(27).getTime());
    expect(Object.keys(useProgress.getState().inProgress)).toEqual(['reading/other']);
    vi.setSystemTime(at(28));
    reading();
    expect(useProgress.getState().done['reading/ac-t01-p1']).toBe(first);
    expect(useGame.getState().counters['reading.unique']).toBe(1);
    expect(useGame.getState().counters['reading.sets']).toBe(2);
  });

  it('keeps attempts newest first and capped', () => {
    const old: Attempt[] = Array.from({ length: ATTEMPT_CAP }, (_, i) => ({ id: `old${i}`, kind: 'grammar', refId: `g${i}`, title: `Lesson ${i}`, at: at(1).getTime() - i * 1000, seconds: 60, correct: 5, total: 10, xp: 20, detail: { note: i } }));
    old[40] = { ...(old[40] as Attempt), kind: 'mock', detail: { bands: { listening: 7 } } };
    useProgress.setState({ attempts: old });
    const newest = reading();
    const { attempts } = useProgress.getState();
    expect(attempts).toHaveLength(ATTEMPT_CAP);
    expect(attempts[0]).toBe(newest);
    expect(attempts[1]?.id).toBe('old0');
    expect(attempts.at(-1)?.id).toBe(`old${ATTEMPT_CAP - 2}`);
    // the attempt that slid past the 80 most recent lost its detail; the rest are untouched
    expect(attempts[80]?.id).toBe('old79');
    expect(attempts[80]?.detail).toBeUndefined();
    expect(attempts[79]?.detail).toEqual({ note: 78 });
    expect(attempts[41]?.kind).toBe('mock');
  });

  it('never strips the detail of a mock test', () => {
    const old: Attempt[] = Array.from({ length: 100 }, (_, i) => ({ id: `m${i}`, kind: 'mock', refId: 'academic-1', title: 'Mock', at: 1000 - i, seconds: 60, xp: 40, detail: { bands: { listening: 7 } } }));
    useProgress.setState({ attempts: old });
    reading();
    expect(useProgress.getState().attempts[80]?.detail).toEqual({ bands: { listening: 7 } });
  });

  it('fires a perfect-score celebration and the first badges', () => {
    reading({ correct: 13, total: 13 });
    expect(events.map((e) => e.type).slice(0, 2)).toEqual(['xp', 'perfect']);
    const badges = events.filter((e) => e.type === 'badge').map((e) => e.badgeId);
    expect(badges).toEqual(expect.arrayContaining(['first-flight', 'reading-1', 'perfect-1']));
    expect(Object.keys(useGame.getState().badges)).toEqual(expect.arrayContaining(['first-flight', 'reading-1', 'perfect-1']));
    expect(useGame.getState().badges['first-flight']).toBe(at(27).getTime());
    for (const event of events) {
      expect(typeof event.title).toBe('string');
      expect(event.id).toMatch(/^c\d+$/);
    }
    // badges are announced once
    vi.setSystemTime(at(27, 11));
    events = [];
    reading({ correct: 13, total: 13 });
    expect(events.filter((e) => e.type === 'badge' && e.badgeId === 'first-flight')).toHaveLength(0);
  });

  it('still works, in memory, when storage is full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(() => reading()).not.toThrow();
    expect(useProgress.getState().attempts).toHaveLength(1);
    expect(useGame.getState().xp).toBeGreaterThanOrEqual(24);
    flushStorage();
    const shadow = JSON.parse(safeStorage.getItem('c9.progress') as string) as { state: { attempts: unknown[] } };
    expect(shadow.state.attempts).toHaveLength(1);
  });
});

describe('progress store: everything else', () => {
  it('marks read-only items done, with a little XP the first time only', () => {
    useProgress.getState().markDone('guide/overview-format');
    expect(useProgress.getState().done['guide/overview-format']).toBe(at(27).getTime());
    expect(useGame.getState().xp - questBonus()).toBe(5);
    expect(useGame.getState().counters).toMatchObject({ 'guide.read': 1, 'guide.unique': 1 });
    expect(useGame.getState().counters.activities).toBeUndefined();
    expect(useGame.getState().streak.current).toBe(1);
    const xp = useGame.getState().xp;
    useProgress.getState().markDone('guide/overview-format');
    expect(useGame.getState().xp).toBe(xp);
    expect(useGame.getState().counters['guide.unique']).toBe(1);
  });

  it('marks unknown key prefixes without touching the game', () => {
    useProgress.getState().markDone('path/step-3');
    useProgress.getState().markDone('');
    expect(Object.keys(useProgress.getState().done)).toEqual(['path/step-3']);
    expect(useGame.getState().xp).toBe(0);
    expect(useGame.getState().streak.current).toBe(0);
  });

  it('does not pay twice when an attempt is followed by markDone', () => {
    useProgress.getState().recordAttempt({ kind: 'grammar', refId: 'present-perfect', title: 'Present perfect', seconds: 200, correct: 6, total: 10 });
    const xp = useGame.getState().xp;
    useProgress.getState().markDone('grammar/present-perfect');
    expect(useGame.getState().xp).toBe(xp);
    expect(useGame.getState().counters['grammar.unique']).toBe(1);
  });

  it('toggles bookmarks', () => {
    const { toggleBookmark } = useProgress.getState();
    toggleBookmark('vocabulary/deck/academic-core');
    expect(useProgress.getState().bookmarks).toEqual({ 'vocabulary/deck/academic-core': at(27).getTime() });
    toggleBookmark('vocabulary/deck/academic-core');
    expect(useProgress.getState().bookmarks).toEqual({});
  });

  it('logs mistakes newest first, replaces duplicates and resolves them', () => {
    const base = { kind: 'reading' as const, refId: 'ac-t01-p1', title: 'Tea', prompt: 'Q', given: 'TRUE', expected: 'FALSE', explanation: 'Because.' };
    const { addMistakes, resolveMistake } = useProgress.getState();
    addMistakes([{ ...base, key: 'reading/ac-t01-p1#1' }, { ...base, key: 'reading/ac-t01-p1#2', tag: 'tfng' }]);
    expect(useProgress.getState().mistakes.map((m) => m.key)).toEqual(['reading/ac-t01-p1#1', 'reading/ac-t01-p1#2']);
    expect(useProgress.getState().mistakes[0]).toMatchObject({ at: at(27).getTime(), resolved: false });
    resolveMistake('reading/ac-t01-p1#1');
    expect(useProgress.getState().mistakes[0]?.resolved).toBe(true);
    vi.setSystemTime(at(28));
    addMistakes([{ ...base, key: 'reading/ac-t01-p1#3' }, { ...base, key: 'reading/ac-t01-p1#1', given: 'NOT GIVEN' }]);
    const mistakes = useProgress.getState().mistakes;
    expect(mistakes.map((m) => m.key)).toEqual(['reading/ac-t01-p1#3', 'reading/ac-t01-p1#1', 'reading/ac-t01-p1#2']);
    expect(mistakes[1]).toMatchObject({ given: 'NOT GIVEN', resolved: false, at: at(28).getTime() });
    addMistakes([]);
    expect(useProgress.getState().mistakes).toBe(mistakes);
  });

  it('caps the mistakes log', () => {
    const many = Array.from({ length: 450 }, (_, i) => ({ key: `grammar/x#${i}`, kind: 'grammar' as const, refId: 'x', title: 'X', prompt: '', given: '', expected: '', explanation: '' }));
    useProgress.getState().addMistakes(many);
    expect(useProgress.getState().mistakes).toHaveLength(400);
  });

  it('saves, replaces and deletes drafts', () => {
    const { saveDraft } = useProgress.getState();
    saveDraft('writing/task2/w1', 'Some people think');
    expect(useProgress.getState().drafts['writing/task2/w1']).toEqual({ text: 'Some people think', at: at(27).getTime() });
    saveDraft('writing/task2/w1', 'Some people think that');
    expect(useProgress.getState().drafts['writing/task2/w1']?.text).toBe('Some people think that');
    saveDraft('writing/task2/w1', '   ');
    expect(useProgress.getState().drafts).toEqual({});
  });

  it('keeps only the newest drafts and half-finished sets', () => {
    for (let i = 0; i < 45; i += 1) {
      vi.setSystemTime(at(27, 10, 0).getTime() + i * 1000);
      useProgress.getState().saveDraft(`writing/task2/w${i}`, `draft ${i}`);
      useProgress.getState().saveInProgress(`reading/r${i}`, { answers: { 1: 'A' }, elapsed: i });
    }
    const drafts = Object.keys(useProgress.getState().drafts);
    expect(drafts).toHaveLength(40);
    expect(drafts).toContain('writing/task2/w44');
    expect(drafts).not.toContain('writing/task2/w0');
    const sets = Object.keys(useProgress.getState().inProgress);
    expect(sets).toHaveLength(20);
    expect(sets).toContain('reading/r44');
    useProgress.getState().clearInProgress('reading/r44');
    expect(Object.keys(useProgress.getState().inProgress)).not.toContain('reading/r44');
  });

  it('drops malformed records when hydrating', async () => {
    const state = {
      attempts: [{ id: 'ok', kind: 'reading', refId: 'r1', title: 'R', at: 5, seconds: 10, xp: 12, correct: 3, total: 5 }, { kind: 'flying', refId: 'x' }, null, 'junk'],
      best: { 'reading/r1': { pct: 4, at: 5, count: 0 }, bad: 'nope' },
      done: { 'reading/r1': 5, bad: 'x' },
      mistakes: [{ key: 'k', kind: 'reading' }, { nokey: true }],
      drafts: { a: { text: 'hi', at: 1 }, b: { text: 5 } },
      inProgress: { a: { answers: { 1: 'A', 2: 7 }, elapsed: 3, at: 1 }, b: 'x' },
      bookmarks: 'none',
    };
    window.localStorage.setItem('c9.progress', JSON.stringify({ state, version: 1 }));
    await useProgress.persist.rehydrate();
    const p = useProgress.getState();
    expect(p.attempts.map((a) => a.id)).toEqual(['ok']);
    expect(p.best).toEqual({ 'reading/r1': { pct: 1, at: 5, count: 1 } });
    expect(p.done).toEqual({ 'reading/r1': 5 });
    expect(p.mistakes).toHaveLength(1);
    expect(p.mistakes[0]).toMatchObject({ key: 'k', title: '', resolved: false });
    expect(p.drafts).toEqual({ a: { text: 'hi', at: 1 } });
    expect(p.inProgress).toEqual({ a: { answers: { 1: 'A' }, elapsed: 3, at: 1 } });
    expect(p.bookmarks).toEqual({});
    expect(() => reading()).not.toThrow();
  });
});

describe('game store', () => {
  it('rolls the streak day by day and celebrates milestones', () => {
    reading();
    expect(useGame.getState().streak).toMatchObject({ current: 1, best: 1, lastDay: '2026-11-27' });
    vi.setSystemTime(at(27, 15));
    reading({ refId: 'ac-t01-p2' });
    expect(useGame.getState().streak.current).toBe(1);
    vi.setSystemTime(at(28));
    reading();
    expect(useGame.getState().streak.current).toBe(2);
    expect(events.some((e) => e.type === 'streak')).toBe(false);
    vi.setSystemTime(at(29));
    reading();
    expect(useGame.getState().streak).toMatchObject({ current: 3, best: 3, lastDay: '2026-11-29' });
    expect(events.filter((e) => e.type === 'streak')).toEqual([expect.objectContaining({ days: 3, milestone: true, frozen: false, title: '3 day streak' })]);
    expect(useGame.getState().badges['streak-3']).toBeDefined();
  });

  it('carries the streak over a month boundary and uses the starting freeze for one missed day', () => {
    reading(); // 27 Nov
    vi.setSystemTime(at(28));
    reading();
    vi.setSystemTime(at(30)); // 29 Nov missed: the freeze covers it
    reading();
    expect(useGame.getState().streak).toMatchObject({ current: 3, freezes: 0, lastDay: '2026-11-30' });
    expect(events.find((e) => e.type === 'streak')).toMatchObject({ frozen: true, days: 3 });
    vi.setSystemTime(new Date(2026, 11, 1, 9));
    reading();
    expect(useGame.getState().streak).toMatchObject({ current: 4, lastDay: '2026-12-01' });
    vi.setSystemTime(new Date(2026, 11, 3, 9)); // 2 Dec missed, no freeze left
    reading();
    expect(useGame.getState().streak).toMatchObject({ current: 1, best: 4, lastDay: '2026-12-03' });
  });

  it('celebrates the daily goal once', () => {
    useProfile.getState().updateProfile({ dailyGoalMin: 10 });
    reading({ seconds: 400 });
    expect(events.some((e) => e.type === 'goal')).toBe(false);
    vi.setSystemTime(at(27, 11));
    reading({ seconds: 250 });
    expect(events.filter((e) => e.type === 'goal')).toEqual([expect.objectContaining({ minutes: 10, title: 'Daily goal reached' })]);
    expect(useGame.getState().counters['goal.days']).toBe(1);
    vi.setSystemTime(at(27, 12));
    reading({ seconds: 900 });
    expect(events.filter((e) => e.type === 'goal')).toHaveLength(1);
    expect(useGame.getState().counters['goal.days']).toBe(1);
    expect(useGame.getState().days['2026-11-27']?.seconds).toBe(1550);
  });

  it('announces a level-up', () => {
    useGame.getState().addXp(95);
    expect(events.some((e) => e.type === 'level')).toBe(false);
    useGame.getState().addXp(10);
    expect(events.filter((e) => e.type === 'level')).toEqual([expect.objectContaining({ level: 2, levelTitle: 'Runway', title: 'Level 2' })]);
  });

  it('counts a bare addXp as one activity', () => {
    useGame.getState().addXp(15, { seconds: 90, kind: 'game' });
    const game = useGame.getState();
    expect(game.xp - questBonus()).toBe(15);
    expect(game.counters).toMatchObject({ activities: 1, 'game.sets': 1, seconds: 90 });
    expect(game.days['2026-11-27']).toMatchObject({ seconds: 90, activities: 1 });
    expect(game.days['2026-11-27']?.xp).toBe(game.xp);
    expect(game.streak.current).toBe(1);
  });

  it('bumps counters without touching the streak or the day log', () => {
    useGame.getState().bump('pronunciation.words');
    useGame.getState().bump('pronunciation.words', 4);
    const game = useGame.getState();
    expect(game.counters['pronunciation.words']).toBe(5);
    expect(game.today).toMatchObject({ day: '2026-11-27', counters: { 'pronunciation.words': 5 } });
    expect(game.streak.current).toBe(0);
    expect(game.days).toEqual({});
    expect(game.xp).toBe(0);
  });

  it('starts a fresh tally on a new day', () => {
    reading();
    expect(useGame.getState().today.counters['reading.sets']).toBe(1);
    vi.setSystemTime(at(28));
    useProgress.getState().recordAttempt({ kind: 'listening', refId: 'l1', title: 'Part 1', seconds: 100, correct: 5, total: 10 });
    const game = useGame.getState();
    expect(game.today.day).toBe('2026-11-28');
    expect(game.today.counters['reading.sets']).toBeUndefined();
    expect(game.today.counters['listening.sets']).toBe(1);
    expect(game.counters).toMatchObject({ 'reading.sets': 1, 'listening.sets': 1, activities: 2 });
    expect(Object.keys(game.days)).toEqual(['2026-11-27', '2026-11-28']);
  });

  it('awards time-of-day badges', () => {
    vi.setSystemTime(at(27, 6, 30));
    reading();
    expect(useGame.getState().badges['early-bird']).toBeDefined();
    expect(useGame.getState().badges['night-owl']).toBeUndefined();
    vi.setSystemTime(at(27, 23, 10));
    reading({ refId: 'late' });
    expect(useGame.getState().badges['night-owl']).toBeDefined();
  });

  it('awards the four-skills badge and the comeback badge', () => {
    const record = useProgress.getState().recordAttempt;
    record({ kind: 'listening', refId: 'l1', title: 'L', seconds: 60, correct: 5, total: 10 });
    record({ kind: 'reading', refId: 'r1', title: 'R', seconds: 60, correct: 5, total: 10 });
    record({ kind: 'writing', refId: 'task1/w1', title: 'W', seconds: 60 });
    expect(useGame.getState().badges['four-winds']).toBeUndefined();
    record({ kind: 'speaking', refId: 'part1/s1', title: 'S', seconds: 60 });
    expect(useGame.getState().badges['four-winds']).toBeDefined();
    expect(useGame.getState().badges.comeback).toBeUndefined();
    vi.setSystemTime(new Date(2026, 11, 6, 10));
    record({ kind: 'reading', refId: 'r2', title: 'R2', seconds: 60, correct: 5, total: 10 });
    expect(useGame.getState().counters.comeback).toBe(1);
    expect(useGame.getState().badges.comeback).toBeDefined();
  });

  it('awards band badges from the estimate passed in by recordAttempt', () => {
    for (let i = 0; i < 3; i += 1) {
      vi.setSystemTime(at(27, 10, i));
      useProgress.getState().recordAttempt({ kind: 'listening', refId: `l${i}`, title: 'L', seconds: 60, correct: 31, total: 40 });
      expect(useGame.getState().badges['band-7'] !== undefined).toBe(i === 2);
    }
    expect(useGame.getState().badges['band-8']).toBeUndefined();
  });

  it('lists earned badges newest first and builds a badge context', () => {
    reading();
    vi.setSystemTime(at(28));
    useProgress.getState().recordAttempt({ kind: 'listening', refId: 'l1', title: 'L', seconds: 60, correct: 5, total: 10 });
    const earned = earnedBadges(useGame.getState().badges);
    expect(earned[0]?.badge.id).toBe('listening-1');
    expect(earned.map((e) => e.badge.id)).toEqual(expect.arrayContaining(['first-flight', 'reading-1']));
    expect(earnedBadges({ 'no-such-badge': 1 })).toEqual([]);
    const context = badgeContext(useGame.getState(), { band: 6.5 });
    expect(context).toMatchObject({ xp: useGame.getState().xp, streak: 2, band: 6.5, hour: null });
    expect(context.today['listening.sets']).toBe(1);
    expect(badgeContext(useGame.getState(), { today: '2026-12-25' }).today).toEqual({});
    expect(context.counters['reading.sets']).toBe(1);
  });

  it('lays out the badge shelf and finds the badges that are nearly earned', () => {
    for (let i = 0; i < 8; i += 1) reading({ refId: `r${i}`, correct: 4, total: 13 });
    const { badges } = useGame.getState();
    const context = badgeContext(useGame.getState());
    const shelf = badgeShelf(badges, context);
    expect(shelf.map((g) => g.group)).toEqual(Object.keys(BADGE_GROUPS).filter((g) => BADGES.some((b) => b.group === g)));
    expect(shelf.reduce((sum, g) => sum + g.items.length, 0)).toBe(BADGES.length);
    const readingGroup = shelf.find((g) => g.group === 'reading');
    expect(readingGroup).toMatchObject({ title: 'Reading', earned: 1 });
    expect(readingGroup?.items.map((i) => [i.badge.id, i.value, i.target, i.earnedAt !== null])).toEqual([
      ['reading-1', 1, 1, true], ['reading-10', 8, 10, false], ['reading-30', 8, 30, false],
    ]);
    const near = closestBadges(badges, context);
    expect(near[0]?.badge.id).toBe('reading-10'); // 80% of the way there
    expect(near.every((i) => i.earnedAt === null && i.pct > 0 && i.pct < 1)).toBe(true);
    expect(near.map((i) => i.pct)).toEqual([...near.map((i) => i.pct)].sort((a, b) => b - a));
    expect(closestBadges(badges, context, 1)).toHaveLength(1);
    // Level 1 is where everyone starts, so a brand-new learner is not "a fifth of the way" to anything.
    expect(closestBadges({}, badgeContext(initialGame()))).toEqual([]);
  });

  it('measures level and band badges from where their scale starts', () => {
    const shelfFor = (ctx: ReturnType<typeof badgeContext>) => new Map(badgeShelf({}, ctx).flatMap((g) => g.items).map((i) => [i.badge.id, i]));
    const fresh = shelfFor(badgeContext(initialGame()));
    expect(fresh.get('level-5')).toMatchObject({ value: 1, target: 5, pct: 0 });
    // A band-5 learner is not 71% of the way to band 7: the bar covers the last two bands.
    const band5 = shelfFor(badgeContext(initialGame(), { band: 5 }));
    expect(band5.get('band-7')?.pct).toBe(0);
    expect(band5.get('band-8')?.pct).toBe(0);
    const band65 = shelfFor(badgeContext(initialGame(), { band: 6.5 }));
    expect(band65.get('band-7')).toMatchObject({ value: 6.5, target: 7, pct: 0.75 });
    expect(band65.get('band-8')?.pct).toBe(0.25);
    expect(closestBadges({}, badgeContext(initialGame(), { band: 5 }))).toEqual([]);
    expect(closestBadges({}, badgeContext(initialGame(), { band: 6.5 })).map((i) => i.badge.id)).toEqual(['band-7', 'band-8']);
    // Level 4 of 5 is three quarters of the climb from level 1.
    expect(shelfFor(badgeContext({ ...initialGame(), xp: 450 })).get('level-5')?.pct).toBe(0.75);
  });

  it('cleans damaged saved game data', async () => {
    const state = { xp: -40, days: { '2026-11-01': { xp: 'lots', seconds: 30 }, bad: 5 }, streak: { current: 3, best: 1, lastDay: 'yesterday', freezes: 9 }, badges: { a: 1, b: 'x' }, counters: { n: 2, m: null }, today: { day: 4, counters: [], quests: ['a', 7] } };
    window.localStorage.setItem('c9.game', JSON.stringify({ state, version: 1 }));
    await useGame.persist.rehydrate();
    const game = useGame.getState();
    expect(game.xp).toBe(0);
    expect(game.days).toEqual({ '2026-11-01': { xp: 0, seconds: 30, activities: 0 } });
    expect(game.streak).toEqual({ current: 3, best: 3, lastDay: null, freezes: 2 });
    expect(game.badges).toEqual({ a: 1 });
    expect(game.counters).toEqual({ n: 2 });
    expect(game.today).toEqual({ day: null, counters: {}, quests: ['a'] });
    expect(() => useGame.getState().addXp(10)).not.toThrow();
  });
});

describe('daily quests in the game store', () => {
  const env: GameEnv = { now: at(27).getTime(), dailyGoalMin: 10, module: 'academic', grammarLessons: 0 };

  it('pays a quest once, the moment it is complete', () => {
    const quests = dailyQuests('2026-11-27', 'academic');
    const quest = quests[0] as Quest;
    // Feed the quest's own metric through the reducer until it completes.
    const counters: Record<string, number> = quest.metric === 'minutes' ? { seconds: quest.target * 60 } : quest.metric === 'skills' ? { 'reading.sets': 1, 'listening.sets': 1 } : { [quest.metric]: quest.target };
    const almost = quest.metric === 'minutes' || quest.metric === 'skills' || quest.target === 1 ? null : { [quest.metric]: quest.target - 1 };
    let data = initialGame();
    if (almost) {
      const step = applyActivity(data, { counters: almost, practice: false }, env);
      expect(step.data.today.quests).not.toContain(quest.id);
      expect(step.data.xp).toBe(0);
      data = initialGame();
    }
    const done = applyActivity(data, { counters, practice: false }, env);
    expect(done.data.today.quests).toContain(quest.id);
    expect(done.data.xp).toBeGreaterThanOrEqual(quest.xp);
    expect(done.data.counters['quests.done']).toBeGreaterThanOrEqual(1);
    expect(done.events).toContainEqual(expect.objectContaining({ type: 'xp', source: 'quest', questId: quest.id, amount: quest.xp, title: 'Quest complete', message: quest.title }));
    const again = applyActivity(done.data, { counters, practice: false }, env);
    expect(again.data.xp).toBe(done.data.xp);
    expect(again.events.filter((e) => e.source === 'quest' && e.questId === quest.id)).toHaveLength(0);
  });

  it('can complete all three quests in a day and reports live progress', () => {
    const quests = dailyQuests('2026-11-27', 'academic');
    const everything = { seconds: 3600, activities: 9, correct: 99, perfect: 1, 'vocab.reviews': 40, 'vocab.new': 20, 'writing.words': 300, 'guide.read': 1 } as Record<string, number>;
    for (const kind of ['listening', 'reading', 'grammar', 'speaking', 'game', 'writing']) {
      everything[`${kind}.sets`] = 1;
      everything[`${kind}.pass80`] = 1;
    }
    const result = applyActivity(initialGame(), { counters: everything, practice: true }, env);
    expect(result.data.today.quests.slice().sort()).toEqual(quests.map((q) => q.id).sort());
    expect(result.data.xp).toBe(quests.reduce((sum, q) => sum + q.xp, 0));
    expect(result.data.days['2026-11-27']?.xp).toBe(result.data.xp);
    expect(result.data.counters['quests.done']).toBe(3);

    const view = questsToday(result.data, 'academic', '2026-11-27');
    expect(view).toHaveLength(3);
    expect(view.every((q) => q.done && q.claimed && q.pct === 1)).toBe(true);
    const tomorrow = questsToday(result.data, 'academic', '2026-11-28');
    expect(tomorrow.every((q) => !q.done && !q.claimed && q.value === 0)).toBe(true);
    const untouched = questsToday(initialGame(), 'academic', '2026-11-27');
    expect(untouched.map((q) => q.quest.id)).toEqual(quests.map((q) => q.id));
    expect(untouched.every((q) => q.pct === 0)).toBe(true);
  });

  it('is a pure reducer', () => {
    const before = initialGame();
    const snapshot = JSON.stringify(before);
    const a = applyActivity(before, { xp: 30, seconds: 120, attempt: { kind: 'reading', correct: 9, total: 10 }, practice: true }, env);
    const b = applyActivity(before, { xp: 30, seconds: 120, attempt: { kind: 'reading', correct: 9, total: 10 }, practice: true }, env);
    expect(JSON.stringify(before)).toBe(snapshot);
    expect(a).toEqual(b);
    expect(a.data.counters).toMatchObject({ activities: 1, 'reading.sets': 1, 'reading.pass80': 1, correct: 9, seconds: 120 });
  });
});

describe('srs store', () => {
  it('grades a new card, logs it and feeds the counters without awarding activity XP', () => {
    const card = useSrs.getState().grade('core/analyse', 'good');
    expect(card).toMatchObject({ interval: 1, stage: 'review', reps: 1 });
    expect(useSrs.getState().cards['core/analyse']).toEqual(card);
    expect(useSrs.getState().log['2026-11-27']).toEqual({ reviews: 1, fresh: 1 });
    const game = useGame.getState();
    expect(game.counters).toMatchObject({ 'vocab.reviews': 1, 'vocab.new': 1, 'vocab.learned': 1 });
    expect(game.counters.activities).toBeUndefined();
    expect(game.xp).toBe(questBonus());
    expect(game.streak.current).toBe(1);
    expect(game.days['2026-11-27']).toBeDefined();
  });

  it('counts a word as learned only once', () => {
    const { grade } = useSrs.getState();
    // Each review happens a little later than the last (an instant repeat is a double tap, see below).
    const later = () => vi.setSystemTime(Date.now() + 5000);
    grade('core/assess', 'again');
    expect(useGame.getState().counters['vocab.learned']).toBeUndefined();
    later();
    grade('core/assess', 'good');
    expect(useGame.getState().counters['vocab.learned']).toBe(1);
    later();
    grade('core/assess', 'again'); // lapse
    later();
    grade('core/assess', 'good'); // relearned
    expect(useGame.getState().counters['vocab.learned']).toBe(1);
    expect(useGame.getState().counters['vocab.reviews']).toBe(4);
    expect(useGame.getState().counters['vocab.new']).toBe(1);
    expect(useSrs.getState().log['2026-11-27']).toEqual({ reviews: 4, fresh: 1 });
    expect(useSrs.getState().cards['core/assess']?.lapses).toBe(1);
  });

  it('ignores a double tap on a rating button', () => {
    const { grade } = useSrs.getState();
    const first = grade('core/quick', 'good');
    vi.setSystemTime(Date.now() + 300);
    expect(grade('core/quick', 'easy')).toBe(first);
    expect(useSrs.getState().cards['core/quick']).toBe(first);
    expect(useSrs.getState().log['2026-11-27']).toEqual({ reviews: 1, fresh: 1 });
    expect(useGame.getState().counters['vocab.reviews']).toBe(1);
    // A real second look, a moment later, is graded as usual.
    vi.setSystemTime(Date.now() + 2000);
    expect(grade('core/quick', 'good')).not.toBe(first);
    expect(useGame.getState().counters['vocab.reviews']).toBe(2);
  });

  it('forgets cards and clamps the daily limit', () => {
    const { grade, forget, setNewPerDay } = useSrs.getState();
    grade('core/a', 'good');
    forget('core/a');
    forget('core/never-seen');
    expect(useSrs.getState().cards).toEqual({});
    expect(useSrs.getState().newPerDay).toBe(10);
    setNewPerDay(20);
    expect(useSrs.getState().newPerDay).toBe(20);
    setNewPerDay(500);
    expect(useSrs.getState().newPerDay).toBe(50);
    setNewPerDay(0); // pauses new cards
    expect(useSrs.getState().newPerDay).toBe(0);
    expect(newLeftToday({}, 0, '2026-11-27')).toBe(0);
    setNewPerDay(Number.NaN);
    expect(useSrs.getState().newPerDay).toBe(10);
  });

  it('caps intervals when a test date is close', () => {
    useSrs.setState({ cards: { 'core/a': { due: at(27).getTime(), interval: 4, ease: 2.5, reps: 3, lapses: 0, stage: 'review', lastAt: at(23).getTime() } } });
    useProfile.getState().updateProfile({ testDate: '2026-12-17' }); // 20 days away -> cap of 5 days
    expect(useSrs.getState().grade('core/a', 'good').interval).toBe(5);
    useProfile.getState().updateProfile({ testDate: null });
    useSrs.setState({ cards: { 'core/a': { due: at(27).getTime(), interval: 4, ease: 2.5, reps: 3, lapses: 0, stage: 'review', lastAt: at(23).getTime() } } });
    expect(useSrs.getState().grade('core/a', 'good').interval).toBe(10);
  });

  it('finds due cards, most overdue first, optionally per deck', () => {
    const now = at(27).getTime();
    const card = (due: number, interval: number) => ({ due, interval, ease: 2.5, reps: 2, lapses: 0, stage: interval >= 21 ? ('mastered' as const) : interval >= 1 ? ('review' as const) : ('learning' as const), lastAt: now - DAY });
    const cards = {
      'core/late': card(now - 3 * DAY, 2),
      'core/today-later': card(at(27, 20).getTime(), 1),
      'core/learning-soon': card(now + 5 * 60_000, 0),
      'core/learning-ready': card(now - 60_000, 0),
      'core/next-week': card(now + 6 * DAY, 30),
      'topic/due': card(now - DAY, 5),
    };
    expect(dueKeys(cards, now)).toEqual(['core/late', 'topic/due', 'core/learning-ready', 'core/today-later']);
    expect(dueKeys(cards, now, 'core')).toEqual(['core/late', 'core/learning-ready', 'core/today-later']);
    expect(dueKeys(cards, now, 'topic')).toEqual(['topic/due']);
    expect(dueKeys(cards, now, 'cor')).toEqual([]);
    expect(dueKeys({}, now)).toEqual([]);

    expect(deckStats(cards, 'core', ['late', 'today-later', 'learning-soon', 'learning-ready', 'next-week', 'unseen-1', 'unseen-2'], now)).toEqual({ fresh: 2, learning: 2, review: 2, mastered: 1, due: 3 });
    expect(deckStats(cards, 'empty', [], now)).toEqual({ fresh: 0, learning: 0, review: 0, mastered: 0, due: 0 });
    expect(srsSummary(cards, now)).toEqual({ total: 6, learning: 2, review: 3, mastered: 1, due: 4 });

    const forecast = reviewForecast(cards, 7, now);
    expect(forecast).toHaveLength(7);
    expect(forecast[0]).toEqual({ day: '2026-11-27', count: 5 });
    expect(forecast[6]).toEqual({ day: '2026-12-03', count: 1 });
    expect(forecast.reduce((sum, d) => sum + d.count, 0)).toBe(6);
  });

  it('tracks the new-card allowance', () => {
    expect(newLeftToday({}, 10, '2026-11-27')).toBe(10);
    expect(newLeftToday({ '2026-11-27': { reviews: 9, fresh: 4 } }, 10, '2026-11-27')).toBe(6);
    expect(newLeftToday({ '2026-11-27': { reviews: 30, fresh: 14 } }, 10, '2026-11-27')).toBe(0);
    expect(newLeftToday({ '2026-11-26': { reviews: 30, fresh: 14 } }, 10, '2026-11-27')).toBe(10);
  });

  it('cleans damaged cards when hydrating', async () => {
    const state = { cards: { ok: { due: 5, interval: 30, ease: 9, reps: 2.7, lapses: -1, stage: 'nonsense', lastAt: 1 }, bad: { interval: 3 }, worse: null }, log: { '2026-11-01': { reviews: 3 }, x: 1 }, newPerDay: 'many' };
    window.localStorage.setItem('c9.srs', JSON.stringify({ state, version: 1 }));
    await useSrs.persist.rehydrate();
    expect(useSrs.getState().cards).toEqual({ ok: { due: 5, interval: 30, ease: 3, reps: 2, lapses: 0, stage: 'mastered', lastAt: 1 } });
    expect(useSrs.getState().log).toEqual({ '2026-11-01': { reviews: 3, fresh: 0 } });
    expect(useSrs.getState().newPerDay).toBe(10);
  });
});

describe('backup', () => {
  function seed() {
    useProfile.getState().updateProfile({ name: 'Sam', onboarded: true, targetBand: 7.5 });
    useProfile.getState().updateSettings({ theme: 'dark' });
    reading({ correct: 13, total: 13 });
    useProgress.getState().toggleBookmark('reading/ac-t01-p1');
    useSrs.getState().grade('core/analyse', 'good');
  }

  it('exports all four stores with a version and a timestamp', () => {
    seed();
    const file = JSON.parse(exportAll()) as { app: string; version: number; exportedAt: string; stores: Record<string, Record<string, unknown>> };
    expect(file.app).toBe(BACKUP_APP);
    expect(file.version).toBe(1);
    expect(file.exportedAt).toBe(at(27).toISOString());
    expect(Object.keys(file.stores).sort()).toEqual(['game', 'profile', 'progress', 'srs']);
    expect((file.stores.profile?.profile as { name: string }).name).toBe('Sam');
    expect(file.stores.progress?.attempts).toHaveLength(1);
    expect(Object.keys(file.stores.srs?.cards as object)).toEqual(['core/analyse']);
    expect(JSON.stringify(file)).not.toContain('recordAttempt');
    expect(backupFileName(at(5))).toBe('cloud-nine-backup-2026-11-05.json');
  });

  it('restores everything after a reset', () => {
    seed();
    const snapshot = { xp: useGame.getState().xp, badges: useGame.getState().badges, attempts: useProgress.getState().attempts, cards: useSrs.getState().cards };
    const json = exportAll();
    resetAll();
    expect(useProfile.getState().profile.onboarded).toBe(false);
    expect(useGame.getState().xp).toBe(0);
    expect(useProgress.getState().attempts).toEqual([]);
    expect(useSrs.getState().cards).toEqual({});
    expect(window.localStorage.getItem('c9.progress')).toBeNull();
    expect(window.localStorage.getItem('c9.game')).toBeNull();

    events = [];
    expect(importAll(json)).toEqual({ ok: true });
    expect(useProfile.getState().profile).toMatchObject({ name: 'Sam', onboarded: true, targetBand: 7.5 });
    expect(useProfile.getState().settings.theme).toBe('dark');
    expect(useGame.getState().xp).toBe(snapshot.xp);
    expect(useGame.getState().badges).toEqual(snapshot.badges);
    expect(useProgress.getState().attempts).toEqual(snapshot.attempts);
    expect(useProgress.getState().bookmarks).toHaveProperty(['reading/ac-t01-p1']);
    expect(useSrs.getState().cards).toEqual(snapshot.cards);
    expect(events).toEqual([]); // restoring is not an achievement
    // Already on disk, without waiting for the write-behind timer: Settings may reload straight after a restore.
    expect(JSON.parse(window.localStorage.getItem('c9.game') ?? '{}').state.xp).toBe(snapshot.xp);
    expect(typeof useProgress.getState().recordAttempt).toBe('function');
  });

  it('rejects files that are not usable backups and changes nothing', () => {
    seed();
    const xp = useGame.getState().xp;
    const good = JSON.parse(exportAll()) as Record<string, unknown>;
    const cases: [string, RegExp][] = [
      ['{broken', /could not be read/],
      ['[]', /not a Cloud Nine backup/],
      ['"hello"', /not a Cloud Nine backup/],
      [JSON.stringify({ ...good, app: 'another-app' }), /not a Cloud Nine backup/],
      [JSON.stringify({ ...good, stores: 'none' }), /not a Cloud Nine backup/],
      [JSON.stringify({ ...good, version: 99 }), /newer version/],
      [JSON.stringify({ ...good, stores: {} }), /empty/],
      [JSON.stringify({ ...good, stores: { game: [1, 2, 3] } }), /damaged/],
    ];
    for (const [json, message] of cases) {
      const result = importAll(json);
      expect(result.ok).toBe(false);
      expect(result.error).toMatch(message);
      expect(result.error).not.toMatch(/—|\bjust\b|\bsimply\b/i);
    }
    expect(useGame.getState().xp).toBe(xp);
    expect(useProfile.getState().profile.name).toBe('Sam');
  });

  it('imports a partial or odd backup defensively', () => {
    seed();
    const result = importAll(JSON.stringify({
      app: BACKUP_APP,
      version: 1,
      stores: { game: { xp: 320, streak: { current: 4 }, badges: { 'first-flight': 10, junk: 'x' }, surprise: true }, profile: { profile: { name: 'Lee', targetBand: 99 } } },
    }));
    expect(result).toEqual({ ok: true });
    const game = useGame.getState();
    expect(game.xp).toBe(320);
    expect(game.streak).toEqual({ current: 4, best: 4, lastDay: null, freezes: 1 });
    expect(game.badges).toEqual({ 'first-flight': 10 });
    expect(game.days).toEqual({});
    expect('surprise' in game).toBe(false);
    expect(useProfile.getState().profile).toMatchObject({ name: 'Lee', targetBand: 9, module: 'academic', onboarded: false });
    // stores that were not in the file are left alone
    expect(useProgress.getState().attempts).toHaveLength(1);
    expect(Object.keys(useSrs.getState().cards)).toEqual(['core/analyse']);
  });

  it('puts imported attempts back in order and slims the old ones', () => {
    const attempt = (i: number, kind: Attempt['kind'] = 'reading') => ({ id: `a${i}`, kind, refId: `r${i}`, title: `Set ${i}`, at: at(1).getTime() + i * 60_000, seconds: 60, xp: 10, correct: 5, total: 10, detail: { note: i } });
    // Oldest first, as a hand-edited or foreign file might be; one mock test among the old ones.
    const list = Array.from({ length: 100 }, (_, i) => attempt(i, i === 3 ? 'mock' : 'reading'));
    expect(importAll(JSON.stringify({ app: BACKUP_APP, version: 1, stores: { progress: { attempts: list } } }))).toEqual({ ok: true });
    const { attempts } = useProgress.getState();
    expect(attempts.map((a) => a.id).slice(0, 3)).toEqual(['a99', 'a98', 'a97']);
    expect(attempts.every((a, i) => i === 0 || (attempts[i - 1]?.at ?? 0) >= a.at)).toBe(true);
    expect(attempts.slice(0, 80).every((a) => a.detail !== undefined)).toBe(true);
    expect(attempts.slice(80).filter((a) => a.detail !== undefined).map((a) => a.id)).toEqual(['a3']); // mock tests keep detail
    expect(attempts.at(-1)).toMatchObject({ id: 'a0', correct: 5, total: 10 });
  });

  it('resets every store and its saved copy', () => {
    seed();
    resetAll();
    for (const key of ['c9.profile', 'c9.progress', 'c9.game', 'c9.srs']) expect(window.localStorage.getItem(key)).toBeNull();
    expect(useGame.getState()).toMatchObject({ xp: 0, days: {}, badges: {}, counters: {}, streak: { current: 0, best: 0, lastDay: null, freezes: 1 } });
    expect(useProgress.getState()).toMatchObject({ attempts: [], best: {}, done: {}, bookmarks: {}, mistakes: [], drafts: {}, inProgress: {} });
    expect(useSrs.getState()).toMatchObject({ cards: {}, log: {}, newPerDay: 10 });
    reading();
    flushStorage();
    expect(useGame.getState().xp).toBeGreaterThan(0);
    expect(window.localStorage.getItem('c9.game')).not.toBeNull();
  });
});
