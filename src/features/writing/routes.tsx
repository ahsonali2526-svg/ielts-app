import type { RouteObject } from 'react-router';

/** Routes of the writing feature. Lazy, so a problem here never breaks the rest of the app. Paths are absolute hash routes. */
export const routes: RouteObject[] = [
  { path: '/writing', lazy: () => import('./WritingHub').then((m) => ({ Component: m.WritingHub })) },
  { path: '/writing/task1/:id', lazy: () => import('./TaskScreen').then((m) => ({ Component: m.Task1Screen })) },
  { path: '/writing/letter/:id', lazy: () => import('./TaskScreen').then((m) => ({ Component: m.LetterScreen })) },
  { path: '/writing/task2/:id', lazy: () => import('./TaskScreen').then((m) => ({ Component: m.Task2Screen })) },
  { path: '/writing/samples', lazy: () => import('./SamplesScreen').then((m) => ({ Component: m.SamplesScreen })) },
  { path: '/writing/samples/:id', lazy: () => import('./SampleScreen').then((m) => ({ Component: m.SampleScreen })) },
];
