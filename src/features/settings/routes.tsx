import type { RouteObject } from 'react-router';

/** Routes of the settings feature. Paths are absolute hash routes; the screen is its own lazy chunk. */
export const routes: RouteObject[] = [
  { path: '/settings', lazy: () => import('./SettingsScreen').then((m) => ({ Component: m.SettingsScreen })) },
];
