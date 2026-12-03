import type { RouteObject } from 'react-router';

/** Routes of the onboarding feature. `/welcome` shows no navigation chrome (the shell hides it for this path). */
export const routes: RouteObject[] = [
  { path: '/welcome', lazy: () => import('./WelcomeScreen').then((m) => ({ Component: m.WelcomeScreen })) },
];
