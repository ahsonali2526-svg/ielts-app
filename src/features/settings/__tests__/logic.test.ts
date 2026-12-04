import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import manifestJson from '@/content/generated/manifest.json';
import { exportAll, resetAll, useGame, useProfile, useProgress } from '@/store';
import { appVersion, factsVerifiedDay, factsVerifiedText } from '../logic/about';
import { inspectBackup, MAX_BACKUP_CHARS, plural, restoreLosesProgress, summarise } from '../logic/backup';
import {
  BAND_MAX,
  BAND_MIN,
  bandGapNote,
  countByAccent,
  countTiles,
  formatCount,
  goalWeekNote,
  goalWord,
  HEADLINE_COUNT,
  humaniseKey,
  matchesResetWord,
  newWordsText,
  rateText,
  rateWord,
  stepBand,
  testDateNote,
  voiceCountText,
  wordBankNote,
} from '../logic/format';
import { litBars, micVerdict, MIC_VERDICT_TEXT } from '../logic/mic';
import { createSaveNotifier } from '../logic/saved';
import { activeSectionFrom, parseSection, readingLine, sectionDomId, SECTIONS } from '../logic/sections';

describe('bands', () => {
  it('steps by half bands inside the range', () => {
    expect(stepBand(6, 1)).toBe(6.5);
    expect(stepBand(6.5, -1)).toBe(6);
    expect(stepBand(BAND_MAX, 1)).toBe(BAND_MAX);
    expect(stepBand(BAND_MIN, -1)).toBe(BAND_MIN);
    expect(stepBand(6.3, 1)).toBe(7); // snapped to 6.5 first
    expect(stepBand(Number.NaN, 1)).toBe(BAND_MIN + 0.5);
  });

  it('describes the gap in plain words', () => {
    expect(bandGapNote(null, 7)).toBeNull();
    expect(bandGapNote(6.5, 7)).toBe('Half a band to climb.');
    expect(bandGapNote(6, 7)).toBe('One band to climb.');
    expect(bandGapNote(5.5, 7)).toBe('One and a half bands to climb.');
    expect(bandGapNote(5, 7)).toBe('Two bands to climb.');
    expect(bandGapNote(7.5, 7)).toMatch(/already at your target/);
  });
});

describe('goals and dates', () => {
  it('names goals and adds up the week', () => {
    expect(goalWord(10)).toBe('Steady');
    expect(goalWord(7)).toBe('');
    expect(goalWeekNote(10)).toBe('About 1 h 10 min a week');
    expect(goalWeekNote(5)).toBe('About 35 min a week');
    expect(goalWeekNote(60)).toBe('About 7 h a week');
    expect(goalWeekNote(Number.NaN)).toBe('About 0 min a week');
  });

  it('says how far away the test is', () => {
    expect(testDateNote(null)).toMatch(/Not booked/);
    expect(testDateNote(-3)).toMatch(/passed/);
    expect(testDateNote(0)).toMatch(/today/);
    expect(testDateNote(1)).toMatch(/tomorrow/);
    expect(testDateNote(9)).toBe('9 days to go.');
    expect(testDateNote(30)).toBe('30 days to go, about 4 weeks.');
  });
});

describe('speech words', () => {
  it('formats the rate', () => {
    expect(rateText(0.85)).toBe('0.85×');
    expect(rateText(Number.NaN)).toBe('1.00×');
    expect(rateWord(0.7)).toBe('Slow and clear');
    expect(rateWord(0.9)).toBe('A little slower');
    expect(rateWord(1)).toMatch(/Natural/);
    expect(rateWord(1.2)).toBe('Faster than the test');
  });

  it('counts voices by accent, skipping unknown ones', () => {
    const counted = countByAccent([{ accent: 'british' }, { accent: 'british' }, { accent: 'american' }, { accent: null }]);
    expect(counted.total).toBe(4);
    expect(counted.byAccent).toEqual({ british: 2, american: 1 });
    expect(voiceCountText(0)).toMatch(/No English voices/);
    expect(voiceCountText(1)).toBe('1 English voice on this device');
    expect(voiceCountText(1200)).toBe('1,200 English voices on this device');
  });
});

