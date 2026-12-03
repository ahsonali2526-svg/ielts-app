import { useCallback, useEffect, useSyncExternalStore } from 'react';

function getMql(query: string): MediaQueryList | null {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
  } catch {
    return null;
  }
}

/** Live result of a CSS media query. `false` where `matchMedia` is missing (old browsers, tests). */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = getMql(query);
      if (!mql) return () => undefined;
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
      }
      // Safari < 14 only has the deprecated listener API.
      mql.addListener(onChange);
      return () => mql.removeListener(onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => getMql(query)?.matches ?? false,
    () => false,
  );
}

/** Phone and tablet layout: below the `lg` breakpoint (1024px), where the bottom tab bar is shown. */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 1023.98px)');
}

type MotionOverride = 'reduce' | 'full' | null;

function readMotionOverride(): MotionOverride {
  if (typeof document === 'undefined') return null;
  const value = document.documentElement.dataset.motion;
  return value === 'reduce' || value === 'full' ? value : null;
}

/*
 * Every animated component reads this hook, so a screen can hold dozens of subscribers. They share ONE
 * MutationObserver on <html>, created for the first subscriber and dropped with the last.
 */
const motionListeners = new Set<() => void>();
let motionObserver: MutationObserver | null = null;

function subscribeMotionOverride(onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return () => undefined;
  motionListeners.add(onChange);
  if (!motionObserver) {
    try {
      motionObserver = new MutationObserver(() => {
        for (const listener of motionListeners) listener();
      });
      motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    } catch {
      motionObserver = null;
    }
  }
  return () => {
    motionListeners.delete(onChange);
    if (motionListeners.size === 0 && motionObserver) {
      motionObserver.disconnect();
      motionObserver = null;
    }
  };
}

/**
 * Should JS-driven motion be skipped? The in-app switch (`<html data-motion="reduce" | "full">`) wins;
 * otherwise the system `prefers-reduced-motion` setting decides. CSS animation is handled globally already.
 */
export function useReducedMotion(): boolean {
  const system = useMediaQuery('(prefers-reduced-motion: reduce)');
  const override = useSyncExternalStore(subscribeMotionOverride, readMotionOverride, () => null);
  if (override === 'reduce') return true;
  if (override === 'full') return false;
  return system;
}

export const APP_NAME = 'Cloud Nine IELTS';

/**
 * Sets the tab title to "<title> · Cloud Nine IELTS". An empty string gives the app name alone;
 * `null` / `undefined` leaves the title untouched (handy while data is still loading).
 */
export function useDocumentTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (typeof document === 'undefined' || title === null || title === undefined) return;
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
  }, [title]);
}
