import type { RouteObject } from 'react-router';

/** Routes of the home feature: the dashboard at `/` (lazy, so a problem here never breaks other screens). */
export const routes: RouteObject[] = [
  { path: '/', lazy: () => import('./HomeScreen').then((m) => ({ Component: m.HomeScreen })) },
];
