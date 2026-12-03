import { beforeEach, describe, expect, it } from 'vitest';
import { slugify } from 'markdown-to-jsx/react';
import { manifest, type ArticleEntry } from '@/content';
import { resetAll, useGame, useProgress } from '@/store';
import {
  FAQ_CATEGORIES, MYTH_CATEGORIES, SHELVES, STARTER_IDS, buildShelves, categoryCounts, categoryLabel, countRead,
  filterItems, flattenPacks, formatMinutes, groupByCategory, guideKey, highlightParts, isShelfId, neighbours,
  nextUnread, normalise, paragraphsOf, practiseTarget, queryWords, readingSeconds, searchArticles, shelfIdFor,
  startHere, tableOfContents, parseIdList, bustedCount, faqAutoOpen,
  matchSnippet,
} from './logic';
import { recordGuideOnce } from './record';

const art = (id: string, section: string, extra: Partial<ArticleEntry> = {}): ArticleEntry => ({
  id, section, file: `guide/${section}.json`, title: id.replace(/-/g, ' '), summary: `About ${id}`, minutes: 4, ...extra,
});

const SAMPLE: ArticleEntry[] = [
  art('reading-overview', 'reading'),
  art('grammar-basics', 'grammar'),
  art('overview-format', 'overview', { title: 'The test format' }),
  art('vocabulary-how-to-learn', 'vocabulary'),
  art('reading-tfng', 'reading', { title: 'True, False, Not Given', questionType: 'true-false-not-given' }),
  art('mystery', 'astrology'),
  art('overview-what-is-ielts', 'overview', { title: 'What is IELTS?' }),
];

