import type { RouteObject } from 'react-router';

/**
 * Routes of the progress feature: `/progress` with its tabs in `?tab=`, and `/progress/drill/:skill/:tag`, a short
 * drill on one question type from the mistakes log (lazy, so a problem here never breaks other screens).
 */
export const routes: RouteObject[] = [
  { path: '/progress', lazy: () => import('./ProgressScreen').then((m) => ({ Component: m.ProgressScreen })) },
  { path: '/progress/drill/:skill/:tag', lazy: () => import('./drill/DrillScreen').then((m) => ({ Component: m.DrillScreen })) },
];
