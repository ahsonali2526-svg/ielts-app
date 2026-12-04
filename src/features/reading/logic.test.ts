import { describe, expect, it } from 'vitest';
import { manifest, QUESTION_TYPES, type ArticleEntry, type QuestionType, type ReadingEntry } from '@/content';
import { rawToBand } from '@/lib/scoring';
import {
  resumeMode,
  activeFilterCount, bandFor, clearFilters, eyebrowFor, FAMILY, filterChoices, filterSets, filtersToParams, groupByTest, guideArticleFor,
  hubStats, nextSetId, nextUp, parseFilters, partLabel, progressKey, readingMinutes, scaledTo40, setsForModule, setStatus, sortSets,
  verdictFor, type HubFilters, type ProgressView,
} from './logic';

const entry = (id: string, extra: Partial<ReadingEntry> = {}): ReadingEntry => ({
  id, file: `reading/${id}.json`, module: 'academic', test: 1, part: 1, title: id, blurb: `About ${id}`, topic: 'science',
  difficulty: 2, questions: 13, words: 850, types: ['true-false-not-given'], ...extra,
});

const BANK: ReadingEntry[] = [
  entry('ac-t02-p2', { test: 2, part: 2, difficulty: 3, types: ['matching-headings', 'summary-completion'] }),
  entry('ac-t01-p1', { types: ['true-false-not-given', 'sentence-completion'] }),
  entry('ac-t01-p2', { part: 2, difficulty: 1, types: ['multiple-choice'] }),
  entry('ac-t02-p1', { test: 2, types: ['matching-headings'] }),
  entry('gt-t01-s1', { module: 'general', types: ['short-answer'] }),
];

const empty: ProgressView = { best: {}, inProgress: {} };
const noFilters: HubFilters = { module: 'academic', test: null, part: null, difficulty: null, type: null, status: null };
const done = (pct: number, at = 1) => ({ pct, at, count: 1 });

describe('labels', () => {
  it('builds progress keys and eyebrows', () => {
    expect(progressKey('ac-t01-p1')).toBe('reading/ac-t01-p1');
    expect(partLabel('academic', 2)).toBe('Passage 2');
    expect(partLabel('general', 3)).toBe('Section 3');
    expect(eyebrowFor({ module: 'general', test: 4, part: 1 })).toBe('General Training · Test 4 · Section 1');
  });

  it('estimates reading minutes, never below one', () => {
    expect(readingMinutes(0)).toBe(1);
    expect(readingMinutes(900)).toBe(5);
  });
});

