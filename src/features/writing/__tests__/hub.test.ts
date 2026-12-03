import { describe, expect, it } from 'vitest';
import type { Attempt } from '@/store';
import {
  ALL, applyFilters, countBy, defaultTab, doneCount, filterOptions, isHubTab, itemStatus, latestBands, nextAfter, suggestNext, validFilter,
} from '../hub';

const attempt = (refId: string, at: number, band?: number, kind: Attempt['kind'] = 'writing'): Attempt => ({
  id: `${refId}-${at}`, kind, refId, title: refId, at, seconds: 60, xp: 10, ...(band === undefined ? {} : { band }),
});

describe('tabs', () => {
  it('defaults to letters for General Training and Task 1 otherwise', () => {
    expect(defaultTab('general')).toBe('letters');
    expect(defaultTab('academic')).toBe('task1');
    expect(defaultTab(undefined)).toBe('task1');
  });
  it('recognises only known tabs', () => {
    expect(isHubTab('samples')).toBe(true);
    expect(isHubTab('nope')).toBe(false);
    expect(isHubTab(null)).toBe(false);
  });
});

describe('filters', () => {
  const list = [
    { id: 'a', visualType: 'bar', topic: 'health' },
    { id: 'b', visualType: 'line', topic: 'health' },
    { id: 'c', visualType: 'bar', topic: 'work' },
    { id: 'd', visualType: 'radar', topic: 'work' },
  ];

  it('orders options by preference, unknown values last, and skips empty ones', () => {
    const opts = filterOptions(countBy(list, (e) => e.visualType), ['line', 'bar', 'pie'], (v) => v.toUpperCase());
    expect(opts.map((o) => o.value)).toEqual([ALL, 'line', 'bar', 'radar']);
    expect(opts[0]).toMatchObject({ label: 'All', count: 4 });
    expect(opts.find((o) => o.value === 'bar')).toMatchObject({ label: 'BAR', count: 2 });
  });

  it('applies every active filter and ignores "all" and empty values', () => {
    expect(applyFilters(list, { visualType: 'bar', topic: 'work' }).map((e) => e.id)).toEqual(['c']);
    expect(applyFilters(list, { visualType: ALL, topic: '' })).toHaveLength(4);
    expect(applyFilters(list, { visualType: 'pie' })).toEqual([]);
  });

  it('falls back to "all" for a value that is no longer offered', () => {
    const opts = filterOptions(countBy(list, (e) => e.topic), [], (v) => v);
    expect(validFilter('work', opts)).toBe('work');
    expect(validFilter('space', opts)).toBe(ALL);
    expect(validFilter(null, opts)).toBe(ALL);
  });

  it('handles an empty bank', () => {
    expect(filterOptions(new Map(), ['bar'], (v) => v)).toEqual([{ value: ALL, label: 'All', count: 0 }]);
  });
});

describe('item status', () => {
  const sources = (over: Partial<Parameters<typeof itemStatus>[1]> = {}) => ({ done: {}, drafts: {}, bands: new Map<string, number>(), ...over });

  it('is new without progress', () => {
    expect(itemStatus('x', sources())).toEqual({ state: 'new' });
  });
  it('counts draft words and ignores blank drafts', () => {
    expect(itemStatus('x', sources({ drafts: { 'writing/x': { text: 'one two  three', at: 1 } } }))).toEqual({ state: 'draft', words: 3 });
    expect(itemStatus('x', sources({ drafts: { 'writing/x': { text: '   ', at: 1 } } }))).toEqual({ state: 'new' });
  });
  it('done beats a newer draft and carries the band', () => {
    const s = sources({ done: { 'writing/x': 5 }, drafts: { 'writing/x': { text: 'more', at: 9 } }, bands: new Map([['x', 6.5]]) });
    expect(itemStatus('x', s)).toEqual({ state: 'done', band: 6.5 });
  });
  it('takes the newest writing band per item', () => {
    const bands = latestBands([attempt('x', 3, 7), attempt('x', 2, 5), attempt('y', 1), attempt('z', 1, 6, 'reading')]);
    expect(bands.get('x')).toBe(7);
    expect(bands.has('y')).toBe(false);
    expect(bands.has('z')).toBe(false);
  });
  it('counts done ids', () => {
    expect(doneCount(['a', 'b', 'c'], { 'writing/a': 1, 'writing/c': 2, 'reading/b': 3 })).toBe(2);
  });
});

describe('what next', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('wraps round and needs two items', () => {
    expect(nextAfter(list, 'c')?.id).toBe('a');
    expect(nextAfter(list, 'a')?.id).toBe('b');
    expect(nextAfter([{ id: 'a' }], 'a')).toBeNull();
  });

  it('prefers the newest draft, then a fresh task, then the first', () => {
    const drafts = { 'writing/a': { at: 1 }, 'writing/c': { at: 5 } };
    const status = (id: string) => ({ state: id === 'b' ? ('new' as const) : ('draft' as const) });
    expect(suggestNext(list, status, drafts)).toMatchObject({ entry: { id: 'c' }, reason: 'draft' });
    expect(suggestNext(list, (id) => ({ state: id === 'b' ? 'new' : 'done' }), {})).toMatchObject({ entry: { id: 'b' }, reason: 'new' });
    expect(suggestNext(list, () => ({ state: 'done' }), {})).toMatchObject({ entry: { id: 'a' }, reason: 'again' });
    expect(suggestNext([], () => ({ state: 'new' }), {})).toBeNull();
  });
});
