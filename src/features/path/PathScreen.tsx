/**
 * Route `/path`: the guided journey from Ground level to Cloud Nine. The path is built from the manifest for the
 * learner's module; progress comes from the stores. Nothing is locked: the next step glows and "Continue" opens it.
 *
 * Phone: summary card, then the full-bleed trail (scrolled to Nimbus on arrival) with a floating Continue pill once
 * the summary is out of view. Desktop: a sticky side column (climb scene, summary, stage list) beside the trail.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { manifest } from '@/content';
import { ClimbScene, EmptyArt } from '@/graphics/art';
import { useGame, useProfile, useProgress } from '@/store';
import { Badge, Button, EmptyState, ErrorState, Page, PageHeader, Skeleton, cx, useIsMobile, useReducedMotion } from '@/ui';
import { celebrateStages } from './celebrate';
import { buildPath, type PathStage } from './logic/buildPath';
import { altitudeLabel, pathStatus, stagesToCelebrate, type NodeStatus } from './logic/progress';
import { StageList } from './components/StageList';
import { Summary } from './components/Summary';
import { KIND_META } from './components/kinds';

/* The trail is the heavy part (art and many nodes), so it streams in behind a skeleton. */
const Trail = lazy(() => import('./components/Trail').then((m) => ({ default: m.Trail })));

function TrailSkeleton() {
  return (
    <div className="flex flex-col items-center gap-10 rounded-3xl border border-line/60 bg-surface-2 p-8" aria-busy="true" aria-label="Loading the trail">
      <Skeleton variant="circle" width={120} height={120} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={cx('flex items-center gap-3', i % 2 ? 'self-end' : 'self-start')}>
          <Skeleton variant="circle" width={56} height={56} />
          <Skeleton width={150} height={44} />
        </div>
      ))}
      <Skeleton width="80%" height={120} />
    </div>
  );
}

function safeBuild(module: 'academic' | 'general'): { stages: PathStage[]; error: unknown } {
  try {
    return { stages: buildPath(manifest, module), error: null };
  } catch (error) {
    return { stages: [], error };
  }
}

/**
 * Scroll the window so an element sits in the middle of the screen. Done by hand: `scrollIntoView` also scrolls
 * clipped ancestors (the app frame), which slides the whole shell sideways or down.
 */
function scrollToCentre(el: Element | null, opts: { smooth: boolean; onlyIfHidden?: boolean }): void {
  if (!el) return;
  try {
    const r = el.getBoundingClientRect();
    const h = window.innerHeight || 800;
    if (opts.onlyIfHidden && r.top >= 80 && r.bottom <= h - 120) return;
    const top = Math.max(0, window.scrollY + r.top + r.height / 2 - h / 2);
    window.scrollTo({ top, behavior: opts.smooth ? 'smooth' : 'auto' });
  } catch {
    /* no scrolling in this browser */
  }
}

/** Move focus without scrolling (the caller has already scrolled smoothly to the element). */
function focusQuietly(el: Element | null): void {
  if (!(el instanceof HTMLElement)) return;
  try {
    el.focus({ preventScroll: true });
  } catch {
    /* focus options unsupported: skip rather than jump */
  }
}

