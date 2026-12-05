import { describe, expect, it } from 'vitest';
import { backAction, parentPath, screenPaths } from '../backNav';
import { router } from '../router';

const screens = screenPaths(router.routes);

describe('screenPaths', () => {
  it('lists the parameter-free screens of the real route table', () => {
    for (const path of ['/', '/listening', '/reading', '/writing', '/writing/samples', '/vocabulary', '/guide', '/mock', '/progress', '/settings', '/welcome']) {
      expect(screens).toContain(path);
    }
    expect(screens.some((path) => path.includes(':') || path.includes('*'))).toBe(false);
  });
});

describe('parentPath', () => {
  it('goes from an item to its skill hub', () => {
    expect(parentPath('/listening/ls-t01-p2', screens)).toBe('/listening');
    expect(parentPath('/reading/rd-01', screens)).toBe('/reading');
    expect(parentPath('/speaking/cue/c-12', screens)).toBe('/speaking');
    expect(parentPath('/vocabulary/deck/core-1', screens)).toBe('/vocabulary');
    expect(parentPath('/mock/result/a-1', screens)).toBe('/mock');
    expect(parentPath('/progress/drill/reading/tfng', screens)).toBe('/progress');
  });

  it('stops at the nearest screen above, not always the hub', () => {
    expect(parentPath('/writing/samples/s-3', screens)).toBe('/writing/samples');
    expect(parentPath('/writing/samples', screens)).toBe('/writing');
  });

  it('sends hubs and other top-level screens Home, and Home has no parent', () => {
    for (const hub of ['/listening', '/learn', '/vocabulary', '/settings', '/tools', '/path']) expect(parentPath(hub, screens)).toBe('/');
    expect(parentPath('/', screens)).toBeNull();
    expect(parentPath('', screens)).toBeNull();
  });

  it('ignores trailing slashes and queries', () => {
    expect(parentPath('/listening/ls-t01-p2/', screens)).toBe('/listening');
    expect(parentPath('/settings?section=data', screens)).toBe('/');
  });
});

describe('backAction', () => {
  const base = { screens, onboarded: true, historyIndex: 0 };

  it('leaves the app from Home, even with history behind it', () => {
    expect(backAction({ ...base, pathname: '/' })).toEqual({ kind: 'exit' });
    expect(backAction({ ...base, pathname: '/', historyIndex: 4 })).toEqual({ kind: 'exit' });
  });

  it('goes to the previous screen when the app has history', () => {
    expect(backAction({ ...base, pathname: '/listening/ls-t01-p2', historyIndex: 2 })).toEqual({ kind: 'history' });
  });

  it('goes up when a screen was opened directly: item, then hub, then Home', () => {
    expect(backAction({ ...base, pathname: '/listening/ls-t01-p2' })).toEqual({ kind: 'navigate', to: '/listening' });
    expect(backAction({ ...base, pathname: '/listening', historyIndex: null })).toEqual({ kind: 'navigate', to: '/' });
    expect(backAction({ ...base, pathname: '/listening', historyIndex: undefined })).toEqual({ kind: 'navigate', to: '/' });
  });

  it('leaves the app from the welcome flow before onboarding, history or not', () => {
    expect(backAction({ ...base, onboarded: false, pathname: '/welcome' })).toEqual({ kind: 'exit' });
    expect(backAction({ ...base, onboarded: false, pathname: '/welcome', historyIndex: 3 })).toEqual({ kind: 'exit' });
  });

  it('treats the welcome flow like any screen once onboarded', () => {
    expect(backAction({ ...base, pathname: '/welcome' })).toEqual({ kind: 'navigate', to: '/' });
    expect(backAction({ ...base, pathname: '/welcome', historyIndex: 1 })).toEqual({ kind: 'history' });
  });
});