describe('flashcard pace', () => {
  it('describes the new-word pace', () => {
    expect(newWordsText(0)).toBe('Paused');
    expect(newWordsText(12)).toBe('12 a day');
    expect(wordBankNote(0, 3000)).toMatch(/paused/);
    expect(wordBankNote(10, 0)).toBe('You will meet 10 new words each day.');
    expect(wordBankNote(10, 50)).toMatch(/5 days/);
    expect(wordBankNote(10, 200)).toMatch(/3 weeks/);
    expect(wordBankNote(10, 3030)).toMatch(/10 months/);
    expect(wordBankNote(1, 3030)).toMatch(/8.3 years/);
  });
});

describe('reset word', () => {
  it('forgives case and spaces but nothing else', () => {
    expect(matchesResetWord('RESET')).toBe(true);
    expect(matchesResetWord('  reset ')).toBe(true);
    expect(matchesResetWord('rest')).toBe(false);
    expect(matchesResetWord('')).toBe(false);
  });
});

describe('content totals', () => {
  it('orders known keys, adds new ones, drops zeros and duplicates', () => {
    const tiles = countTiles({ vocabItems: 3030, questions: 1610, zero: 0, uniqueVocabTerms: 2914, brandNewThing: 4, junk: 'x' });
    expect(tiles.map((t) => t.key)).toEqual(['questions', 'vocabItems', 'brandNewThing']);
    expect(tiles[2]?.label).toBe('brand new thing');
    expect(countTiles(null)).toEqual([]);
    expect(countTiles({})).toEqual([]);
  });

  it('handles the real manifest', () => {
    const counts = (manifestJson as { counts?: Record<string, unknown> }).counts ?? {};
    const tiles = countTiles(counts);
    expect(tiles.length).toBeGreaterThanOrEqual(Math.min(HEADLINE_COUNT, Object.keys(counts).length - 1));
    for (const tile of tiles) {
      expect(tile.value).toBeGreaterThan(0);
      expect(tile.label.length).toBeGreaterThan(0);
    }
    expect(new Set(tiles.map((t) => t.key)).size).toBe(tiles.length);
  });

  it('formats numbers the British way', () => {
    expect(formatCount(32211)).toBe('32,211');
    expect(formatCount(1.5)).toBe('1.5');
    expect(humaniseKey('listening_minutes')).toBe('listening minutes');
    expect(humaniseKey('part1Topics')).toBe('part1 topics');
  });
});

describe('microphone check', () => {
  it('gives a verdict from the peak level', () => {
    expect(micVerdict(0)).toBe('silent');
    expect(micVerdict(0.1)).toBe('quiet');
    expect(micVerdict(0.6)).toBe('good');
    expect(micVerdict(Number.NaN)).toBe('silent');
    for (const v of ['silent', 'quiet', 'good'] as const) expect(MIC_VERDICT_TEXT[v].title).not.toMatch(/—/);
  });

  it('lights meter bars on a square-root curve, inside the range', () => {
    expect(litBars(0, 18)).toBe(0);
    expect(litBars(1, 18)).toBe(18);
    expect(litBars(0.25, 18)).toBe(9);
    expect(litBars(5, 18)).toBe(18);
    expect(litBars(-1, 18)).toBe(0);
    expect(litBars(Number.NaN, 10)).toBe(0);
  });
});

describe('sections', () => {
  it('puts the reading line a third down, clamped for tiny and huge screens', () => {
    expect(readingLine(844)).toBe(280);
    expect(readingLine(600)).toBe(210);
    expect(readingLine(300)).toBe(160);
    expect(readingLine(Number.NaN)).toBe(160);
  });

  it('parses deep links', () => {
    expect(parseSection('data')).toBe('data');
    expect(parseSection(' DATA ')).toBe('data');
    expect(parseSection('nope')).toBeNull();
    expect(parseSection(null)).toBeNull();
    expect(sectionDomId('about')).toBe('settings-about');
    expect(SECTIONS.map((s) => s.id)).toEqual(['profile', 'appearance', 'sound', 'learning', 'reminders', 'data', 'about']);
  });

  it('finds the section being read', () => {
    const tops = [
      { id: 'profile' as const, top: -400 },
      { id: 'appearance' as const, top: 100 },
      { id: 'sound' as const, top: 900 },
    ];
    expect(activeSectionFrom(tops, 180)).toBe('appearance');
    expect(activeSectionFrom(tops, 50)).toBe('profile');
    expect(activeSectionFrom([], 180)).toBeNull();
    expect(activeSectionFrom([{ id: 'data', top: 500 }], 180)).toBe('data');
  });
});

