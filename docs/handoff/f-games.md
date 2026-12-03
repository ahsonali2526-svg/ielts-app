# Games handoff (`src/features/games/**`)

Routes `/games` (hub) and `/games/:gameId` (intro, 3-2-1, play, end card). Nine self-contained games, each its own
lazy chunk, all sharing one frame for scoring, combo, sounds, stars, XP and "Play again".

## What is built

| Game (id) | Content (derived from the manifest) | Mechanic |
|---|---|---|
| Word Match (`word-match`) | a chosen vocabulary deck, or "Mixed words" (the default: a seeded mix of decks). Select on the intro, remembered per browser in `c9.games.deck` | memory grid, 6 pairs on phones, 8 from 640px (fixed when the round starts, so rotating a phone never re-deals), stopwatch, flip count, time bonus |
| Synonym Sprint (`synonym-sprint`) | 5 seeded topic/academic decks, `synonyms` | 60 s, word + 4 options, speed bonus, number keys 1-4 |
| Spelling Bee (`spelling-bee`) | spelling packs | hear the word (`useSpeak`, slower button; clue-only fallback without TTS), type it, 3 lives, letter-by-letter feedback |
| Sentence Builder (`sentence-builder`) | `order` exercises of 10 seeded grammar lessons + corrected sentences of the mistakes bank (chunked to at most 9 tiles) | the exercise engine's `ExerciseView` (tap/drag tiles) + `markExercise`, 8 sentences |
| Cloud Catcher (`cloud-catcher`) | single 4-10 letter words from 3 seeded decks | hangman-style: definition clue, Nimbus holds 6 raindrops, on-screen QWERTY + physical keys, 5 words |
| Word Scramble (`word-scramble`) | single 5-10 letter words | tap or type letters, Backspace/Undo, hint places the next letter for 30 points, Skip |
| Collocation Connect (`collocation-connect`) | collocation decks (falls back to multi-word items of other decks) | boards of 4 halves with exactly one solution, 90 s, board bonus |
| Error Hunt (`error-hunt`) | mistakes bank | two sentences, tap the correct one, 60 s, "Why" on a miss |
| Daily Challenge (`daily-challenge`) | the day's deck and grammar lesson (picked by `dailySeed`), mistakes, confused words, paraphrase | 10 mixed questions via `fromVocab` / `fromMistakes` / `fromConfused` / `fromParaphrase` + `ExerciseView`; first round of the day is scored, replays are practice (not recorded); share card with copy (Clipboard API, `execCommand` fallback, toast) and native share when available |

Every game: 3-2-1 countdown (tap or Enter skips), HUD with quit, score and "+120" pop, combo chip (x2 at 3 in a row,
x3 at 6, x4 at 10), `play()`/`haptic()` sounds, end card (Nimbus mood by stars, animated stars, points, XP, accuracy,
best combo, time, "Worth another look" list), focus moves to "Play again". Chrome is hidden during the countdown and
play (`useChrome`). Missing content shows an `EmptyState` on the intro (from the manifest) and inside the game (when
the loaded pool is too thin); load failures show `ErrorState` with a way back.

Hub: header with `SkillArt`, daily challenge banner (date, streak chip, 7-day ticks, Nimbus, StreakFlame once a
streak exists, one button), three stats, and a card per game with custom `GameArt`, length, "New", best stars and
best points. Phones get compact horizontal cards.

## Recording (ARCHITECTURE section 8)

One `recordAttempt({ kind: 'game', refId: gameId, title, seconds, correct, total, mode?, detail })` per finished
round, from `GameScreen`. `detail` always has `score`, `stars`, `bestCombo` (plus per-game extras: `moves`, `hints`,
`boards`, `livesLeft`, `day`, `areas`). The daily challenge passes `mode: 'daily'`. Wrong answers go to
`addMistakes` with key `game/<id>#<itemId>`, `kind: 'game'`, tag = area ("spelling", "synonym", grammar category ...).
Quitting mid-round records nothing: `quit()` closes the round, so a game timer or a pending "next" step that fires
after quitting cannot call `finish` and record it. A round with nothing answered (`total` 0) is not recorded either;
the end card says so. `detail.accuracy` holds the accuracy used for stars (Word Match rates flips, so its card shows
that rating rather than pairs found / pairs).

## Public API (inside the feature; other features link by URL)

