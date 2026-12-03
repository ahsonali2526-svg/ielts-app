import type { RouteObject } from 'react-router';

/** Routes of the reading feature. Lazy, so a problem here never breaks the rest of the app. Paths are absolute hash routes. */
export const routes: RouteObject[] = [
  { path: '/reading', lazy: () => import('./ReadingHub').then((m) => ({ Component: m.ReadingHub })) },
  { path: '/reading/:id', lazy: () => import('./ReadingSetScreen').then((m) => ({ Component: m.ReadingSetScreen })) },
];
