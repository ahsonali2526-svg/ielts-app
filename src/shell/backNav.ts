/**
 * Where the phone's Back button goes once no dialog, sheet or screen has claimed it. Pure, so every rule is tested;
 * `@/lib/native/backButton` runs it inside the Android app.
 *
 *   1. Home leaves the app (minimised, the way Android's own apps behave on their start screen).
 *   2. With in-app history, Back is the previous screen.
 *   3. Without it (a screen opened directly, or after a replace), Back goes up: an item to the nearest screen above
 *      it ("/writing/samples/x" to "/writing/samples", "/listening/ls-t01-p2" to "/listening"), a hub or any other
 *      top-level screen to Home.
 *   4. The welcome flow before onboarding has nowhere else to go (every other screen redirects to it), so it leaves
 *      the app too. Its own steps are a screen handler and go first.
 *
 * The parent of a path comes from the route table itself: drop the last segment until what is left is a screen
 * that needs no parameters. Nothing here lists features by hand, so a new route gets the right parent for free.
 */
import { normalizePath } from './nav';

export type BackAction = { kind: 'history' } | { kind: 'navigate'; to: string } | { kind: 'exit' };

export interface BackContext {
  /** Current hash-router path ("/listening/ls-t01-p2"). */
  pathname: string;
  /** React Router's position in this tab's history (`window.history.state.idx`): above 0 means there is a screen to go back to. */
  historyIndex: number | null | undefined;
  /** Has the learner finished the welcome flow? Before that every screen but the welcome flow redirects to it. */
  onboarded: boolean;
  /** Paths of the screens that need no parameters ("/", "/listening", "/writing/samples"), from `screenPaths`. */
  screens: readonly string[];
}

const HOME = '/';
const WELCOME = '/welcome';

/** The part of a route object this reads (React Router's route objects fit). */
export interface RouteLike {
  path?: string;
  children?: readonly RouteLike[];
}

/** Every route path without a `:param` or `*`, normalised, from a React Router route tree. */
export function screenPaths(routes: readonly RouteLike[]): string[] {
  const out = new Set<string>();
  const walk = (list: readonly RouteLike[]) => {
    for (const route of list) {
      const path = route.path;
      if (typeof path === 'string' && path.startsWith('/') && !path.includes(':') && !path.includes('*')) out.add(normalizePath(path));
      if (route.children) walk(route.children);
    }
  };
  walk(routes);
  return [...out];
}

/** The screen one level up from `pathname`: the nearest parameter-free screen above it, else Home. Home has none. */
export function parentPath(pathname: string, screens: readonly string[]): string | null {
  const path = normalizePath(pathname);
  if (path === HOME) return null;
  const known = new Set(screens.map(normalizePath));
  const parts = path.split('/').filter(Boolean);
  for (let keep = parts.length - 1; keep > 0; keep -= 1) {
    const candidate = `/${parts.slice(0, keep).join('/')}`;
    if (known.has(candidate)) return candidate;
  }
  return HOME;
}

/** What Back should do on this screen. */
export function backAction(ctx: BackContext): BackAction {
  const path = normalizePath(ctx.pathname);
  if (path === HOME) return { kind: 'exit' };
  const welcome = path === WELCOME || path.startsWith(`${WELCOME}/`);
  // Before onboarding every other screen sends the learner straight back here (even an older one in the history,
  // say Settings just before a reset), so going anywhere would look like nothing happened.
  if (welcome && !ctx.onboarded) return { kind: 'exit' };
  if (typeof ctx.historyIndex === 'number' && ctx.historyIndex > 0) return { kind: 'history' };
  if (welcome) return { kind: 'navigate', to: HOME };
  const parent = parentPath(path, ctx.screens);
  return parent === null ? { kind: 'exit' } : { kind: 'navigate', to: parent };
}