describe('shelves', () => {
  it('maps sections to shelves, unknown sections to Overview', () => {
    expect(shelfIdFor('vocabulary')).toBe('vocab-grammar');
    expect(shelfIdFor('grammar')).toBe('vocab-grammar');
    expect(shelfIdFor('test-day')).toBe('test-day');
    expect(shelfIdFor('astrology')).toBe('overview');
    expect(isShelfId('study')).toBe(true);
    expect(isShelfId('constructor')).toBe(false);
  });

  it('groups in shelf order, drops empty shelves and orders by section then manifest', () => {
    const shelves = buildShelves(SAMPLE);
    expect(shelves.map((s) => s.id)).toEqual(['overview', 'reading', 'vocab-grammar']);
    // unknown sections sit after the shelf's own sections
    expect(shelves[0]?.articles.map((a) => a.id)).toEqual(['overview-format', 'overview-what-is-ielts', 'mystery']);
    // vocabulary comes before grammar on the combined shelf, even though grammar is first in the manifest
    expect(shelves[2]?.articles.map((a) => a.id)).toEqual(['vocabulary-how-to-learn', 'grammar-basics']);
    expect(shelves[1]?.minutes).toBe(8);
  });

  it('is empty for an empty bank', () => {
    expect(buildShelves([])).toEqual([]);
    expect(startHere([])).toEqual([]);
    expect(neighbours([], 'x')).toBeUndefined();
  });

  it('covers every section the content schema allows', () => {
    const sections = ['overview', 'listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'study', 'test-day'];
    for (const s of sections) expect(SHELVES.some((shelf) => shelf.sections.includes(s))).toBe(true);
  });
});

describe('start here and reading order', () => {
  it('prefers the hand-picked ids, then fills from Overview, then anything', () => {
    expect(startHere(SAMPLE).map((a) => a.id)).toEqual(['overview-what-is-ielts', 'overview-format', 'mystery']);
    expect(startHere([art('a', 'reading'), art('b', 'writing')]).map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('finds the next unread article', () => {
    const done = { [guideKey('overview-format')]: 1 };
    expect(nextUnread(SAMPLE, done)?.id).toBe('reading-overview');
    expect(nextUnread(SAMPLE, done, 'reading-overview')?.id).toBe('grammar-basics');
    expect(countRead(SAMPLE, done)).toBe(1);
  });

  it('gives previous and next within the same shelf', () => {
    const n = neighbours(SAMPLE, 'overview-what-is-ielts');
    expect(n?.shelf.id).toBe('overview');
    expect(n?.index).toBe(1);
    expect(n?.total).toBe(3);
    expect(n?.prev?.id).toBe('overview-format');
    expect(n?.next?.id).toBe('mystery');
    expect(neighbours(SAMPLE, 'mystery')?.next).toBeUndefined();
    const first = neighbours(SAMPLE, 'vocabulary-how-to-learn');
    expect(first?.prev).toBeUndefined();
    expect(first?.next?.id).toBe('grammar-basics');
  });

  it('works on the real bank: every starter id exists and every article has a shelf', () => {
    if (manifest.articles.length === 0) return;
    const ids = new Set(manifest.articles.map((a) => a.id));
    for (const id of STARTER_IDS) expect(ids.has(id)).toBe(true);
    const shelved = buildShelves(manifest.articles).flatMap((s) => s.articles);
    expect(shelved).toHaveLength(manifest.articles.length);
  });
});

describe('practise link', () => {
  const bank = {
    reading: [{ types: ['true-false-not-given', 'multiple-choice'] }, { types: ['true-false-not-given'] }] as const,
    listening: [{ types: ['form-completion', 'multiple-choice'] }] as const,
  };
  const b = { reading: bank.reading.map((x) => ({ types: [...x.types] })), listening: bank.listening.map((x) => ({ types: [...x.types] })) };

  it('is null without a question type', () => {
    expect(practiseTarget({ section: 'reading' }, b)).toBeNull();
  });

  it('uses the article hub and counts the sets', () => {
    expect(practiseTarget({ section: 'reading', questionType: 'true-false-not-given' }, b)).toEqual({
      hub: 'reading', type: 'true-false-not-given', count: 2, to: '/reading?type=true-false-not-given',
    });
    expect(practiseTarget({ section: 'listening', questionType: 'multiple-choice' }, b)?.to).toBe('/listening?type=multiple-choice');
  });

  it('falls back to the other hub when its own has none, and to the plain hub when neither has any', () => {
    expect(practiseTarget({ section: 'reading', questionType: 'form-completion' }, b)?.hub).toBe('listening');
    expect(practiseTarget({ section: 'writing', questionType: 'form-completion' }, b)?.hub).toBe('listening');
    expect(practiseTarget({ section: 'reading', questionType: 'map-labelling' }, b)).toEqual({ hub: 'reading', type: 'map-labelling', count: 0, to: '/reading' });
  });
});

describe('table of contents', () => {
  it('lists h2 headings with the renderer ids and skips code fences and h3', () => {
    const md = '## What it tests\n\nText\n\n### Detail\n\n```\n## not a heading\n```\n\n## Timing: 60 minutes ##\n';
    expect(tableOfContents(md)).toEqual([
      { id: slugify('What it tests'), text: 'What it tests' },
      { id: slugify('Timing: 60 minutes'), text: 'Timing: 60 minutes' },
    ]);
    expect(tableOfContents(undefined)).toEqual([]);
  });
});

describe('search', () => {
  it('normalises accents, case and punctuation', () => {
    expect(normalise('  Café: TRUE/False!  ')).toBe('cafe true false');
    expect(queryWords('true true  FALSE')).toEqual(['true', 'false']);
  });

  it('needs every word, ranks title hits first', () => {
    const list = [
      art('a', 'reading', { title: 'Skimming and scanning', summary: 'Find answers fast' }),
      art('b', 'reading', { title: 'Time management', summary: 'Use skimming to save time' }),
      art('c', 'writing', { title: 'Planning', summary: 'Plan an essay' }),
    ];
    expect(searchArticles(list, 'skimming').map((a) => a.id)).toEqual(['a', 'b']);
    expect(searchArticles(list, 'skimming time').map((a) => a.id)).toEqual(['b']);
    expect(searchArticles(list, 'writing').map((a) => a.id)).toEqual(['c']); // shelf name
    expect(searchArticles(list, '   ')).toEqual([]);
    expect(searchArticles(list, 'zebra')).toEqual([]);
  });

  it('finds real articles by question type words', () => {
    if (manifest.articles.length === 0) return;
    const hits = searchArticles(manifest.articles, 'not given');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.title.toLowerCase()).toContain('not given');
  });

  it('highlights every typed word, case-insensitively', () => {
    expect(highlightParts('Matching Headings and headings', 'heading')).toEqual([
      { text: 'Matching ', hit: false },
      { text: 'Heading', hit: true },
      { text: 's and ', hit: false },
      { text: 'heading', hit: true },
      { text: 's', hit: false },
    ]);
    expect(highlightParts('Plain', '')).toEqual([{ text: 'Plain', hit: false }]);
    expect(highlightParts('a b', 'a')).toEqual([{ text: 'a b', hit: false }]); // one-letter words are not marked
  });
});

describe('FAQ and myths helpers', () => {
  const items = [
    { id: '1', category: 'scoring', text: 'How are bands rounded?' },
    { id: '2', category: 'booking', text: 'How do I book a test?' },
    { id: '3', category: 'aliens', text: 'Do aliens sit IELTS?' },
    { id: '4', category: 'scoring', text: 'Is there negative marking?' },
  ];

  it('groups in the defined order with unknown categories last', () => {
    const groups = groupByCategory(items, FAQ_CATEGORIES);
    expect(groups.map((g) => g.id)).toEqual(['booking', 'scoring', 'aliens']);
    expect(groups[1]?.items.map((i) => i.id)).toEqual(['1', '4']);
    expect(groups[2]?.label).toBe('Aliens');
    expect(categoryLabel('test-day', MYTH_CATEGORIES)).toBe('Test day');
    expect(categoryLabel('new-thing', [])).toBe('New thing');
    expect(categoryCounts(items)).toEqual({ scoring: 2, booking: 1, aliens: 1 });
  });

  it('filters by category and every word', () => {
    expect(filterItems(items, (i) => i.text, '', null)).toHaveLength(4);
    expect(filterItems(items, (i) => i.text, '', 'scoring').map((i) => i.id)).toEqual(['1', '4']);
    expect(filterItems(items, (i) => i.text, 'how test', null).map((i) => i.id)).toEqual(['2']);
    expect(filterItems(items, (i) => i.text, 'how', 'booking').map((i) => i.id)).toEqual(['2']);
  });

  it('flattens packs without duplicates and splits paragraphs', () => {
    expect(flattenPacks([{ items: [{ id: 'a' }, { id: 'b' }] }, { items: [{ id: 'b' }, { id: 'c' }] }]).map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(flattenPacks(undefined)).toEqual([]);
    expect(paragraphsOf('One\nline.\n\nTwo.\n \n')).toEqual(['One line.', 'Two.']);
  });
});

describe('formatting', () => {
  it('formats minutes and caps reading time', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 h');
    expect(formatMinutes(75)).toBe('1 h 15 min');
    expect(readingSeconds(90_000, 4)).toBe(90);
    expect(readingSeconds(3_600_000, 4)).toBe(480);
    expect(readingSeconds(Number.NaN, 4)).toBe(0);
    expect(readingSeconds(-5, 4)).toBe(0);
  });
});

describe('recording', () => {
  beforeEach(() => resetAll());

  it('records an article once: XP, done key and an attempt, never twice', () => {
    const xp0 = useGame.getState().xp;
    expect(recordGuideOnce('overview-format', 'The test format', 200)).toBe(true);
    const state = useProgress.getState();
    expect(state.done[guideKey('overview-format')]).toBeTypeOf('number');
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0]).toMatchObject({ kind: 'guide', refId: 'overview-format', seconds: 200, mode: 'read' });
    const xp1 = useGame.getState().xp;
    expect(xp1).toBeGreaterThan(xp0);

    expect(recordGuideOnce('overview-format', 'The test format', 200)).toBe(false);
    expect(useProgress.getState().attempts).toHaveLength(1);
    expect(useGame.getState().xp).toBe(xp1);
  });

  it('does not pay again for an item already marked done elsewhere', () => {
    useProgress.getState().markDone(guideKey('myths'));
    expect(recordGuideOnce('myths', 'Myths vs facts', 60, 'myths')).toBe(false);
    expect(useProgress.getState().attempts).toHaveLength(0);
    expect(recordGuideOnce('', 'Nothing', 10)).toBe(false);
  });
});

describe('myths progress', () => {
  it('parses a stored id list defensively', () => {
    expect(parseIdList(null)).toEqual([]);
    expect(parseIdList('not json')).toEqual([]);
    expect(parseIdList('{"a":1}')).toEqual([]);
    expect(parseIdList('["a","b","a",3,"",null]')).toEqual(['a', 'b']);
  });

  it('counts only busted ids that are still in the bank', () => {
    const items = [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }];
    expect(bustedCount(items, [])).toBe(0);
    expect(bustedCount(items, ['m1', 'm3', 'gone'])).toBe(2);
    expect(bustedCount([], ['m1'])).toBe(0);
  });
});

