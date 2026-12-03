import type { RouteObject } from 'react-router';

/** Routes of the progress feature: `/progress` with its tabs in `?tab=` (lazy, so a problem here never breaks other screens). */
export const routes: RouteObject[] = [
  { path: '/progress', lazy: () => import('./ProgressScreen').then((m) => ({ Component: m.ProgressScreen })) },
];