describe('sorting and filtering', () => {
  it('sorts in exam order and keeps one module', () => {
    expect(sortSets(BANK).map((e) => e.id)).toEqual(['ac-t01-p1', 'gt-t01-s1', 'ac-t01-p2', 'ac-t02-p1', 'ac-t02-p2']);
    expect(setsForModule(BANK, 'academic').map((e) => e.id)).toEqual(['ac-t01-p1', 'ac-t01-p2', 'ac-t02-p1', 'ac-t02-p2']);
    expect(setsForModule(BANK, 'general').map((e) => e.id)).toEqual(['gt-t01-s1']);
  });

  it('works out status from progress, in progress winning over done', () => {
    const progress: ProgressView = { best: { 'reading/a': done(0.5) }, inProgress: { 'reading/a': { answers: {}, elapsed: 3, at: 1 } } };
    expect(setStatus('a', progress)).toBe('started');
    expect(setStatus('a', { ...progress, inProgress: {} })).toBe('done');
    expect(setStatus('b', progress)).toBe('new');
  });

  it('applies every filter', () => {
    const ids = (f: Partial<HubFilters>, p = empty) => filterSets(BANK, { ...noFilters, ...f }, p).map((e) => e.id);
    expect(ids({})).toHaveLength(4);
    expect(ids({ test: 2 })).toEqual(['ac-t02-p1', 'ac-t02-p2']);
    expect(ids({ part: 2 })).toEqual(['ac-t01-p2', 'ac-t02-p2']);
    expect(ids({ difficulty: 1 })).toEqual(['ac-t01-p2']);
    expect(ids({ type: 'matching-headings' })).toEqual(['ac-t02-p1', 'ac-t02-p2']);
    expect(ids({ status: 'done' }, { best: { 'reading/ac-t01-p2': done(1) }, inProgress: {} })).toEqual(['ac-t01-p2']);
    expect(ids({ module: 'general', type: 'short-answer' })).toEqual(['gt-t01-s1']);
  });

  it('counts and clears filters, keeping the module', () => {
    const f: HubFilters = { module: 'general', test: 1, part: null, difficulty: 2, type: 'short-answer', status: null };
    expect(activeFilterCount(f)).toBe(3);
    expect(clearFilters(f)).toEqual({ ...noFilters, module: 'general' });
    expect(activeFilterCount(clearFilters(f))).toBe(0);
  });

  it('groups by test', () => {
    expect(groupByTest(setsForModule(BANK, 'academic')).map((g) => [g.test, g.sets.length])).toEqual([[1, 2], [2, 2]]);
    expect(groupByTest([])).toEqual([]);
  });

  it('offers only filter values that exist, types by frequency', () => {
    const c = filterChoices(BANK, 'academic');
    expect(c.tests).toEqual([1, 2]);
    expect(c.parts).toEqual([1, 2]);
    expect(c.difficulties).toEqual([1, 2, 3]);
    expect(c.types[0]).toEqual({ type: 'matching-headings', count: 2 });
    expect(c.types.map((t) => t.type)).toContain('multiple-choice');
    expect(filterChoices([], 'general')).toEqual({ tests: [], parts: [], difficulties: [], types: [] });
  });
});

describe('query string', () => {
  const known: QuestionType[] = ['matching-headings', 'short-answer'];
  it('round-trips filters, leaving the default module out', () => {
    const f: HubFilters = { module: 'general', test: 3, part: 2, difficulty: 1, type: 'short-answer', status: 'started' };
    const params = filtersToParams(f, 'academic');
    expect(params).toEqual({ m: 'general', test: '3', part: '2', level: '1', type: 'short-answer', status: 'started' });
    expect(parseFilters(new URLSearchParams(params), 'academic', known)).toEqual(f);
    expect(filtersToParams(noFilters, 'academic')).toEqual({});
  });

  it('ignores junk', () => {
    const p = new URLSearchParams({ m: 'x', test: '-1', part: '9', level: 'abc', type: 'nonsense', status: 'maybe' });
    expect(parseFilters(p, 'general', known)).toEqual({ ...noFilters, module: 'general' });
  });
});

