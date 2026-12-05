/**
 * The Android Back button with the App plugin mocked: dialogs and screens get the press first, then the previous
 * screen, the screen above, or leaving the app from Home. Off the phone nothing is installed.
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const app = vi.hoisted(() => ({
  native: false,
  listeners: [] as (() => void)[],
  minimizeApp: vi.fn(async () => {}),
  exitApp: vi.fn(async () => {}),
}));

vi.mock('@capacitor/app', () => ({
  App: {
    minimizeApp: app.minimizeApp,
    exitApp: app.exitApp,
    addListener: vi.fn(async (_event: string, fn: () => void) => {
      app.listeners.push(fn);
      return { remove: async () => {} };
    }),
  },
}));
vi.mock('./notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./notifications')>()),
  isNative: () => app.native,
}));

import { clearBackHandlers, pushBackHandler } from '@/lib/backStack';
import { useProfile } from '@/store/profile';
import { Modal } from '@/ui';
import { handleBack, installBackButton, type BackRouter } from './backButton';

const ROUTES = [{ children: [{ path: '/' }, { path: '/listening' }, { path: '/listening/:id' }, { path: '/welcome' }] }];

function fakeRouter(pathname: string) {
  const navigate = vi.fn();
  const router: BackRouter = { state: { location: { pathname } }, routes: ROUTES, navigate };
  return { router, navigate };
}

function setHistoryIndex(idx: number | null) {
  window.history.replaceState(idx === null ? null : { usr: null, key: 'k', idx }, '');
}

beforeEach(() => {
  clearBackHandlers();
  setHistoryIndex(0);
  useProfile.setState((s) => ({ profile: { ...s.profile, onboarded: true } }));
  app.minimizeApp.mockClear();
  app.exitApp.mockClear();
});
afterEach(() => cleanup());

describe('handleBack', () => {
  it('minimises the app on Home instead of closing it', () => {
    const { router, navigate } = fakeRouter('/');
    expect(handleBack(router)).toEqual({ kind: 'exit' });
    expect(app.minimizeApp).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('falls back to closing when the phone cannot minimise', async () => {
    app.minimizeApp.mockRejectedValueOnce(new Error('not here'));
    handleBack(fakeRouter('/').router);
    await vi.waitFor(() => expect(app.exitApp).toHaveBeenCalledTimes(1));
  });

  it('goes back through the app history when there is some', () => {
    setHistoryIndex(3);
    const { router, navigate } = fakeRouter('/listening/ls-t01-p2');
    expect(handleBack(router)).toEqual({ kind: 'history' });
    expect(navigate).toHaveBeenCalledWith(-1);
  });

  it('goes up to the hub, then Home, from a screen opened directly', () => {
    setHistoryIndex(null);
    const item = fakeRouter('/listening/ls-t01-p2');
    handleBack(item.router);
    expect(item.navigate).toHaveBeenCalledWith('/listening', { replace: true });
    const hub = fakeRouter('/listening');
    handleBack(hub.router);
    expect(hub.navigate).toHaveBeenCalledWith('/', { replace: true });
    expect(app.minimizeApp).not.toHaveBeenCalled();
  });

  it('leaves the app from the first welcome screen of a first run', () => {
    useProfile.setState((s) => ({ profile: { ...s.profile, onboarded: false } }));
    setHistoryIndex(2);
    const { router, navigate } = fakeRouter('/welcome');
    handleBack(router);
    expect(navigate).not.toHaveBeenCalled();
    expect(app.minimizeApp).toHaveBeenCalledTimes(1);
  });

  it('lets a screen with unsaved work answer first', () => {
    const ask = vi.fn();
    pushBackHandler(ask);
    const { router, navigate } = fakeRouter('/listening/ls-t01-p2');
    expect(handleBack(router)).toBe('handled');
    expect(ask).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('closes an open dialog before anything else, and leaves a busy one open', () => {
    const screen = vi.fn();
    pushBackHandler(screen);
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open onClose={onClose} title="Filters">
        body
      </Modal>,
    );
    const { router, navigate } = fakeRouter('/listening');
    expect(handleBack(router)).toBe('handled');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen).not.toHaveBeenCalled();

    rerender(
      <Modal open onClose={onClose} title="Saving" dismissable={false}>
        body
      </Modal>,
    );
    expect(handleBack(router)).toBe('handled');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();

    rerender(
      <Modal open={false} onClose={onClose} title="Saving">
        body
      </Modal>,
    );
    act(() => {
      handleBack(router);
    });
    expect(screen).toHaveBeenCalledTimes(1);
  });
});

describe('installBackButton', () => {
  it('does nothing in a browser', () => {
    app.native = false;
    installBackButton(fakeRouter('/').router);
    expect(app.listeners).toHaveLength(0);
  });

  it('listens for Back once inside the app', () => {
    app.native = true;
    const { router } = fakeRouter('/');
    installBackButton(router);
    installBackButton(router);
    expect(app.listeners).toHaveLength(1);
    app.listeners[0]?.();
    expect(app.minimizeApp).toHaveBeenCalledTimes(1);
  });
});
