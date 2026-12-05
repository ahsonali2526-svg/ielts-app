import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearBackHandlers, hasBackOverlay, pushBackHandler, runBackHandlers } from './backStack';

afterEach(() => clearBackHandlers());

describe('back stack', () => {
  it('reports nothing handled when empty', () => {
    expect(runBackHandlers()).toBe(false);
    expect(hasBackOverlay()).toBe(false);
  });

  it('asks overlays before screens, newest first', () => {
    const calls: string[] = [];
    pushBackHandler(() => void calls.push('screen'));
    pushBackHandler(() => void calls.push('dialog'), 'overlay');
    pushBackHandler(() => void calls.push('inner screen'));
    pushBackHandler(() => void calls.push('confirm'), 'overlay');
    expect(hasBackOverlay()).toBe(true);
    expect(runBackHandlers()).toBe(true);
    expect(calls).toEqual(['confirm']);
  });

  it('passes the press on when a handler returns false', () => {
    const outer = vi.fn();
    pushBackHandler(outer);
    pushBackHandler(() => false);
    expect(runBackHandlers()).toBe(true);
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it('forgets a handler once removed', () => {
    const handler = vi.fn();
    const remove = pushBackHandler(handler, 'overlay');
    remove();
    remove();
    expect(runBackHandlers()).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  it('counts a throwing handler as handled rather than letting Back escape', () => {
    pushBackHandler(() => {
      throw new Error('broken');
    });
    expect(runBackHandlers()).toBe(true);
  });
});
