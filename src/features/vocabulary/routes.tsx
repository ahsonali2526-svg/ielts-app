import type { RouteObject } from 'react-router';

/** Routes of the vocabulary feature. Paths are absolute hash routes; every screen is its own lazy chunk. */
export const routes: RouteObject[] = [
  { path: '/vocabulary', lazy: () => import('./VocabularyHub').then((m) => ({ Component: m.VocabularyHub })) },
  { path: '/vocabulary/deck/:id', lazy: () => import('./DeckScreen').then((m) => ({ Component: m.DeckScreen })) },
  { path: '/vocabulary/learn/:id', lazy: () => import('./LearnScreen').then((m) => ({ Component: m.LearnScreen })) },
  { path: '/vocabulary/review', lazy: () => import('./ReviewScreen').then((m) => ({ Component: m.ReviewScreen })) },
  { path: '/vocabulary/quiz/:id', lazy: () => import('./QuizScreen').then((m) => ({ Component: m.QuizScreen })) },
  { path: '/vocabulary/confused', lazy: () => import('./ConfusedScreen').then((m) => ({ Component: m.ConfusedScreen })) },
  { path: '/vocabulary/spelling', lazy: () => import('./SpellingScreen').then((m) => ({ Component: m.SpellingScreen })) },
  { path: '/vocabulary/paraphrase', lazy: () => import('./ParaphraseScreen').then((m) => ({ Component: m.ParaphraseScreen })) },
];
