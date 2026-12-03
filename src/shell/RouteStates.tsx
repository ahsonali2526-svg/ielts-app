import { useEffect, useState } from 'react';
import { isRouteErrorResponse, useLocation, useNavigation, useRouteError } from 'react-router';
import { House, RotateCw, Search } from 'lucide-react';
import { EmptyArt, Mascot } from '@/graphics/art';
import { Button, ErrorState, Page, Skeleton, useReducedMotion } from '@/ui';
import { openSearch } from './search/searchStore';

/* ------------------------------------------------------------------ loading */

/** Placeholder while a lazy screen loads: the shape of a typical screen, never a blank page. */
export function PageSkeleton() {
  return (
    <Page aria-busy="true" aria-label="Loading">
      <div className="mb-8 flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <Skeleton className="mb-3 h-7 w-28 rounded-full" />
          <Skeleton className="h-9 w-3/5 max-w-md rounded-2xl" />
          <Skeleton variant="text" lines={2} className="mt-4 max-w-xl" />
        </div>
        <Skeleton className="hidden size-36 shrink-0 rounded-[2rem] sm:block" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton variant="card" />
        <Skeleton variant="card" />
        <Skeleton variant="card" className="hidden lg:block" />
      </div>
      <span className="sr-only" role="status">
        Loading
      </span>
    </Page>
  );
}

/** Slim progress bar at the very top while the router fetches a lazy screen (after a short delay, so fast loads never flash). */
export function NavProgress() {
  const navigation = useNavigation();
  const busy = navigation.state !== 'idle';
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!busy) {
      setVisible(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setVisible(true), 140);
    return () => window.clearTimeout(timer);
  }, [busy]);
  if (!visible) return null;
  return (
    <div role="progressbar" aria-label="Loading the next screen" className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] overflow-hidden bg-brand-soft/60">
      <div className={reduce ? 'h-full w-2/3 bg-brand' : 'h-full w-1/3 animate-[c9-nav-progress_1.1s_ease-in-out_infinite] rounded-full bg-linear-to-r from-brand to-brand-strong'} />
      <style>{'@keyframes c9-nav-progress { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }'}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ not found */

/** Friendly 404: a way home and a way to search. */
export function NotFound() {
  const { pathname } = useLocation();
  return (
    <Page width="narrow" title="Page not found">
      <div className="flex flex-col items-center pt-6 text-center sm:pt-12">
        <EmptyArt kind="no-results" size={220} />
        <p className="mt-4 inline-flex h-7 items-center rounded-full bg-surface-3 px-3 font-mono text-xs text-muted">{pathname}</p>
        <h1 className="mt-4 text-balance font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">This page has floated away</h1>
        <p className="mt-3 max-w-md text-pretty text-lg leading-relaxed text-muted">We could not find it. The link may be old or have a typo. Everything you have saved is still here.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button to="/" icon={House}>
            Back to home
          </Button>
          <Button variant="outline" icon={Search} onClick={() => openSearch()}>
            Search
          </Button>
        </div>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ errors */

/** A screen chunk from an older build that the browser can no longer fetch (after an update). */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch/i.test(message);
}

function reload() {
  try {
    window.location.reload();
  } catch {
    /* reload blocked in a sandboxed frame */
  }
}

/** Route-level error boundary: Nimbus, the error kept in small print, a retry and a way home. */
export function RouteError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;
  const stale = isStaleChunkError(error);
  return (
    <Page width="narrow" title="Something went wrong">
      <div className="flex flex-col items-center pt-4 sm:pt-10">
        <Mascot mood="sad" size={132} label="Nimbus looks worried" />
        <h1 className="sr-only">Something went wrong</h1>
        <ErrorState
          className="mt-4 w-full"
          title={stale ? 'A newer version is ready' : 'This screen hit a snag'}
          message={stale ? 'Cloud Nine was updated. Reload to get the latest screens. Your progress is safe.' : 'Nimbus tripped over a cloud. Your progress is safe, so try again or head home.'}
          error={stale ? undefined : error}
          onRetry={reload}
          retryLabel={stale ? 'Reload' : 'Try again'}
          back="/"
          backLabel="Back to home"
        />
      </div>
    </Page>
  );
}

/** Last-resort boundary for a crash in the shell itself: no chrome, plain recovery. */
export function ShellError() {
  return (
    <div className="sky grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-md flex-col items-center text-center">
        <Mascot mood="sad" size={120} />
        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Cloud Nine needs a restart</h1>
        <p className="mt-2 text-muted">Something went wrong while loading. Your progress is saved on this device.</p>
        <Button className="mt-5" icon={RotateCw} onClick={reload}>
          Reload
        </Button>
      </div>
    </div>
  );
}