describe('save notifier', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('debounces, flushes and cancels', () => {
    const notify = vi.fn();
    const saver = createSaveNotifier(500, notify);
    saver.schedule('a');
    saver.schedule('b');
    vi.advanceTimersByTime(499);
    expect(notify).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenLastCalledWith('b');

    saver.schedule('c');
    saver.flush();
    expect(notify).toHaveBeenLastCalledWith('c');
    saver.flush(); // nothing waiting
    expect(notify).toHaveBeenCalledTimes(2);

    saver.schedule('d');
    saver.cancel();
    vi.advanceTimersByTime(1000);
    expect(notify).toHaveBeenCalledTimes(2);
  });
});

describe('about', () => {
  it('reads the version and the facts date defensively', () => {
    expect(appVersion('1.2.3')).toBe('1.2.3');
    expect(appVersion('2.0.0-beta.1')).toBe('2.0.0-beta.1');
    expect(appVersion(null)).toBe('');
    expect(appVersion('not a version')).toBe('');
    expect(appVersion()).toMatch(/^\d/);
    expect(factsVerifiedDay({ lastVerified: '2026-11-27' })).toBe('2026-11-27');
    expect(factsVerifiedDay({ lastVerified: 'soon' })).toBeNull();
    expect(factsVerifiedDay(null)).toBeNull();
    expect(factsVerifiedText({})).toBe('Date not recorded');
    expect(factsVerifiedText({ lastVerified: '2026-11-27' })).toBe('27 November 2026');
    expect(factsVerifiedDay()).not.toBeNull();
  });
});

describe('backups', () => {
  beforeEach(() => resetAll());

  it('summarises a real export', () => {
    useProfile.getState().updateProfile({ name: 'Sam', module: 'general' });
    useProgress.getState().recordAttempt({ kind: 'reading', refId: 'ac-t01-p1', title: 'Tea', seconds: 600, correct: 10, total: 13 });
    const check = inspectBackup(exportAll());
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.summary.name).toBe('Sam');
    expect(check.summary.module).toBe('general');
    expect(check.summary.attempts).toBe(1);
    expect(check.summary.xp).toBe(useGame.getState().xp);
    expect(check.summary.xp).toBeGreaterThan(0);
    expect(check.summary.stores).toEqual(['profile', 'progress', 'game', 'srs']);
    expect(check.summary.exportedAt).not.toBeNull();
  });

  it('refuses wrong files with friendly reasons', () => {
    expect(inspectBackup('')).toMatchObject({ ok: false, error: expect.stringMatching(/empty/) });
    expect(inspectBackup('{not json')).toMatchObject({ ok: false, error: expect.stringMatching(/could not be read/) });
    expect(inspectBackup('{"app":"other","stores":{}}')).toMatchObject({ ok: false, error: expect.stringMatching(/not a Cloud Nine backup/) });
    expect(inspectBackup('{"app":"cloud-nine-ielts","version":999,"stores":{"profile":{}}}')).toMatchObject({ ok: false, error: expect.stringMatching(/newer version/) });
    expect(inspectBackup('{"app":"cloud-nine-ielts","stores":{}}')).toMatchObject({ ok: false, error: 'That backup is empty.' });
    expect(inspectBackup('{"app":"cloud-nine-ielts","stores":{"game":[1,2]}}')).toMatchObject({ ok: false, error: expect.stringMatching(/damaged/) });
    expect(inspectBackup(' '.repeat(MAX_BACKUP_CHARS + 1))).toMatchObject({ ok: false });
  });

  it('copes with odd values inside a backup', () => {
    const s = summarise({ profile: { profile: { name: 42, module: 'x' } }, game: { xp: -5, badges: { a: 1, b: 2 } } }, null);
    expect(s).toMatchObject({ name: '', module: null, xp: 0, badges: 2, attempts: 0, stores: ['profile', 'game'] });
  });

  it('warns when a restore would lose progress', () => {
    const base = summarise({});
    expect(restoreLosesProgress({ ...base, xp: 10 }, { ...base, xp: 100 })).toBe(true);
    expect(restoreLosesProgress({ ...base, xp: 100, attempts: 3 }, { ...base, xp: 100, attempts: 3 })).toBe(false);
    expect(restoreLosesProgress({ ...base, words: 1 }, { ...base, words: 2 })).toBe(true);
  });

  it('pluralises', () => {
    expect(plural(1, 'activity', 'activities')).toBe('1 activity');
    expect(plural(1240, 'word')).toBe('1,240 words');
  });
});
