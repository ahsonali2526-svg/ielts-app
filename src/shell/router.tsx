import { createHashRouter, type RouteObject } from 'react-router';
import { routes as onboarding } from '@/features/onboarding/routes';
import { routes as home } from '@/features/home/routes';
import { routes as path } from '@/features/path/routes';
import { routes as learn } from '@/features/learn/routes';
import { routes as listening } from '@/features/listening/routes';
import { routes as reading } from '@/features/reading/routes';
import { routes as writing } from '@/features/writing/routes';
import { routes as speaking } from '@/features/speaking/routes';
import { routes as vocabulary } from '@/features/vocabulary/routes';
import { routes as grammar } from '@/features/grammar/routes';
import { routes as mock } from '@/features/mock/routes';
import { routes as games } from '@/features/games/routes';
import { routes as guide } from '@/features/guide/routes';
import { routes as tools } from '@/features/tools/routes';
import { routes as progress } from '@/features/progress/routes';
import { routes as settings } from '@/features/settings/routes';
import { AppShell } from './AppShell';
import { NotFound, PageSkeleton, RouteError, ShellError } from './RouteStates';

/** Dev galleries: one per shared module, lazy so a broken gallery never breaks the app. */
const dev: RouteObject[] = [
  { path: '/kit', lazy: () => import('@/ui/demo/KitGallery').then((m) => ({ Component: m.KitGallery })) },
  { path: '/dev/charts', lazy: () => import('@/graphics/charts/demo/ChartsGallery').then((m) => ({ Component: m.ChartsGallery })) },
  { path: '/dev/art', lazy: () => import('@/graphics/art/demo/ArtGallery').then((m) => ({ Component: m.ArtGallery })) },
  { path: '/dev/questions', lazy: () => import('@/engine/questions/demo/QuestionsDemo').then((m) => ({ Component: m.QuestionsDemo })) },
  { path: '/dev/exercises', lazy: () => import('@/engine/exercises/demo/ExercisesDemo').then((m) => ({ Component: m.ExercisesDemo })) },
  { path: '/dev/audio', lazy: () => import('@/engine/audio/demo/AudioDemo').then((m) => ({ Component: m.AudioDemo })) },
  { path: '/dev/writing', lazy: () => import('@/engine/writing/demo/WritingDemo').then((m) => ({ Component: m.WritingDemo })) },
];

/*
 * AppShell draws the navigation chrome once. Every screen sits in one pathless boundary route inside it, so a
 * crashing screen shows the error card (with Nimbus) inside the chrome, and the first load of a lazy screen shows a
 * skeleton inside the chrome instead of a blank page.
 */
export const router = createHashRouter([
  {
    element: <AppShell />,
    errorElement: <ShellError />,
    children: [
      {
        errorElement: <RouteError />,
        hydrateFallbackElement: <PageSkeleton />,
        children: [...home, ...path, ...learn, ...listening, ...reading, ...writing, ...speaking, ...vocabulary, ...grammar, ...mock, ...games, ...guide, ...tools, ...progress, ...settings, ...dev, ...onboarding, { path: '*', element: <NotFound /> }],
      },
    ],
  },
]);
