import type { RouteObject } from 'react-router';

/** Routes of the Learn feature: the hub at `/learn` that gathers words, grammar, strategy and word games (lazy). */
export const routes: RouteObject[] = [
  { path: '/learn', lazy: () => import('./LearnHub').then((m) => ({ Component: m.LearnHub })) },
];