```ts
// routes.tsx
export const routes: RouteObject[]   // '/games', '/games/:gameId' (lazy)

// meta.ts
GAME_IDS, type GameId, type GameMeta, GAMES: readonly GameMeta[], gameById(id), isGameId(id)

// logic (pure, unit-tested)
score.ts    comboMultiplier(combo), scoreHit(s, base?, bonus?), scoreMiss(s), scorePenalty(s, pts), speedBonus(ms, opts?),
            starsFor(accuracy), accuracy(correct, total), verdict(stars), EMPTY_SCORE, type ScoreState
memory.ts   buildBoard(source, pairs, seed), startMemory(cards), flip(state, i), settle(state), isSolved(state), memoryAccuracy(pairs, moves)
rounds.ts   synonymRounds, spellingRounds, checkSpelling, letterMarks, guessWords, startGuess, guessLetter, maskWord,
            scramble, scrambleRounds, errorRounds
builders.ts chunkSentence(text, max=9), sentenceRounds(orders, mistakes, count, seed), splitCollocation(term), toHalves(items),
            collocationRounds(halves, rounds, size=4, seed)
daily.ts    DAILY_ID, dailyPlan(pools, day), dailyDays(attempts, dayOf), todaysDaily(attempts, today, dayOf),
            dailyStreak(days, today), weekTicks(days, today, n=7), shareText({ day, correct, total, score, marks, streak })
records.ts  gameRecord(gameId, attempts, best), gamesPlayed(attempts)

// the frame <-> game contract (types.ts)
interface GameProps { api: GameApi; seed: string; active: boolean; options: { deckId?; day; practice } }
interface GameApi { score; hit(bonus?, base?): number; miss(); penalty(points); finish({ correct, total, accuracy?, review?, detail?, extra? }); quit() }
```

Adding a game: add an entry to `GAMES` (and `GAME_IDS`), a lazy entry in `players.ts`, a motif in `ui/GameArt.tsx`,
and a component that takes `GameProps`, loads its own content with `useContent`, renders `<GameHud>` and calls
`api.hit / miss / finish`. `meta.test.ts` checks every id has a player.

Usage examples:

```tsx
<Button to="/games/daily-challenge">Daily challenge</Button>         // Home/Path can deep-link any game
const r = gameRecord('error-hunt', useProgress.getState().attempts, useProgress.getState().best);
dailyPlan(await loadDailyPools(dayKey()), dayKey());                   // the same 10 questions all day
```

## Notes for other modules

- **Home / Path / Quests**: a daily-challenge attempt is `kind 'game', refId 'daily-challenge', mode 'daily'`; use
  `todaysDaily(attempts, dayKey(), dayKey)` from `logic/daily.ts` logic if you want a "done today" tick (copy the
  logic rather than importing across features, per the contract).
- **Progress**: game mistakes carry `kind: 'game'`; the prompt/expected/explanation fields are filled for all.
- **Core**: `best['game/word-match'].pct` is always 1 (pairs found / pairs); the hub shows best points from
  `detail.score` instead. Points come from attempts' `detail`, which core trims after 80 attempts, so a very old best
  score can drop off. A small `bestScore` field per key in core would fix this (request, not required).
- No npm dependencies added. No files outside `src/features/games/**` edited.

## Tests and checks

- `npx vitest run src/features/games`: 46 tests in 7 files (scoring, memory rules, every round builder against real
  content, sentence rounds all markable by the engine, collocation boards with one solution, daily plan determinism,
  top-up and streak/ticks/share text, records, catalogue integrity and empty-manifest handling).
- `npx tsc --noEmit`: clean.
- Review screenshots in `/tmp/c9-shots/f-games/` (hub desktop and phone dark, games mid-play at 390px, Collocation
  Connect desktop dark, Error Hunt phone dark, end cards desktop light/dark and daily end card phone dark).
- Build screenshots in `/tmp/c9-shots/games/`: hub (desktop/mobile, light/dark, after a daily round), every game mid-play
  at 390px and 360px, desktop dark mid-play, intro screens, end cards (spelling bee mobile dark, daily desktop with
  share card). No horizontal scroll at 360 or 390.

## Known gaps

- Word Match cards need a pointer/Enter; there is no arrow-key grid navigation (Tab order follows the grid).
- Collocation halves of long academic phrases split mid-phrase ("it remains to | be seen whether"); readable but
  less natural than verb-noun pairs.
- Daily practice replays are not recorded at all (no XP), by design.

## Review fixes (staff review)

- `quit()` now closes the round (late timers could record a quit round and jump to the end card).
- Word Match: the intro picker showed the first deck while the game played a random mix; it now offers "Mixed words"
  and plays exactly what it shows. Board size is fixed per round.
- End card: "Play again" / "All games" overflowed to the left on desktop (two `full` buttons in a reversed flex row);
  now a two-column grid with Play again first in focus order. Same fix on the share card buttons. Accuracy shows the
  rated accuracy. Review list keys are unique even when an item is missed twice.
- Collocation Connect: a selected half used the green reading hue and looked "matched"; selected is now a solid
  gradient chip and matched halves get a check icon.
- Hub: "New" chip used `text-ink` on gold (unreadable in dark); now the kit's gold `Badge`. The "trains" chip always
  sits under the title, so cards line up.
- Word Scramble: a hint pressed during the wrong-guess shake was wiped by the delayed clear.
- Sentence Builder: duplicates are skipped while filling, so a round no longer comes up short (new test).
- Spelling Bee: the letter-by-letter correction is `aria-hidden` with a screen-reader sentence instead of an
  `aria-label` on a plain span.
