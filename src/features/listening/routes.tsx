import type { RouteObject } from 'react-router';

/** Routes of the listening feature. Paths are absolute hash routes; screens load lazily so one bad chunk never breaks the app. */
export const routes: RouteObject[] = [
  { path: '/listening', lazy: () => import('./hub/ListeningHub').then((m) => ({ Component: m.ListeningHub })) },
  { path: '/listening/:id', lazy: () => import('./set/ListeningSetScreen').then((m) => ({ Component: m.ListeningSetScreen })) },
];
