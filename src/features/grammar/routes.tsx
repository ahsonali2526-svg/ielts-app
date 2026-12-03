import type { RouteObject } from 'react-router';

/** Routes of the grammar feature. Paths are absolute hash routes; every screen is its own lazy chunk. */
export const routes: RouteObject[] = [
  { path: '/grammar', lazy: () => import('./GrammarHub').then((m) => ({ Component: m.GrammarHub })) },
  { path: '/grammar/mistakes', lazy: () => import('./MistakesScreen').then((m) => ({ Component: m.MistakesScreen })) },
  { path: '/grammar/:id', lazy: () => import('./LessonScreen').then((m) => ({ Component: m.LessonScreen })) },
];
