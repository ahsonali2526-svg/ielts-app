import { describe, expect, it } from 'vitest';
import { manifest } from '@/content';
import { buildSearchIndex, groupHits, highlightRanges, normalize, scoreItem, searchItems, subsequenceScore, type SearchItem } from '../search/searchIndex';
import { searchShortcut, type ShortcutKeyEvent } from '../search/searchStore';

const index = buildSearchIndex(manifest);
const top = (query: string) => searchItems(index, query)[0]?.item;

describe('normalize', () => {
  it('folds case, accents and punctuation', () => {
    expect(normalize('  Café-Culture!  ')).toBe('cafe culture');
    expect(normalize('Present perfect or past simple?')).toBe('present perfect or past simple');
  });
});

describe('buildSearchIndex', () => {
  it('covers every kind of content in the bank, with routes from the route table', () => {
    const byKind = (kind: SearchItem['kind']) => index.filter((item) => item.kind === kind);
    expect(byKind('reading')).toHaveLength(manifest.reading.length);
    expect(byKind('listening')).toHaveLength(manifest.listening.length);
    expect(byKind('grammar')).toHaveLength(manifest.grammar.length);
    expect(byKind('deck')).toHaveLength(manifest.vocabDecks.length);
    expect(byKind('essay')).toHaveLength(manifest.task2.length);
    expect(byKind('letter')).toHaveLength(manifest.letters.length);
    expect(byKind('cue')).toHaveLength(manifest.cueCards.length);
    expect(byKind('part1')).toHaveLength(manifest.part1.length);
    expect(byKind('mock')).toHaveLength(manifest.mockTests.length);
    expect(byKind('article')).toHaveLength(manifest.articles.length);
    expect(byKind('plan')).toHaveLength(manifest.studyPlans.length);
    const first = manifest.reading[0];
    if (first) expect(index.find((i) => i.id === `reading:${first.id}`)?.route).toBe(`/reading/${first.id}`);
    expect(index.find((i) => i.kind === 'cue')?.route).toMatch(/^\/speaking\/cue\//);
    expect(index.find((i) => i.kind === 'essay')?.route).toMatch(/^\/writing\/task2\//);
  });

  it('has unique ids and builds from an empty manifest', () => {
    expect(new Set(index.map((i) => i.id)).size).toBe(index.length);
    const empty = buildSearchIndex({});
    expect(empty.length).toBeGreaterThan(10);
    expect(empty.every((i) => i.group === 'go')).toBe(true);
  });

  it('includes articles and study plans when the bank has them', () => {
    const built = buildSearchIndex({
      articles: [{ id: 'how-to-skim', file: 'x', section: 'reading', title: 'How to skim a passage', summary: 'Find the gist fast.', minutes: 4 }],
      studyPlans: [{ id: 'six-weeks', file: 'y', title: 'Six weeks to band 7', summary: 'A steady plan.', days: 42, minutesPerDay: 45 }],
    });
    expect(built.find((i) => i.id === 'article:how-to-skim')?.route).toBe('/guide/article/how-to-skim');
    expect(built.find((i) => i.id === 'plan:six-weeks')?.route).toBe('/tools/study-plan?plan=six-weeks');
  });
});

describe('searchItems ranking', () => {
  it('puts the app section first for its own name', () => {
    expect(top('reading')?.id).toBe('nav:reading');
    expect(top('settings')?.id).toBe('nav:settings');
    expect(top('Vocab')?.id).toBe('nav:vocabulary');
  });

  it('finds real content by title words', () => {
    const pencil = manifest.reading.find((r) => r.title.includes('Pencil'));
    if (pencil) expect(top('pencil')?.id).toBe(`reading:${pencil.id}`);
    const perfect = manifest.grammar.find((g) => g.title.startsWith('Present perfect'));
    if (perfect) expect(top('present perfect')?.id).toBe(`grammar:${perfect.id}`);
  });

  it('finds items by keywords such as topic and question type', () => {
    const hits = searchItems(index, 'true false not given');
    expect(hits.length).toBeGreaterThan(0);
    // Reading sets that use the type, plus the guide's own article on it (which, being titled so, comes first).
    expect(hits.every((h) => h.item.kind === 'reading' || h.item.kind === 'article')).toBe(true);
    expect(hits.some((h) => h.item.kind === 'reading')).toBe(true);
    expect(searchItems(index, 'dark mode')[0]?.item.id).toBe('nav:settings');
    expect(searchItems(index, 'calculator')[0]?.item.id).toBe('tool:band');
  });

  it('knows the short names learners type for question types', () => {
    const tfng = searchItems(index, 'tfng');
    const usesType = manifest.reading.filter((r) => (r.types ?? []).includes('true-false-not-given'));
    if (usesType.length > 0) {
      expect(tfng.length).toBeGreaterThan(0);
      expect(tfng.every((h) => h.item.kind === 'reading' || h.item.kind === 'article')).toBe(true);
    }
  });

  it('lets a section name narrow content whose titles never say it', () => {
    const part4 = manifest.listening.filter((l) => l.part === 4);
    if (part4.length > 0) {
      const listening = searchItems(index, 'listening part 4', 60).filter((h) => h.item.kind === 'listening');
      // Every Part 4 recording is found, and they all rank above look-alikes such as "Test 4 · Part 1".
      expect(listening.slice(0, part4.length).every((h) => /Part 4/.test(h.item.subtitle))).toBe(true);
    }
    const test3 = manifest.reading.filter((r) => r.test === 3);
    if (test3.length > 0) {
      const reading = searchItems(index, 'reading test 3', 60).filter((h) => h.item.kind === 'reading');
      expect(reading.slice(0, test3.length).every((h) => /Test 3/.test(h.item.subtitle))).toBe(true);
    }
    // The hub still wins its own name.
    expect(top('listening')?.id).toBe('nav:listening');
  });

  it('ranks essays of the typed kind first ("opinion essay", "problem solution essay")', () => {
    for (const [query, type] of [['opinion essay', 'opinion'], ['problem solution essay', 'problem-solution']] as const) {
      const ofType = manifest.task2.filter((t) => t.essayType === type).length;
      if (ofType === 0) continue;
      const essays = searchItems(index, query, 60).filter((h) => h.item.kind === 'essay');
      const n = Math.min(ofType, 6);
      expect(essays.slice(0, n).every((h) => normalize(h.item.subtitle).endsWith(normalize(type)))).toBe(true);
    }
  });

  it('forgives a small typo', () => {
    expect(top('lisening')?.id).toBe('nav:listening');
    expect(top('gramar')?.id).toBe('nav:grammar');
  });

  it('requires every typed word to match', () => {
    expect(searchItems(index, 'reading zzzzqqq')).toEqual([]);
    expect(searchItems(index, '   ')).toEqual([]);
  });

  it('prefers exact and prefix title matches, then shorter titles', () => {
    const make = (id: string, title: string): SearchItem => ({
      id, kind: 'reading', group: 'reading', title, subtitle: '', route: '/', scope: 'reading', nTitle: normalize(title), nKeywords: '', boost: 0,
    });
    const items = [make('c', 'The history of tea'), make('b', 'Tea trade routes'), make('a', 'Tea')];
    expect(searchItems(items, 'tea').map((h) => h.item.id)).toEqual(['a', 'b', 'c']);
    expect(scoreItem(make('x', 'Teacher training'), 'tea')).toBeGreaterThan(0);
    expect(scoreItem(make('y', 'Steam engines'), 'tea')).toBeGreaterThan(0);
    expect(scoreItem(make('x', 'Teacher training'), 'tea')).toBeGreaterThan(scoreItem(make('y', 'Steam engines'), 'tea'));
  });

  it('respects the limit', () => {
    expect(searchItems(index, 'a', 5).length).toBeLessThanOrEqual(5);
  });
});

describe('groupHits', () => {
  it('orders groups by their best hit and caps each group', () => {
    const groups = groupHits(searchItems(index, 'test'), 3);
    expect(groups.length).toBeGreaterThan(1);
    for (const group of groups) expect(group.hits.length).toBeLessThanOrEqual(3);
    const bests = groups.map((g) => g.hits[0]?.score ?? 0);
    expect([...bests].sort((a, b) => b - a)).toEqual(bests);
    expect(groups[0]?.label).toBeTruthy();
  });
});

describe('searchShortcut', () => {
  const key = (k: unknown, mods: Partial<ShortcutKeyEvent> = {}): ShortcutKeyEvent => ({
    key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, defaultPrevented: false, ...mods,
  });

  it('opens on Cmd/Ctrl+K anywhere, even in a text field or a dialog', () => {
    expect(searchShortcut(key('k', { ctrlKey: true }), true, true)).toBe('k');
    expect(searchShortcut(key('K', { metaKey: true }), false, false)).toBe('k');
    expect(searchShortcut(key('k', { ctrlKey: true, shiftKey: true }), false, false)).toBeNull();
    expect(searchShortcut(key('k', { ctrlKey: true, altKey: true }), false, false)).toBeNull();
    expect(searchShortcut(key('k'), false, false)).toBeNull();
  });

  it('opens on "/" only outside text fields and dialogs', () => {
    expect(searchShortcut(key('/'), false, false)).toBe('slash');
    expect(searchShortcut(key('/'), true, false)).toBeNull();
    expect(searchShortcut(key('/'), false, true)).toBeNull();
    expect(searchShortcut(key('/', { ctrlKey: true }), false, false)).toBeNull();
  });

  it('leaves handled, composing and key-less (autofill) events alone without throwing', () => {
    expect(searchShortcut(key('k', { ctrlKey: true, defaultPrevented: true }), false, false)).toBeNull();
    expect(searchShortcut(key('/', { isComposing: true }), false, false)).toBeNull();
    expect(searchShortcut(key(undefined, { ctrlKey: true }), false, false)).toBeNull();
    expect(searchShortcut(key(42), false, false)).toBeNull();
  });
});

describe('subsequenceScore and highlightRanges', () => {
  it('scores in-order letters by how tight they are', () => {
    expect(subsequenceScore('abc', 'abc')).toBe(1);
    expect(subsequenceScore('ac', 'abc')).toBeCloseTo(2 / 3);
    expect(subsequenceScore('ca', 'abc')).toBe(0);
  });

  it('marks typed words at word starts and merges overlaps', () => {
    expect(highlightRanges('Present perfect or past simple?', 'past')).toEqual([[19, 23]]);
    expect(highlightRanges('The Story of the Pencil', 'story pen')).toEqual([[4, 9], [17, 20]]);
    expect(highlightRanges('Tea', 'zzz')).toEqual([]);
    expect(highlightRanges('Teatime', 'tea teat')).toEqual([[0, 4]]);
  });
});
