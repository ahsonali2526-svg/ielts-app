import type { RouteObject } from 'react-router';

/** Routes of the games feature. Paths are absolute hash routes; screens are lazy chunks. */
export const routes: RouteObject[] = [
  { path: '/games', lazy: () => import('./GamesHub').then((m) => ({ Component: m.GamesHub })) },
  { path: '/games/:gameId', lazy: () => import('./GameScreen').then((m) => ({ Component: m.GameScreen })) },
];
