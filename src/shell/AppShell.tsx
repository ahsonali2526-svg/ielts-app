import { Suspense, useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { storageStatus } from '@/lib/storage';
import { useProfile } from '@/store';
import { cx, toast, Toaster, useReducedMotion } from '@/ui';
import { CelebrationLayer } from './celebrations/CelebrationLayer';
import { ChromeProvider, useChrome } from './chrome';
import { TabBar, TopBar } from './MobileNav';
import { activeNavId, chromeHiddenForPath, onboardingRedirect } from './nav';
import { requestPersistentStorage } from './persist';
import { useSidebarCollapsed } from './prefs';
import { NavProgress, PageSkeleton } from './RouteStates';
import { SearchPalette } from './search/SearchPalette';
import { searchShortcut, toggleSearch } from './search/searchStore';
import { Sidebar, SIDEBAR_WIDTH } from './Sidebar';
import { SkyDecor } from './SkyDecor';
import { useRouteEffects } from './useRouteEffects';

/** Is the keyboard focus in a place where "/" means typing, not a shortcut? */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

/** Cmd/Ctrl+K anywhere, or "/" outside a text field, opens search. Off while the chrome is hidden (a running test). */
function useSearchShortcut(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = searchShortcut(event, isTyping(event.target), document.querySelector('[aria-modal="true"]') !== null);
      if (!action) return;
      event.preventDefault();
      toggleSearch();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled]);
}

/** After onboarding: ask once for persistent storage, and say so when this browser cannot save at all. */
function useStorageCare(onboarded: boolean) {
  const warned = useRef(false);
  useEffect(() => {
    if (!onboarded) return;
    void requestPersistentStorage();
    if (warned.current) return;
    warned.current = true;
    try {
      if (storageStatus() === 'memory') {
        toast.info('Progress is not being saved', {
          id: 'c9-storage-memory',
          description: 'This browser is blocking storage (private mode or strict settings), so progress lasts until you close the tab.',
          duration: 9000,
        });
      }
    } catch {
      /* storage status unknown: say nothing */
    }
  }, [onboarded]);
}

/** Screen area: route transition, lazy-screen fallback and the outlet. */
function RouteView() {
  const { pathname } = useLocation();
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={pathname}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </motion.div>
  );
}

function ShellLayout() {
  const { pathname } = useLocation();
  const { hidden } = useChrome();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const mainRef = useRef<HTMLElement>(null);
  const onboarded = useProfile((s) => s.profile.onboarded);

  useRouteEffects(mainRef);
  useSearchShortcut(!hidden);
  useStorageCare(onboarded);

  const active = activeNavId(pathname);
  return (
    <div className="sky relative min-h-dvh">
      {hidden ? null : (
        <button
          type="button"
          onClick={() => mainRef.current?.focus()}
          className="sr-only z-[90] rounded-2xl bg-surface px-4 py-3 font-display font-bold text-brand-ink shadow-pop focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </button>
      )}
      <NavProgress />
      {hidden ? null : <Sidebar active={active} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />}
      <div className={cx('relative min-h-dvh transition-[padding] duration-300 ease-out', !hidden && (collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded))}>
        {hidden ? null : <TopBar />}
        <div className="relative">
          <SkyDecor />
          <main ref={mainRef} id="main" tabIndex={-1} className="relative z-[1] outline-none [&_h1:focus]:outline-none">
            <RouteView />
          </main>
        </div>
      </div>
      {hidden ? null : <TabBar />}
      <SearchPalette />
      <CelebrationLayer inset={hidden ? undefined : collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded} />
      <Toaster />
    </div>
  );
}

/**
 * The application frame for every route: navigation (sidebar on desktop, top bar and tab bar on phones), the sky
 * backdrop, search, celebrations and toasts. A learner who has not finished onboarding is sent to /welcome first.
 */
export function AppShell() {
  const location = useLocation();
  const onboarded = useProfile((s) => s.profile.onboarded);
  const redirect = onboardingRedirect(location.pathname, onboarded);
  if (redirect) return <Navigate to={redirect} replace state={{ from: `${location.pathname}${location.search}` }} />;
  return (
    <ChromeProvider routeHidden={chromeHiddenForPath(location.pathname)}>
      <ShellLayout />
    </ChromeProvider>
  );
}
