/** The games catalogue: names, blurbs, rules and colours. Data only, shared by the hub and the game screen. */
import type { SkillScopeKey } from '@/ui';
import { DAILY_ID } from './logic/daily';

export const GAME_IDS = [
  'word-match',
  'synonym-sprint',
  'spelling-bee',
  'sentence-builder',
  'cloud-catcher',
  'word-scramble',
  'collocation-connect',
  'error-hunt',
  DAILY_ID,
] as const;

export type GameId = (typeof GAME_IDS)[number];

/** Which content a game needs; the hub greys a game out when its content is missing. */
export type GameNeed = 'vocab' | 'synonyms' | 'spelling' | 'sentences' | 'collocations' | 'mistakes' | 'mixed';

export interface GameMeta {
  id: GameId;
  title: string;
  /** One line on the card. */
  blurb: string;
  /** Three short "How to play" steps. */
  rules: [string, string, string];
  /** Colour scope of the card and screen (gives each game its own hue). */
  scope: SkillScopeKey;
  /** Rough length shown on the card. */
  length: string;
  needs: GameNeed;
  /** What the game trains, as a small chip. */
  trains: string;
}

export const GAMES: readonly GameMeta[] = [
  {
    id: 'word-match',
    title: 'Word Match',
    blurb: 'Flip cards to pair each word with its meaning.',
    rules: ['Pick a deck, then tap two cards to turn them over.', 'Find each word and its meaning.', 'Fewer flips and a faster time score more.'],
    scope: 'vocabulary',
    length: '2 min',
    needs: 'vocab',
    trains: 'Vocabulary',
  },
  {
    id: 'synonym-sprint',
    title: 'Synonym Sprint',
    blurb: '60 seconds. Pick the word that means the same.',
    rules: ['A word appears with four options.', 'Pick the synonym as fast as you can.', 'Quick answers earn a speed bonus.'],
    scope: 'listening',
    length: '1 min',
    needs: 'synonyms',
    trains: 'Paraphrasing',
  },
  {
    id: 'spelling-bee',
    title: 'Spelling Bee',
    blurb: 'Hear a tricky word and type it. Three lives.',
    rules: ['Press play to hear the word (or read the clue).', 'Type it and press Enter.', 'A wrong spelling costs a life. You have three.'],
    scope: 'speaking',
    length: '3 min',
    needs: 'spelling',
    trains: 'Spelling',
  },
  {
    id: 'sentence-builder',
    title: 'Sentence Builder',
    blurb: 'Tap or drag the tiles into a correct sentence.',
    rules: ['Tap tiles in order, or drag them onto the line.', 'Tap a placed tile to send it back.', 'Check it. Speed adds a bonus.'],
    scope: 'grammar',
    length: '3 min',
    needs: 'sentences',
    trains: 'Grammar',
  },
  {
    id: 'cloud-catcher',
    title: 'Cloud Catcher',
    blurb: 'Guess the hidden word before Nimbus runs out of rain.',
    rules: ['Read the meaning and guess letters.', 'Every miss lets a raindrop fall. Nimbus has six.', 'Solve five words. Type on your keyboard or tap the letters.'],
    scope: 'guide',
    length: '3 min',
    needs: 'vocab',
    trains: 'Vocabulary',
  },
  {
    id: 'word-scramble',
    title: 'Word Scramble',
    blurb: 'Unscramble the letters, with the meaning as a clue.',
    rules: ['Tap the letters (or type them) to spell the word.', 'The meaning is your clue.', 'Stuck? A hint shows the next letter for 30 points.'],
    scope: 'writing',
    length: '2 min',
    needs: 'vocab',
    trains: 'Spelling',
  },
  {
    id: 'collocation-connect',
    title: 'Collocation Connect',
    blurb: 'Join the two halves of natural word partners.',
    rules: ['Tap a start on the left, then its ending on the right.', 'Clear a board to get a new one.', 'Beat the 90-second clock.'],
    scope: 'reading',
    length: '90 sec',
    needs: 'collocations',
    trains: 'Collocations',
  },
  {
    id: 'error-hunt',
    title: 'Error Hunt',
    blurb: 'Two sentences, one mistake. Tap the correct one.',
    rules: ['Two sentences appear. One has a common mistake.', 'Tap the correct sentence.', 'Answer as many as you can in 60 seconds.'],
    scope: 'mock',
    length: '1 min',
    needs: 'mistakes',
    trains: 'Accuracy',
  },
  {
    id: DAILY_ID,
    title: 'Daily Challenge',
    blurb: 'Ten mixed questions, the same for everyone today.',
    rules: ['Ten questions: words, grammar, confusing pairs and paraphrases.', 'Your first go each day counts. Replays are practice.', 'Share your result when you finish.'],
    scope: 'games',
    length: '4 min',
    needs: 'mixed',
    trains: 'Mixed skills',
  },
];

export function gameById(id: string | undefined): GameMeta | undefined {
  return GAMES.find((g) => g.id === id);
}

export function isGameId(id: string | undefined): id is GameId {
  return GAMES.some((g) => g.id === id);
}
