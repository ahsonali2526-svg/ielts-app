# Handoff: home (dashboard at `/`)

Owner paths: `src/features/home/**`. Route `/` (lazy, see `routes.tsx`).

## What it does

In three seconds the learner sees what to do next (one primary button) and how they are doing.

| Block | Component | Data |
|---|---|---|
| Hero: SkyScene (day/dawn by local hour, night in dark theme), greeting by time of day + name, Nimbus, test countdown, next step with the only primary button, BandGauge vs target with per-skill mini bands | `components/Hero.tsx` | `computeNextStep`, `heroBand`, `useBands`, profile |
| Today strip: daily goal ProgressRing (min done / goal), StreakFlame + Mon-Sun week dots, LevelEmblem + XP to next level | `components/TodayStrip.tsx` | `useGoal`, `useStreak`, `useWeek`, `useLevel`, `useGame` |
| First steps (new learners only): read "The test format at a glance", first reading passage, learn 10 words; ticks as they get done | `components/FirstSteps.tsx` | `firstSteps`, `showFirstSteps` |
| Daily quests (3) with progress bars, XP, spring tick when done, "all done" celebration | `components/QuestsCard.tsx` | `useQuests`, `questActivity` |
| Vocabulary due reminder (only when cards are due) | `components/VocabDue.tsx` | `useSrsSummary().due` |
| Skills grid (6 cards: SkillArt, status line, thin bar, band badge) + "More to explore" (Mock tests, Games, Guide, Tools) | `components/SkillsGrid.tsx` | `skillCards`, `exploreLines` |
| Word of the day (deterministic by day across every deck; SpeakButton for term and example; "Add to my review" grades it `hard` into SRS; link to deck) | `components/WordOfDay.tsx` | `wordOfDayRef`, `loadDeck` |
| Tip of the day (from tips packs, by day; "Another tip") | `components/TipOfDay.tsx` | `tipOfDay`, `loadTips` |
| Recent activity (last 3 with scores and XP) | `components/RecentActivity.tsx` | `recentAttempts` |
| "What's inside" band of big numbers from `manifest.counts` | `components/InsideBand.tsx` | `insideNumbers` |

Layout: one column on phones; on `lg` a main column (first steps, quests, due, skills, explore) beside a 21rem side column (word, tip, recent). Every block handles an empty bank (hubs as fallbacks, cards hidden when there is nothing to show). Word and tip have their own skeletons and `ErrorState` with retry.

## The "Continue" rule (`logic/nextStep.ts` `computeNextStep`)

1. unfinished set (`useProgress.inProgress`) or non-empty draft: "Pick up where you left off" / "Finish your draft";
2. brand-new learner (no attempts): first undone starter step, button "Start here";
3. today's unfinished quest closest to done;
4. next undone step of the learning path (`pathSteps`);
5. next set in the focus skill (`focusSkill`: untried first, else biggest gap to target).

## Public API (all pure; no store access)

```ts
// routes.tsx
export const routes: RouteObject[];                       // [{ path: '/', lazy → HomeScreen }]

// logic/types.ts
type Bank = Pick<Manifest, 'counts'|'reading'|'listening'|'vocabDecks'|'grammar'|'task1'|'letters'|'task2'|'part1'|'cueCards'|'articles'|'mockTests'>;
interface HomeCtx { bank; module; attempts; best; done; drafts; inProgress; srs: SrsInfo; quests; bands; targetBand }
interface Activity { kind: ActivityKind; id: string; title: string; route: string; meta: string }

// logic/activities.ts
nextActivity(ctx, kind: ActivityKind): Activity           // next concrete item of a kind, hub fallback
nextReading / nextListening / nextWriting / nextSpeaking / nextVocabulary / nextGrammar / nextArticle / nextMock(ctx): Activity
nextDeck(ctx): VocabDeckEntry | undefined
hub(kind): Activity; touched(ctx, kind, id): boolean; countDone(ctx, kind, ids): number
readingFor(bank, module); task1For(bank, module)

// logic/nextStep.ts
computeNextStep(ctx: HomeCtx): NextStep                   // Activity + { reason, lead, cta }
pathSteps(ctx): PathStep[]; firstSteps(ctx): PathStep[]; showFirstSteps(ctx): boolean
questActivity(ctx, q: QuestToday): Activity; focusActivity(ctx): Activity; questToChase(quests)

// logic/dashboard.ts
skillCards(ctx): SkillCard[]; exploreLines(ctx); insideNumbers(counts): InsideNumber[]
wordOfDayRef(decks, day): { deckId, index } | null; tipOfDay(items, day, offset?)
greetingFor(hour); heroMessage(m); skyVariantFor(hour, dark); testCountdown(days)
heroBand(bands): HeroBand; attemptScore(a): AttemptScore; KIND_LABEL; skillOf(kind)
wordAt(items, index): T | undefined                       // safe pick with wrap-round; undefined for an empty deck

// useHome.ts
useHomeCtx(): HomeCtx                                     // gathers stores + manifest, memoised
useIsDark(): boolean                                      // follows <html data-theme>
```

Example (e.g. a "What next?" button elsewhere, such as the path screen):

```tsx
import { useHomeCtx } from '@/features/home/useHome';
import { computeNextStep } from '@/features/home/logic/nextStep';
const step = computeNextStep(useHomeCtx());
<Button to={step.route}>{step.cta}</Button>
```

## Tests

`npx vitest run src/features/home`: 36 tests over activities, dashboard helpers and the next-step rule (fixtures in `__tests__/fixtures.ts`).

## Screenshots

`/tmp/c9-shots/home/`: `new-*` (fresh learner with profile) and `seeded-*` (via `/tmp/c9-work/home/seed.cjs`, which records attempts, marks an article done, saves an unfinished set, grades 8 cards and sets a test date through the real stores), at desktop/mobile, light/dark, taken with `node tests/e2e/shot.cjs --route / ... --script /tmp/c9-work/home/seed.cjs` on the shared server (5188). Review crops are in `/tmp/c9-shots/home/r/`.

## Review pass (staff review)

- First-steps detail lines now wrap instead of truncating on phones ("The Story of the Barcode · 1...").
- Hero: a soft token-based wash (`var(--bg)`) behind the greeting so SkyScene stars, the shooting star and clouds never cut across the heading; the band gauge is a little smaller on phones so the hero fits better above the fold.
- Word of the day: a deck that loads with zero items shows the friendly empty state instead of "did not load" (it used to index with `NaN`); picking goes through the tested `wordAt`.

## Notes for other modules

- Word of the day adds to SRS with `grade(key, 'hard')` (new card on the 10-minute step); keys are `${deckId}/${itemId}`.
- The dashboard links to `/vocabulary/learn/:id`, `/vocabulary/review`, `/vocabulary/deck/:id`, `/guide/article/:id`, `/writing/{task1,letter,task2}/:id`, `/speaking/{part1,cue}/:id`, `/mock/result/:attemptId`, `/path`, `/progress`, `/tools`.
- No new dependencies requested.
