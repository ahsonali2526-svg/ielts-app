import { describe, expect, it } from 'vitest';
import type { Attempt } from '@/store';
import { bankSize, uniqueTried } from './skills';

const a = (kind: Attempt['kind'], refId: string): Attempt => ({ id: `${kind}${refId}${Math.random()}`, kind, refId, title: 't', at: 1, seconds: 60, xp: 10 });

describe('bankSize', () => {
  it('adds up the content kinds behind each skill', () => {
    const counts = { task1: 48, letters: 30, task2: 120, part1Topics: 96, cueCards: 88, readingSets: 33 };
    expect(bankSize('writing', counts)).toEqual({ total: 198, noun: 'tasks' });
    expect(bankSize('speaking', counts)).toEqual({ total: 184, noun: 'topics' });
    expect(bankSize('reading', counts)).toEqual({ total: 33, noun: 'passages' });
  });
  it('is zero for an empty or broken bank and for kinds with no bank', () => {
    expect(bankSize('listening', {}).total).toBe(0);
    expect(bankSize('grammar', { grammarLessons: Number.NaN }).total).toBe(0);
    expect(bankSize('game', { readingSets: 4 }).total).toBe(0);
  });
});

describe('uniqueTried', () => {
  it('counts each item of a skill once', () => {
    const list = [a('reading', 'p1'), a('reading', 'p1'), a('reading', 'p2'), a('listening', 'p1'), a('reading', '')];
    expect(uniqueTried(list, 'reading')).toBe(2);
    expect(uniqueTried(list, 'listening')).toBe(1);
    expect(uniqueTried([], 'mock')).toBe(0);
  });
});
