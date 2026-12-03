/** Each game is its own lazy chunk, so the hub stays light and one broken game never breaks the others. */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameId } from './meta';
import type { GameProps } from './types';

type Player = LazyExoticComponent<ComponentType<GameProps>>;

export const PLAYERS: Record<GameId, Player> = {
  'word-match': lazy(() => import('./games/WordMatch').then((m) => ({ default: m.WordMatch }))),
  'synonym-sprint': lazy(() => import('./games/SynonymSprint').then((m) => ({ default: m.SynonymSprint }))),
  'spelling-bee': lazy(() => import('./games/SpellingBee').then((m) => ({ default: m.SpellingBee }))),
  'sentence-builder': lazy(() => import('./games/SentenceBuilder').then((m) => ({ default: m.SentenceBuilder }))),
  'cloud-catcher': lazy(() => import('./games/CloudCatcher').then((m) => ({ default: m.CloudCatcher }))),
  'word-scramble': lazy(() => import('./games/WordScramble').then((m) => ({ default: m.WordScramble }))),
  'collocation-connect': lazy(() => import('./games/CollocationConnect').then((m) => ({ default: m.CollocationConnect }))),
  'error-hunt': lazy(() => import('./games/ErrorHunt').then((m) => ({ default: m.ErrorHunt }))),
  'daily-challenge': lazy(() => import('./games/DailyChallenge').then((m) => ({ default: m.DailyChallenge }))),
};
