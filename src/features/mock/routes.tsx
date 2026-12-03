import type { RouteObject } from 'react-router';

/** Routes of the mock feature. Lazy, so a problem here never breaks the rest of the app. Paths are absolute hash routes. */
export const routes: RouteObject[] = [
  { path: '/mock', lazy: () => import('./hub/MockHub').then((m) => ({ Component: m.MockHub })) },
  { path: '/mock/result/:attemptId', lazy: () => import('./result/MockResultScreen').then((m) => ({ Component: m.MockResultScreen })) },
  { path: '/mock/:id', lazy: () => import('./runner/MockRunner').then((m) => ({ Component: m.MockRunner })) },
];
