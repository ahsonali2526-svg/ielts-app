import type { RouteObject } from 'react-router';

/** Routes of the path feature: the guided learning path at `/path` (lazy, so a problem here never breaks other screens). */
export const routes: RouteObject[] = [
  { path: '/path', lazy: () => import('./PathScreen').then((m) => ({ Component: m.PathScreen })) },
];
