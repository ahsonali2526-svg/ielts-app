import type { RouteObject } from 'react-router';

/** Routes of the speaking feature. Paths are absolute hash routes; every screen is its own lazy chunk. */
export const routes: RouteObject[] = [
  { path: '/speaking', lazy: () => import('./hub/SpeakingHub').then((m) => ({ Component: m.SpeakingHub })) },
  { path: '/speaking/part1/:id', lazy: () => import('./part1/Part1Screen').then((m) => ({ Component: m.Part1Screen })) },
  { path: '/speaking/cue/:id', lazy: () => import('./cue/CueScreen').then((m) => ({ Component: m.CueScreen })) },
  { path: '/speaking/pronunciation', lazy: () => import('./pronunciation/PronunciationScreen').then((m) => ({ Component: m.PronunciationScreen })) },
  { path: '/speaking/simulator', lazy: () => import('./simulator/SimulatorScreen').then((m) => ({ Component: m.SimulatorScreen })) },
];