describe('stats and picks', () => {
  it('summarises attempts for the module only', () => {
    const attempts = [
      { kind: 'reading', refId: 'ac-t01-p1', at: 3, seconds: 600, correct: 10, total: 13 },
      { kind: 'reading', refId: 'ac-t01-p2', at: 2, seconds: 300, correct: 13, total: 13 },
      { kind: 'reading', refId: 'gt-t01-s1', at: 1, seconds: 900, correct: 0, total: 13 },
      { kind: 'listening', refId: 'ac-t01-p1', at: 1, seconds: 900, correct: 0, total: 10 },
    ];
    const progress: ProgressView = { best: { 'reading/ac-t01-p1': done(10 / 13), 'reading/ac-t01-p2': done(1) }, inProgress: { 'reading/ac-t02-p1': { answers: { 1: 'A' }, elapsed: 10, at: 1 } } };
    const s = hubStats(BANK, 'academic', attempts, progress);
    expect(s.total).toBe(4);
    expect(s.done).toBe(2);
    expect(s.started).toBe(1);
    expect(s.attempts).toBe(2);
    expect(s.minutes).toBe(15);
    expect(s.avgPct).toBeCloseTo((10 / 13 + 1) / 2);
    expect(s.band).toBe(rawToBand('readingAcademic', 23, 26));
  });

  it('has no averages before any attempt', () => {
    const s = hubStats(BANK, 'general', [], empty);
    expect(s).toMatchObject({ total: 1, done: 0, avgPct: null, band: null, minutes: 0 });
  });

  it('suggests resume, then the next new set, then the weakest', () => {
    const resume: ProgressView = {
      best: {},
      inProgress: { 'reading/ac-t01-p2': { answers: {}, elapsed: 0, at: 5 }, 'reading/ac-t02-p2': { answers: {}, elapsed: 0, at: 9 } },
    };
    expect(nextUp(BANK, 'academic', resume)).toEqual({ entry: BANK[0], reason: 'resume' });
    expect(nextUp(BANK, 'academic', { best: { 'reading/ac-t01-p1': done(1) }, inProgress: {} })?.entry.id).toBe('ac-t01-p2');
    const allDone: ProgressView = {
      best: { 'reading/ac-t01-p1': done(0.9), 'reading/ac-t01-p2': done(0.4), 'reading/ac-t02-p1': done(0.8), 'reading/ac-t02-p2': done(1) },
      inProgress: {},
    };
    expect(nextUp(BANK, 'academic', allDone)).toMatchObject({ reason: 'again', entry: { id: 'ac-t01-p2' } });
    expect(nextUp([], 'academic', empty)).toBeNull();
  });

  it('picks the next passage, preferring unfinished ones and wrapping', () => {
    expect(nextSetId(BANK, 'ac-t01-p1', empty)).toBe('ac-t01-p2');
    expect(nextSetId(BANK, 'ac-t02-p2', empty)).toBe('ac-t01-p1');
    expect(nextSetId(BANK, 'ac-t01-p1', { best: { 'reading/ac-t01-p2': done(1) }, inProgress: {} })).toBe('ac-t02-p1');
    expect(nextSetId(BANK, 'gt-t01-s1', empty)).toBeNull();
    expect(nextSetId(BANK, 'missing', empty)).toBeNull();
  });
});

describe('results', () => {
  it('scales a partial set to 40 safely', () => {
    expect(scaledTo40(13, 13)).toBe(40);
    expect(scaledTo40(10, 13)).toBe(31);
    expect(scaledTo40(20, 13)).toBe(40);
    expect(scaledTo40(-3, 13)).toBe(0);
    expect(scaledTo40(5, 0)).toBe(0);
    expect(scaledTo40(Number.NaN, 13)).toBe(0);
  });

  it('uses the right band table for each paper', () => {
    expect(bandFor('academic', 10, 13)).toBe(rawToBand('readingAcademic', 10, 13));
    expect(bandFor('general', 10, 13)).toBe(rawToBand('readingGeneral', 10, 13));
    expect(bandFor('academic', 13, 13)).toBeGreaterThanOrEqual(bandFor('academic', 6, 13));
  });

  it('chooses a verdict by score', () => {
    expect(verdictFor(13, 13).mood).toBe('cheer');
    expect(verdictFor(12, 13).mood).toBe('proud');
    expect(verdictFor(8, 13).mood).toBe('happy');
    expect(verdictFor(2, 13).mood).toBe('think');
    expect(verdictFor(0, 0).mood).toBe('think');
  });
});

