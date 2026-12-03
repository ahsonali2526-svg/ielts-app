import { describe, expect, it } from 'vitest';
import { manifest } from '@/content';
import { formatCount, sectionStats } from '../contentStats';

describe('sectionStats', () => {
  it('reads the real headline numbers from the manifest', () => {
    const reading = sectionStats('reading', manifest);
    expect(reading[0]).toEqual({ value: manifest.counts.readingSets, label: 'passages' });
    expect(sectionStats('vocabulary', manifest)[0]?.label).toBe('words');
  });

  it('falls back to list lengths and drops zero counts', () => {
    const partial = { counts: {}, reading: [{ id: 'a' }, { id: 'b' }] } as unknown as Parameters<typeof sectionStats>[1];
    expect(sectionStats('reading', partial)).toEqual([{ value: 2, label: 'passages' }]);
    expect(sectionStats('guide', {})).toEqual([]);
    expect(sectionStats('settings', manifest)).toEqual([]);
  });
});

describe('formatCount', () => {
  it('groups thousands the British way', () => {
    expect(formatCount(31294)).toBe('31,294');
    expect(formatCount(7)).toBe('7');
  });
});