export function PathScreen() {
  const module = useProfile((s) => s.profile.module);
  const best = useProgress((s) => s.best);
  const done = useProgress((s) => s.done);
  const counters = useGame((s) => s.counters);
  const markDone = useProgress((s) => s.markDone);
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const [retry, setRetry] = useState(0);
  const [fresh, setFresh] = useState<string[]>([]);
  const summaryRef = useRef<HTMLElement | null>(null);
  const [summaryVisible, setSummaryVisible] = useState(true);

  // `retry` is a dependency on purpose: "Try again" re-runs a failed build.
  const built = useMemo(() => safeBuild(module), [module, retry]);
  const status = useMemo(() => pathStatus(built.stages, { best, done }), [built.stages, best, done]);

  // Stage celebrations: once per stage, ever (the counter remembers).
  const toCelebrate = useMemo(() => stagesToCelebrate(status, counters), [status, counters]);
  useEffect(() => {
    if (toCelebrate.length === 0) return;
    setFresh(toCelebrate.map((s) => s.stage.id));
    celebrateStages(toCelebrate, { motion: !reduced });
  }, [toCelebrate, reduced]);

  // On arrival, bring Nimbus (the next step) into view.
  const nextId = status.next?.node.id ?? null;
  const [trailReady, setTrailReady] = useState(false);
  useEffect(() => {
    if (!trailReady) return;
    const id = window.setTimeout(() => {
      const target = nextId ? document.querySelector(`[data-node="${nextId}"] [data-node-anchor]`) : document.getElementById('path-summit');
      scrollToCentre(target, { smooth: false, onlyIfHidden: true });
    }, 60);
    return () => window.clearTimeout(id);
    // Only when the trail first appears, not every time progress changes.
  }, [trailReady]);

  // The floating Continue pill shows on phones once the summary card has scrolled away.
  useEffect(() => {
    const el = summaryRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    try {
      const io = new IntersectionObserver(([entry]) => setSummaryVisible(entry?.isIntersecting ?? true), { threshold: 0 });
      io.observe(el);
      return () => io.disconnect();
    } catch {
      return;
    }
  }, [built.stages.length]);

  const onOpen = useCallback((n: NodeStatus) => {
    // Tools have no activity of their own to record: opening one from the path counts as the step.
    if (n.node.kind === 'tool') markDone(n.node.doneKey);
  }, [markDone]);

  const locate = useCallback(() => {
    const target = nextId ? document.querySelector(`[data-node="${nextId}"] [data-node-anchor]`) : document.getElementById('path-summit');
    scrollToCentre(target, { smooth: !reduced });
    // Keyboard and screen reader users land on the step too (the scroll above already placed it).
    if (nextId) focusQuietly(document.querySelector(`[data-node="${nextId}"] a`));
  }, [nextId, reduced]);

  const jump = useCallback((stageId: string) => {
    // Aim at the stage's banner (the foot of its block), where the stage begins, and focus its first step.
    scrollToCentre(document.querySelector(`#stage-${stageId} [data-banner]`), { smooth: !reduced });
    focusQuietly(document.querySelector(`#stage-${stageId} [data-node] a`));
  }, [reduced]);

  const onTrailReady = useCallback(() => setTrailReady(true), []);

  const moduleLabel = module === 'general' ? 'General Training' : 'Academic';
  const header = (
    <PageHeader
      eyebrow={`${moduleLabel} path`}
      title="Your path to Cloud Nine"
      subtitle={status.total > 0
        ? `${status.stages.length} stages, ${status.total} steps, one cloud at a time. Every step is open: follow the glow.`
        : 'A guided climb through the whole content bank.'}
      art={!mobile && status.total > 0 ? (
        <ClimbScene progress={status.pct} className="w-full" />
      ) : undefined}
    />
  );

  if (built.error) {
    return (
      <Page title="Learning path">
        {header}
        <ErrorState title="The path would not load" error={built.error} onRetry={() => setRetry((n) => n + 1)} back="/" backLabel="Back to home" />
      </Page>
    );
  }

  if (built.stages.length === 0) {
    return (
      <Page title="Learning path">
        {header}
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title="The path is still being laid"
          body="Lessons and practice sets arrive soon. Meanwhile, the guide is a great place to start."
          action={<Button to="/guide" iconRight={ArrowRight}>Open the guide</Button>}
        />
      </Page>
    );
  }

  const next = status.next;
  return (
    <Page title="Learning path" width="default">
      {header}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]" aria-label="Your progress">
          <Summary ref={summaryRef} status={status} onContinue={onOpen} onLocate={locate} wide={!mobile} />
          {!mobile && <StageList status={status} onJump={jump} />}
        </aside>
        <div className="min-w-0">
          <Suspense fallback={<TrailSkeleton />}>
            <TrailMount status={status} onOpen={onOpen} fresh={fresh} onReady={onTrailReady} />
          </Suspense>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-muted">
            <Badge tone="neutral" size="sm">Tip</Badge>
            Steps tick themselves off as you finish them anywhere in the app.
            <Link to="/progress" className="font-semibold text-brand-ink underline-offset-2 hover:underline">See your progress</Link>
          </p>
        </div>
      </div>

      {mobile && next && !summaryVisible && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 animate-rise">
          <div className="pointer-events-auto w-full max-w-sm">
            <Link
              to={next.node.to}
              onClick={() => onOpen(next)}
              className="skill-brand flex min-h-14 items-center gap-3 rounded-full bg-linear-to-br from-skill-from to-skill-to py-2 pl-2 pr-5 text-white shadow-pop"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-current/20" aria-hidden="true">
                {(() => {
                  const Icon = KIND_META[next.node.kind].icon;
                  return <Icon className="size-5" />;
                })()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-white/85">Continue</span>
                <span className="block truncate font-display text-sm font-bold">{next.node.title}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          </div>
        </div>
      )}
    </Page>
  );
}

/** Renders the lazy trail and reports once it is on screen (for the arrival scroll). */
function TrailMount({ status, onOpen, fresh, onReady }: {
  status: ReturnType<typeof pathStatus>; onOpen: (n: NodeStatus) => void; fresh: string[]; onReady: () => void;
}) {
  useEffect(() => { onReady(); }, [onReady]);
  return <Trail status={status} onOpen={onOpen} freshStages={fresh} />;
}
