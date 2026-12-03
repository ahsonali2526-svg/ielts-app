import type { RouteObject } from 'react-router';

/** Routes of the guide feature. Paths are absolute hash routes; every screen is its own lazy chunk. */
export const routes: RouteObject[] = [
  { path: '/guide', lazy: () => import('./GuideHub').then((m) => ({ Component: m.GuideHub })) },
  { path: '/guide/article/:id', lazy: () => import('./ArticleScreen').then((m) => ({ Component: m.ArticleScreen })) },
  { path: '/guide/faq', lazy: () => import('./FaqScreen').then((m) => ({ Component: m.FaqScreen })) },
  { path: '/guide/myths', lazy: () => import('./MythsScreen').then((m) => ({ Component: m.MythsScreen })) },
];
