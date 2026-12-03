/**
 * Navigation chrome control. A screen that needs the whole window (a running mock test, a focus mode) hides the
 * sidebar, top bar and tab bar while it is mounted:
 *
 *   useChrome({ hidden: running });
 *
 * Requests are counted, so two screens (or a screen and a dialog) can ask at once and the chrome comes back only
 * when the last one lets go. Outside the shell (unit tests, galleries) the hook is a harmless no-op.
 */
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

export interface ChromeOptions {
  /** Hide the navigation chrome while the calling component is mounted. */
  hidden?: boolean;
}

export interface ChromeState {
  /** True when the chrome is hidden (by any screen, or by the route itself, e.g. /welcome). */
  hidden: boolean;
}

interface ChromeApi extends ChromeState {
  /** Ask for the chrome to be hidden. Returns the release function (safe to call twice). */
  hide: () => () => void;
}

const ChromeContext = createContext<ChromeApi>({ hidden: false, hide: () => () => undefined });

export function ChromeProvider({ routeHidden = false, children }: { routeHidden?: boolean; children: ReactNode }) {
  const [requests, setRequests] = useState(0);
  const hide = useCallback(() => {
    setRequests((n) => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setRequests((n) => Math.max(0, n - 1));
    };
  }, []);
  const hidden = routeHidden || requests > 0;
  const api = useMemo(() => ({ hidden, hide }), [hidden, hide]);
  return <ChromeContext.Provider value={api}>{children}</ChromeContext.Provider>;
}

/**
 * Hide (or keep) the navigation chrome while this component is mounted. Returns the current chrome state.
 * Uses a layout effect, so the chrome is gone before the first paint of the screen (no flash of navigation).
 */
export function useChrome(options: ChromeOptions = {}): ChromeState {
  const { hidden, hide } = useContext(ChromeContext);
  const wantHidden = options.hidden === true;
  useLayoutEffect(() => (wantHidden ? hide() : undefined), [wantHidden, hide]);
  return { hidden };
}