describe('faqAutoOpen', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `f${i}` }));
  it('opens every match for a small search result', () => {
    expect(faqAutoOpen(rows(2), 'band')).toEqual(['f0', 'f1']);
    expect(faqAutoOpen(rows(3), 'band')).toHaveLength(3);
  });
  it('opens nothing without a query or with many matches', () => {
    expect(faqAutoOpen(rows(2), '   ')).toEqual([]);
    expect(faqAutoOpen(rows(4), 'band')).toEqual([]);
  });
});

describe('matchSnippet', () => {
  const text = 'You can book again whenever you like. There is no waiting period, so a retake can be within days if a seat is free.';
  it('returns an excerpt around the first typed word, cut on spaces, with ellipses', () => {
    const s = matchSnippet(text, 'retake', 20);
    expect(s).not.toBeNull();
    expect(s).toContain('retake');
    expect(s?.startsWith('…')).toBe(true);
    expect(s?.endsWith('…')).toBe(true);
    expect(s).not.toMatch(/…\S*\s{2}/);
  });
  it('gives the whole text without ellipses when it is short', () => {
    expect(matchSnippet('Retake soon.', 'retake')).toBe('Retake soon.');
  });
  it('is null with no query, one-letter words only, or no match', () => {
    expect(matchSnippet(text, '')).toBeNull();
    expect(matchSnippet(text, 'a')).toBeNull();
    expect(matchSnippet(text, 'calculator')).toBeNull();
  });
});
