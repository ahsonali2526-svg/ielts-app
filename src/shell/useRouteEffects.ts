/**
 * What happens on every route change: a fallback tab title, scroll position (top for a new page, restored on
 * back/forward), and focus moved to the new screen's main heading so screen readers announce it.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { APP_NAME } from '@/ui';
import { titleForPath } from './nav';

/** History entries whose scroll position is remembered for the back button. */
const MAX_POSITIONS = 60;

function scrollToY(top: number) {
  try {
    // "instant" overrides the smooth scrolling set on <html>: a new page starts at the top.
    window.scrollTo({ top, left: 0, behavior: 'instant' });
  } catch {
    try {
      window.scrollTo(0, top);
    } catch {
      /* no scrolling in this environment */
    }
  }
}

/** Focus the screen's h1 (made focusable for the purpose), unless the screen or a dialog already took focus. */
function focusHeading(main: HTMLElement): boolean {
  const current = document.activeElement;
  if (current && current !== document.body && current !== main && main.contains(current) && current.tagName !== 'A') return true;
  if (document.querySelector('[aria-modal="true"]')) return true;
  const heading = main.querySelector<HTMLElement>('h1');
  if (!heading) return false;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
  return true;
}

export function useRouteEffects(mainRef: RefObject<HTMLElement | null>): void {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const keyRef = useRef(location.key);
  // The entry we arrived on: no scroll reset or focus move for the very first screen (also under StrictMode).
  const scrolledFor = useRef(location.key);
  const focusedFor = useRef(location.pathname);
  const pathRef = useRef(location.pathname);

  // Remember where each history entry was scrolled to, for the back button.
  useEffect(() => {
    keyRef.current = location.key;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const map = positions.current;
        // Re-insert so the map stays in recency order, then forget the oldest entries (a long session stays small).
        map.delete(keyRef.current);
        map.set(keyRef.current, window.scrollY);
        if (map.size > MAX_POSITIONS) {
          const oldest = map.keys().next();
          if (!oldest.done) map.delete(oldest.value);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [location.key]);

  // Layout effect: runs before the new screen's own `useDocumentTitle` effect, which then wins.
  useLayoutEffect(() => {
    const title = titleForPath(location.pathname);
    try {
      document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
    } catch {
      /* no document title in this environment */
    }
  }, [location.pathname]);

  useLayoutEffect(() => {
    if (scrolledFor.current === location.key) return undefined;
    scrolledFor.current = location.key;
    const samePage = pathRef.current === location.pathname;
    pathRef.current = location.pathname;
    if (navigationType !== 'POP') {
      // A filter or tab kept in the query string should not throw the learner back to the top.
      if (!samePage) scrollToY(0);
      return undefined;
    }
    const target = positions.current.get(location.key) ?? 0;
    scrollToY(target);
    // Content that loads a moment later may not be tall enough yet: try again briefly.
    const timers = [120, 360].map((ms) =>
      window.setTimeout(() => {
        if (Math.abs(window.scrollY - target) > 4) scrollToY(target);
      }, ms),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [location.key, location.pathname, navigationType]);

  useEffect(() => {
    if (focusedFor.current === location.pathname) return undefined;
    focusedFor.current = location.pathname;
    let frame = 0;
    let tries = 0;
    const attempt = () => {
      const main = mainRef.current;
      if (!main || focusHeading(main)) return;
      tries += 1;
      // Lazy screens may render their heading a few frames later; fall back to the main region.
      if (tries < 40) frame = window.requestAnimationFrame(attempt);
      else main.focus({ preventScroll: true });
    };
    frame = window.requestAnimationFrame(attempt);
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, mainRef]);
}
