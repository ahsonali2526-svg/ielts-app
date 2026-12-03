import type { RouteObject } from 'react-router';

/** Routes of the tools feature. Every screen is lazy, so a problem in one tool never breaks the others. */
export const routes: RouteObject[] = [
  { path: '/tools', lazy: () => import('./screens/ToolsHub').then((m) => ({ Component: m.ToolsHub })) },
  { path: '/tools/band-calculator', lazy: () => import('./screens/BandCalculator').then((m) => ({ Component: m.BandCalculator })) },
  { path: '/tools/study-plan', lazy: () => import('./screens/StudyPlan').then((m) => ({ Component: m.StudyPlanScreen })) },
  { path: '/tools/requirements', lazy: () => import('./screens/Requirements').then((m) => ({ Component: m.Requirements })) },
  { path: '/tools/test-day', lazy: () => import('./screens/TestDay').then((m) => ({ Component: m.TestDay })) },
  { path: '/tools/typing-check', lazy: () => import('./screens/TypingCheck').then((m) => ({ Component: m.TypingCheck })) },
];
