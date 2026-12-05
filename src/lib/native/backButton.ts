/**
 * The Android Back button. Without a listener the WebView walks its own page history and then closes the app,
 * which skips the app's screens; with one, Back works the way Android apps are expected to:
 *
 *   1. an open dialog, sheet or picker closes (and a screen with unsaved work asks first, through its own
 *      `useBackHandler`, or through the router's blocker for a mock test);
 *   2. otherwise the rules in `@/shell/backNav` pick the previous screen, the screen above, or leaving the app,
 *      which only minimises it so it comes back where it was.
 *
 * Does nothing in a browser, where the browser's own Back button already walks the hash history.
 */
import { App } from '@capacitor/app';
import { runBackHandlers } from '@/lib/backStack';
import { backAction, screenPaths, type BackAction, type RouteLike } from '@/shell/backNav';
import { useProfile } from '@/store/profile';
import { isNative } from './notifications';

/** The bits of a data router this needs (React Router's `createHashRouter` result). */
export interface BackRouter {
  state: { location: { pathname: string } };
  routes: readonly RouteLike[];
  navigate(delta: number): unknown;
  navigate(to: string, opts?: { replace?: boolean }): unknown;
}

/** React Router keeps its own history index in `history.state.idx`. */
export function historyIndex(): number | null {
  try {
    const state: unknown = window.history.state;
    if (state && typeof state === 'object' && 'idx' in state) {
      const idx = (state as { idx: unknown }).idx;
      return typeof idx === 'number' ? idx : null;
    }
  } catch {
    /* no history here */
  }
  return null;
}

async function leaveApp(): Promise<void> {
  try {
    await App.minimizeApp();
  } catch {
    try {
      await App.exitApp();
    } catch {
      /* nothing more to do */
    }
  }
}

/** Handle one Back press. Returns what was done, for tests. */
export function handleBack(router: BackRouter): BackAction | 'handled' {
  if (runBackHandlers()) return 'handled';
  const action = backAction({
    pathname: router.state.location.pathname,
    historyIndex: historyIndex(),
    onboarded: useProfile.getState().profile.onboarded,
    screens: screenPaths(router.routes),
  });
  if (action.kind === 'history') void router.navigate(-1);
  else if (action.kind === 'navigate') void router.navigate(action.to, { replace: true });
  else void leaveApp();
  return action;
}

let installed = false;

/** Listen for Back (Android app only). Safe to call more than once. */
export function installBackButton(router: BackRouter): void {
  if (installed || !isNative()) return;
  installed = true;
  try {
    void App.addListener('backButton', () => {
      handleBack(router);
    }).catch(() => {
      installed = false;
    });
  } catch {
    installed = false;
  }
}