describe('guide links', () => {
  const art = (id: string, section: string, questionType?: QuestionType): ArticleEntry => ({ id, section, file: 'guide/x.json', title: id, summary: id, minutes: 3, questionType });
  const articles = [art('listen-mc', 'listening', 'multiple-choice'), art('read-mc', 'reading', 'multiple-choice'), art('summary', 'reading', 'summary-completion')];

  it('prefers a Reading article for the exact type', () => {
    expect(guideArticleFor('multiple-choice', articles)?.id).toBe('read-mc');
  });
  it('falls back to a related type', () => {
    expect(guideArticleFor('note-completion', articles)?.id).toBe('summary');
    expect(guideArticleFor('multiple-select', articles)?.id).toBe('read-mc');
  });
  it('returns undefined when nothing teaches it', () => {
    expect(guideArticleFor('matching-headings', articles)).toBeUndefined();
    expect(guideArticleFor('multiple-choice', [])).toBeUndefined();
  });
  it('prefers a family article in the preferred skill over an exact match in the other skill', () => {
    const mixed = [art('part-4', 'listening', 'note-completion'), art('completion', 'reading', 'summary-completion')];
    expect(guideArticleFor('note-completion', mixed)?.id).toBe('completion');
    expect(guideArticleFor('note-completion', mixed, 'listening')?.id).toBe('part-4');
  });
  it('uses the other skill when the preferred one teaches nothing in the family', () => {
    const listeningOnly = [art('map', 'listening', 'map-labelling')];
    expect(guideArticleFor('map-labelling', listeningOnly)?.id).toBe('map');
    expect(guideArticleFor('diagram-labelling', listeningOnly)?.id).toBe('map');
  });
  it('tries the family nearest first', () => {
    const list = [art('summary', 'reading', 'summary-completion'), art('table', 'reading', 'table-completion')];
    expect(guideArticleFor('flow-chart-completion', list)?.id).toBe('table');
  });
  it('keeps every family to real types, never the type itself', () => {
    for (const [type, family] of Object.entries(FAMILY)) {
      expect(QUESTION_TYPES).toContain(type);
      for (const relative of family ?? []) {
        expect(QUESTION_TYPES).toContain(relative);
        expect(relative).not.toBe(type);
      }
    }
  });
});

describe('guide links in the real bank', () => {
  const own: [QuestionType, 'reading' | 'listening', string][] = [
    ['multiple-select', 'reading', 'reading-multiple-select'],
    ['matching-sentence-endings', 'reading', 'reading-sentence-endings'],
    ['sentence-completion', 'reading', 'reading-sentence-completion'],
    ['table-completion', 'reading', 'reading-table-completion'],
    ['flow-chart-completion', 'reading', 'reading-flow-chart'],
    ['diagram-labelling', 'reading', 'reading-diagram-labelling'],
    ['short-answer', 'reading', 'reading-short-answer'],
    ['diagram-labelling', 'listening', 'listening-diagram-labelling'],
    ['short-answer', 'listening', 'listening-short-answer'],
    ['sentence-completion', 'listening', 'listening-sentence-completion'],
  ];
  it.each(own)('%s in %s opens its own lesson', (type, skill, id) => {
    expect(guideArticleFor(type, manifest.articles, skill)?.id).toBe(id);
  });
  it('reaches a lesson from every question type, in the preferred skill where one exists', () => {
    for (const type of QUESTION_TYPES) {
      for (const skill of ['reading', 'listening'] as const) {
        const article = guideArticleFor(type, manifest.articles, skill);
        expect(article, `${type} (${skill})`).toBeDefined();
      }
    }
  });
  it('sends every type found in Reading sets to a Reading lesson', () => {
    const types = new Set(manifest.reading.flatMap((e) => e.types));
    for (const type of types) expect(guideArticleFor(type, manifest.articles)?.section, type).toBe('reading');
  });
});

describe('resuming', () => {
  it('keeps the mode while time is left', () => {
    expect(resumeMode('timed', 0)).toBe('timed');
    expect(resumeMode('timed', 1199)).toBe('timed');
    expect(resumeMode('relaxed', 5000)).toBe('relaxed');
  });
  it('drops the clock once the 20 minutes are used up', () => {
    expect(resumeMode('timed', 1200)).toBe('relaxed');
    expect(resumeMode('timed', 4000)).toBe('relaxed');
  });
});
