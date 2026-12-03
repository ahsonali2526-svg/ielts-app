# Core handoff: state and logic (`src/lib/*.ts`, `src/store/**`)

No UI lives here. This module owns everything the app remembers and every rule the game layer follows.
All of ARCHITECTURE.md section 5 is implemented as written; the additions below are extra, never different.

## Changed in the latest review (read this if you built against an earlier version)

| Area | What changed |
|---|---|
| Badge progress | Level badges measure from level 1 and band badges from two bands below their target (`progress(ctx)` may now return `from`). **Draw bars with `item.pct` from `badgeShelf` / `closestBadges`, or `badgePct(progress)`**, not `value / target`. A brand-new learner's `closestBadges` is now empty, so hide the "Almost there" card when it is. |
| Continue rail | An item whose only attempts are self-rated flashcard runs is no longer offered as a "retry" with a made-up score. |
| Flashcards | `grade` ignores a second grade of the same card within a second (a double tap). Under an exam-date cap, a card only counts as mastered after passing a review, never on first sight. |
| Settings | `ttsRate` is clamped to the contract's 0.7 to 1.2 (`TTS_RATE_MIN`, `TTS_RATE_MAX` for the slider); `createdAt` is always a `YYYY-MM-DD` key. |
| Two tabs | A "Reset everything" in one tab now resets the other open tabs too (before, the other tab wrote the old data back on its next change). |
| Backup | `importAll` writes to disk at once, so reloading right after a restore is safe. Imported attempts are re-sorted newest first and slimmed like live ones. |
| Haptics | `haptic()` waits for the first tap or key press, like sound (browsers refuse vibration before it and log a warning). |

## The one call every practice screen makes

```ts
import { useProgress } from '@/store';

const attempt = useProgress.getState().recordAttempt({
  kind: 'reading', refId: 'ac-t01-p1', title: 'The history of tea',
  seconds: 754, correct: 11, total: 13,          // marked sets
  // band: 6.5,                                   // writing / speaking self-assessment, mock overall
  // mode: 'exam',                                // free text; see conventions below
  // detail: { words: 268 },                      // free-form extras
});
```

It computes XP (unless you pass `xp`), stores the attempt (newest first, cap 600), updates `best[kind/refId]`,
sets `done[kind/refId]`, clears `inProgress[kind/refId]`, then tells the game store, which rolls the streak, adds
today's time, XP and activity count, bumps counters, pays out daily quests, checks badges and fires celebrations.

- Safe to call from a `useEffect`: an identical second call within 2 seconds (React StrictMode) returns the first
  attempt and awards nothing more.
- `pct` values are **fractions 0..1** everywhere (`best[key].pct`, `goal.pct`, `quest.pct`, `level.progress`).
- Keys are `${kind}/${refId}` everywhere. Use the same key for `saveInProgress`, `saveDraft`, `markDone`, bookmarks.

### Conventions that unlock features (please follow them)

| You are building | Do this |
|---|---|
| Writing | pass `detail: { words: <word count> }` (feeds the "write 150 words" quest) and `band` once self-assessed. Use the content id as `refId` (`t2-education-1`, `lt-formal-1-1`, `t1-bar-1`): the store looks it up in the manifest to give Task 2 double weight in the Writing estimate. `mode: 'task1' \| 'task2' \| 'letter'` also works and wins if both are given |
| Speaking | pass `band` from `SelfAssess` |
| Flashcards | call `useSrs.getState().grade(key, rating)` per card, and at the end of the session `recordAttempt({ kind: 'vocabulary', refId: deckId, mode: 'review' \| 'learn' \| 'flashcards', total: cardsSeen, correct: cardsKnown, seconds, title })`. Those modes earn 1 XP per card (max 30) and never count as a "perfect score" |
| Vocabulary quiz | `mode: 'quiz'` (marked like any other set) |
| Mock test | one attempt with `kind: 'mock'`, and either `mode: 'listening' \| 'reading' \| 'writing' \| 'speaking'` for a single section or `detail: { bands: { listening, reading, writing, speaking } }` for a full test (no section `mode`). Both feed the band estimates. Any mock attempt earns "Dress Rehearsal"; only full tests count towards "Test Veteran" (counter `mock.full`). Mock attempts keep their `detail` for ever; other attempts lose `detail` once they are older than the 80 most recent. `/mock/result/:attemptId` reads the attempt back with `findAttempt(attempts, id)` |
| Guide, lessons, model answers | `markDone('guide/<id>')`. The first time gives 5 XP, keeps the streak and counts towards "guide articles read" / "grammar lessons" badges. Calling `recordAttempt({ kind: 'guide', ... })` instead also works |
| Games | `recordAttempt({ kind: 'game', refId: gameId, correct, total, seconds, title })` |

## `@/store`

```ts
import {
  useProfile, useProgress, useGame, useSrs,                       // persisted stores (c9.profile / .progress / .game / .srs)
  DAILY_GOAL_OPTIONS, TTS_RATE_MIN, TTS_RATE_MAX,                 // settings ranges
  celebrate, onCelebrate, useCelebration,                         // celebration bus
  exportAll, importAll, resetAll, backupFileName,                 // backup
  skillStats, estimateBands, recentAttempts, continueSuggestions, // selectors (pure)
  todaysAttempts, bandTrend, badgeBand, attemptPct, attemptKey, splitKey, routeFor, findAttempt, writingTask,
  mistakeSummary, skillGaps, focusSkill,
  catalogueItem, itemTitle,                                       // content-bank lookups (titles, routes)
  dueKeys, deckStats, srsSummary, newLeftToday, reviewForecast,
  questsToday, earnedBadges, badgeContext, badgeShelf, closestBadges, applyActivity,
  useLevel, useStreak, useGoal, useWeek, useQuests, useBands, useSrsSummary, useToday,   // derived hooks
  useNow, useHeatmap, useBadgeShelf,
} from '@/store';
```

All stores hydrate synchronously, so saved state is there on first render. Select narrowly:
`useProfile((s) => s.profile.name)`. Never return a new object from a selector (`useGame((s) => ({ ... }))`
re-renders for ever in Zustand 5): select raw fields and derive with `useMemo`, or use the hooks below.

### profile.ts

```ts
type Module = 'academic' | 'general';
interface Profile { name; module; targetBand; currentBand: number | null; testDate: string | null /* YYYY-MM-DD */;
  dailyGoalMin; onboarded; createdAt /* YYYY-MM-DD */; avatar }
interface Settings { theme: 'system'|'light'|'dark'; sound; motion: 'system'|'full'|'reduce'; fontScale: 1|1.1|1.2;
  ttsRate; ttsAccent: 'auto' | Accent; hints }
useProfile: { profile, settings, updateProfile(patch), updateSettings(patch) }
DAILY_GOAL_OPTIONS = [5, 10, 20, 30]
```

`updateProfile` / `updateSettings` clamp and validate (bands to half steps, `fontScale` to the nearest allowed value,
`ttsRate` to `TTS_RATE_MIN`..`TTS_RATE_MAX` (0.7 to 1.2), unknown enum values fall back). Defaults: academic,
target 7, goal 10 min, theme system, sound on.
A name field can be bound straight to the store (`onChange={(e) => updateProfile({ name: e.target.value })}`): live
updates keep one trailing space so "Sam Lee" can be typed; saved and imported names are trimmed. Show `name.trim()`.

```ts
useProfile.getState().updateProfile({ name: 'Sam', module: 'general', testDate: '2027-01-15', onboarded: true });
const theme = useProfile((s) => s.settings.theme);
```

### progress.ts

```ts
useProgress: { attempts, best, done, bookmarks, mistakes, drafts, inProgress,
  recordAttempt(a): Attempt, markDone(key), toggleBookmark(key), addMistakes(list), resolveMistake(key),
  saveDraft(key, text), saveInProgress(key, { answers, elapsed }), clearInProgress(key) }

skillStats(attempts): Record<ActivityKind, { attempts, minutes, avgPct: number | null, lastAt: number | null }>
estimateBands(attempts, module): { listening, reading, writing, speaking, overall }   // each number | null
recentAttempts(attempts, limit = 5, kind?): Attempt[]
todaysAttempts(attempts, day?): Attempt[]
bandTrend(attempts, skill, module): { at, band, title }[]        // oldest first, for TrendChart
continueSuggestions({ attempts, best, drafts, inProgress }, limit = 4):
  { key, kind, refId, title, route, reason: 'resume' | 'draft' | 'retry', note, at }[]
routeFor(kind, refId): string                                    // route-table route; plain content ids looked up in the manifest
findAttempt(attempts, id): Attempt | undefined
writingTask({ refId, mode? }): 1 | 2 | null                      // which Writing task an attempt was
mistakeSummary(mistakes): { total, open, resolved, byKind: { kind, open, total }[], byTag: { tag, open, total }[] }
skillGaps(bands, targetBand): { skill, band, gap }[]             // furthest below target first, unknown last
focusSkill(bands, targetBand): 'listening' | 'reading' | 'writing' | 'speaking'   // the one skill to suggest next

// catalogue.ts: what the content bank (generated manifest) knows about an item
catalogueItem(kind, refId): { section, id, title, route } | undefined
itemTitle(kind, refId): string                                   // '' when the bank does not list it
```

- `recordAttempt` fills an empty `title` from the content bank, and `continueSuggestions` names half-finished items
  the learner never completed the same way, so the dashboard rail always has a title for bank items.
- `routeFor('writing', 't2-education-1')` is `/writing/task2/t2-education-1`, `routeFor('speaking', 'cc-person-1-1')`
  is `/speaking/cue/...`, a vocabulary deck id goes to `/vocabulary/deck/<id>`, and screen names work too
  (`routeFor('speaking', 'simulator')`, `routeFor('vocabulary', 'review')`, `routeFor('guide', 'faq')`).
- `focusSkill` first suggests a skill with no estimate yet, so a new learner is nudged to try all four.
- `continueSuggestions` retries only real scores: a deck practised with self-rated flashcards alone is not offered
  as "Best 30%"; a weak marked quiz on the same deck still is.
- Saved and imported attempts are always newest first; anything past the newest 80 loses `detail` (mock tests keep it).

- `best[key]`: `pct` is the best score, `at` the last attempt time, `count` the number of attempts. Band-only
  attempts store `band / 9`; unscored attempts store `1`.
- `addMistakes` replaces an existing entry with the same `key` and re-opens it; the log is capped at 400.
- `saveDraft(key, '')` deletes the draft. Drafts are capped at 40, in-progress sets at 20 (oldest dropped).
- `estimateBands`: Listening / Reading pool the last 5 marked sets and convert with `rawToBand` (General Training
  uses its own Reading table); Writing / Speaking average the last 3 `band` values; overall needs all four.
  **Always label these as estimates.**

```ts
const stats = skillStats(useProgress.getState().attempts);     // stats.reading.avgPct
const cards = continueSuggestions(useProgress.getState());     // dashboard "Continue" rail
useProgress.getState().addMistakes([{ key: 'reading/ac-t01-p1#7', kind: 'reading', refId: 'ac-t01-p1',
  title: 'The history of tea', tag: 'true-false-not-given', prompt, given: 'TRUE', expected: 'NOT GIVEN', explanation }]);
```

### game.ts

```ts
useGame: { xp, days, streak, badges, counters, today,
  addXp(amount, { seconds?, kind?, attempt?, band?, at? }?), bump(counter, by = 1),
  track(counters, { practice?, xp?, kind?, at? }?) }
```

Extra to the contract: `today: { day, counters, quests }` (today's own counters and the quests already paid) and
`track` (several counters in one write).

- `days[dayKey]` exists for every day with practice: use that for heatmaps (`{ xp, seconds, activities }`).
- `streak.current` is the stored value. **Display `useStreak().count`** (or `streakStatus(streak, today)`), which
  reads 0 once the streak is lost. Learners start with 1 freeze, earn one per 7-day run, hold at most 2; each
  missed day uses one.
- `counters` (all time) and `today.counters` use the same keys: `activities`, `seconds`, `correct`, `answers`,
  `perfect`, `<kind>.sets`, `<kind>.pass80`, `<kind>.unique`, `<kind>.read`, `writing.words`, `mock.full`, `vocab.reviews`,
  `vocab.new`, `vocab.learned`, `goal.days`, `comeback`, `quests.done`. Add your own with `bump('my.counter')`.
- Quests pay out automatically when complete (bonus XP, an `xp` celebration with `source: 'quest'`).

```ts
const quests = useQuests();          // [{ quest: { id, title, kind, target, xp, to }, value, target, pct, done, claimed }]
const level = useLevel();            // { level, title, floor, next, progress, altitude }
const goal = useGoal();              // { seconds, target, pct, done }
const week = useWeek();              // 7 x { day, label, xp, seconds, activities, active, isToday, isFuture }
const mine = earnedBadges(useGame((s) => s.badges));      // [{ badge, at }] newest first
const ctx = badgeContext(useGame.getState(), { band });   // for BADGES[i].progress(ctx) on locked badges
const shelf = useBadgeShelf();       // achievements screen: [{ group, title, earned, items: [{ badge, earnedAt, value, target, pct }] }]
const near = closestBadges(useGame.getState().badges, ctx, 3);   // "Almost there": locked badges with the most progress ([] for a new learner)
const heat = useHeatmap(12);         // 12 weeks x 7 days (Mon-Sun) of { day, xp, seconds, activities, level: 0-4, isToday, isFuture }
```

Badge progress bars: show `value / target` as text ("8 / 10 sets", "6.5 / 7") but size the bar with `pct`. Level
badges start their scale at level 1 and band badges two bands below the target (Band 7 Club runs from 5 to 7), so a
band-5 learner is not told they are 71% of the way there. `badgePct(badge.progress(ctx))` gives the same number for
a single badge.

`activityHeatmap(days, weeks, today, dailyGoalMin)` (in `@/lib/gamification`) is the pure version of `useHeatmap`.
`level` compares the day's minutes with the daily goal: 0 none, 1 some practice (flashcards only counts), 2 half
the goal, 3 goal met, 4 twice the goal.

### srs.ts

```ts
useSrs: { cards, log, newPerDay, grade(key, rating): CardState, forget(key), setNewPerDay(n) }
dueKeys(cards, now?, deckId?): string[]                      // most overdue first
deckStats(cards, deckId, itemIds, now?): { fresh, learning, review, mastered, due }
srsSummary(cards, now?): { total, learning, review, mastered, due }
newLeftToday(log, newPerDay, today?): number
reviewForecast(cards, days = 7, now?): { day, count }[]
```

Card key is `${deckId}/${itemId}`. Cards on day-long intervals are due at any time on their due day; cards in the
1 and 10 minute learning steps wait for their exact time (`useSrsSummary()` re-checks every minute via `useNow()`).
With `profile.testDate` set, intervals are capped at a quarter of the days left (2 to 60) so every word returns
before the exam; a card that passes a review at that cap counts as mastered, but never on its first look.
A second `grade` of the same card within a second is ignored and returns the card unchanged, so a double tap on a
rating button cannot schedule a word twice. Still move the UI on to the next card straight away.

```ts
import { previewIntervals } from '@/lib/srs';
const labels = previewIntervals(cards[key], Date.now());     // { again: '1 min', hard: '10 min', good: '1 d', easy: '4 d' }
const next = useSrs.getState().grade(key, 'good');
```

### celebrate.ts (for the shell overlay)

```ts
celebrate(input): CelebrationEvent;  onCelebrate(listener): () => void;  useCelebration(listener): void
type CelebrationType = 'xp' | 'level' | 'badge' | 'streak' | 'goal' | 'perfect';
```

Every event has `id`, `at`, `type` and a display-ready `title` (most also have `message`), so a generic toast can
render anything. Typed extras: `xp` -> `amount`, `source: 'activity' | 'quest'`, `kind?`, `questId?`; `level` ->
`level`, `levelTitle`; `badge` -> `badgeId`, `tier`, `glyph`; `streak` -> `days`, `milestone`, `frozen`,
`freezes`; `goal` -> `minutes`; `perfect` -> nothing extra. One `recordAttempt` can fire several events in a row
(xp, perfect, goal, quest xp, streak, level, badges): queue them. Streak events fire on milestones
(3, 7, 14, 21, 30, 50, 60, 100, 150, 200, 365) and when a freeze saves the streak.

```ts
useCelebration((e) => { if (e.type === 'level') showLevelUp(e.level, e.levelTitle); else toast(e.title, e.message); });
```

### backup.ts

```ts
exportAll(): string                                   // JSON: { app: 'cloud-nine-ielts', version, exportedAt, stores }
importAll(json): { ok: boolean; error?: string }      // error is friendly UI copy; nothing changes on failure; saved at once
resetAll(): void                                      // everything back to a new learner (onboarded: false)
backupFileName(date?): string                         // "cloud-nine-backup-2026-11-27.json"
```

## `@/lib`

| File | Main exports |
|---|---|
| `dates.ts` | `dayKey(date?)`, `addDays(day, n)` (day key -> day key, Date -> Date), `daysBetween(a, b)`, `startOfWeek(day?)`, `lastNDays(n, today?)`, `formatDuration(seconds)`, `formatRelative(ts, now?)`, `daysUntil(isoDate, today?)`, `formatDate(day, 'short' \| 'long')`, `weekdayLabel(day)`, `parseDay`, `isDayKey` |
| `random.ts` | `mulberry32(seed)`, `hashString(text)`, `rngFrom(seed?)`, `shuffle(list, seed?)`, `sample(list, n, seed?)`, `pick(list, seed?)`, `dailySeed(dayKey, salt?)`, `randomInt(rng, min, max)`, `uid(prefix?)` |
| `scoring.ts` | `rawToBand(kind, correct, total = 40)`, `overallBand(l, r, w, s)`, `writingBand(task1, task2, mode = 'nearest')`, `roundHalf(x)`, `bandLabel(band)`, `bandTone(band)`, `bandColor(band)`, `formatBand(band)`, `pctToBandEstimate(pct, kind?)`, `marksToNextBand(kind, correct, total?)`, `bandTable(kind)`, `sumNeededForOverall(target)` |
| `srs.ts` | `schedule(card, rating, now, opts?)`, `previewIntervals(card, now, opts?)`, `isDue(card, now)`, `isLeech(card)`, `cardStrength(card)` (0-4) + `STRENGTH_LABELS`, `maxIntervalFor(daysToExam)`, `formatInterval(ms)`, `SRS` (parameters), types `CardState`, `Rating`, `Stage` |
| `gamification.ts` | `xpFor(attempt)`, `XP_RULES`, `LEVELS`, `levelFor(xp)`, `nextStreak` / `rollStreak` / `streakStatus`, `goalToday`, `weekActivity`, `activityHeatmap`, `lifetimeTotals`, `dailyQuests(dayKey, module)`, `questProgress(quest, todaysAttempts?, counters?)`, `BADGES`, `BADGE_GROUPS`, `badgeById`, `badgePct(progress)`, `newBadges`, `countersFor`, `tallyAttempts`, `MOCK_SECTIONS`, types `ActivityKind`, `BadgeDef`, `BadgeProgress`, `BadgeGlyph`, `BadgeTier`, `Quest`, `HeatCell` |
| `sound.ts` | `play('correct' \| 'wrong' \| 'tap' \| 'complete' \| 'levelup' \| 'flip' \| 'tick')`, `haptic('tap' \| 'success' \| 'error' \| 'heavy' \| number \| number[])`, `soundReady()`, `unlockAudio()`. Both stay silent until the first tap or key press; a context the browser closes is rebuilt and an iOS "interrupted" one resumed |
| `storage.ts` | `safeStorage`, `storageStatus()` ('persistent' \| 'memory'), `storageUsage()` -> `{ bytes, keys, mode }`, `formatBytes(bytes)`, `createPersisted`, `persistOptions`, `deepMerge`, `dataOf`, `flushStorage` |

```ts
import { rawToBand, overallBand, bandLabel, bandTone, marksToNextBand } from '@/lib/scoring';
rawToBand('readingAcademic', 30);            // 7      (approximate: say so in the UI)
rawToBand('listening', 10, 13);              // 7      (10 of 13 scales to 31 of 40)
overallBand(6.5, 6.5, 5, 7);                 // 6.5    (6.25 rounds up)
bandLabel(6.5);                              // 'Competent'
`text-${bandTone(6.5)}-ink bg-${bandTone(6.5)}-soft`  // tone is 'good' | 'info' | 'warn' | 'bad' (write the classes out in full for Tailwind)
marksToNextBand('listening', 29);            // { band: 6.5, nextBand: 7, marks: 1 }

import { dayKey, formatDuration, formatRelative, daysUntil } from '@/lib/dates';
formatDuration(3900);                        // '1 h 5 min'
formatRelative(attempt.at);                  // 'yesterday'
daysUntil(profile.testDate);                 // 49, or null with no date

import { shuffle, dailySeed } from '@/lib/random';
shuffle(questions, dailySeed(dayKey(), setId));   // same order all day

import { play, haptic } from '@/lib/sound';
play('correct'); haptic('success');          // silent when settings.sound is off or audio is unavailable

import { levelFor, BADGES, dailyQuests } from '@/lib/gamification';
levelFor(1234);                              // { level: 6, title: 'Hilltop', floor: 1000, next: 1350, progress: 0.67, altitude: 800 }
```

### Rules in one place

- **XP**: 10 base per finished activity (writing 30, speaking 20, mock 40), +2 per correct answer (first 80),
  games +1 per correct (first 20), +20 for 90% or more on 5+ questions, guide article or read item 5, flashcards
  1 per card (max 30 a session), quests 10 to 30.
- **Levels**: 20, thresholds `25 * i * (i + 3)` (0, 100, 250, 450 ... 10,450). Titles climb from "Ground Crew" to
  "Cloud Nine"; each has an `altitude` in metres (0 to 9,000) for artwork.
- **Badges**: 57 `BadgeDef`s in 18 groups, each with `earned(ctx)` and `progress(ctx) -> { value, target }`.
  `glyph` uses exactly the 25 names the artwork module draws; tiers bronze / silver / gold / diamond.
- **Quests**: 3 a day (one quick, one core, one stretch) from a pool of 17, fixed for the day by `dailySeed`.
- **SRS**: SM-2 family with Anki's parameters, aligned with docs/research/vocab-grammar-learning.md: ease 2.5
  (floor 1.3), again -0.20 and a 10 minute relearning step, hard -0.15 and x1.2, good x ease, easy +0.15 and x1.3,
  new cards: again 1 min, hard 10 min, good 1 day, easy 4 days; mastered at 21 days; 5% due-date spread from 3 days.
- **Bands**: tables come from `src/data/facts.json` -> `rawToBand` (rows `{ band, min, max }`; `[min, band]` pairs
  also accepted). If the file is ever unusable the research table built into `scoring.ts` is used instead.
  Writing rounding is not published: `writingBand(t1, t2)` rounds to the nearest half band,
  `writingBand(t1, t2, 'down')` is the conservative figure, so a range can be shown.

## Notes for other modules

- **Shell**: apply `settings.theme`, `settings.motion` and `settings.fontScale` to `<html>`; mount one
  `useCelebration` listener; call `storageStatus()` once and warn when it returns `'memory'` (progress will not
  survive a reload in that browser mode).
- **Settings**: export with `exportAll()` + `backupFileName()`, import with `importAll(text)` and show
  `result.error` on failure; `resetAll()` behind a `ConfirmDialog`. "Your data" line:
  `const u = storageUsage(); formatBytes(u.bytes)` ("48 KB"), with a warning when `u.mode === 'memory'`.
- **Home / Path**: `continueSuggestions(useProgress.getState())` for the Continue rail, `focusSkill(useBands(),
  profile.targetBand)` for the one suggested skill, `closestBadges(...)` for an "Almost there" card.
- **Progress**: `useHeatmap(12)` for the calendar, `useBadgeShelf()` for achievements, `bandTrend` for charts,
  `mistakeSummary(mistakes)` for "your trickiest question types" (`byTag`).
- **Art**: badge glyph names are the `BadgeGlyph` union in `lib/gamification.ts`.
- **Tests**: stores are module singletons. In a test call `resetAll()` in `beforeEach`. Core itself has 272 unit
  tests (about 1,160 assertions): `npx vitest run src/lib/*.test.ts src/store`. If a test grades the same card
  twice, move the fake clock on by a second or more in between (see the double-tap rule above).
- No UI ships from this module, so there is no gallery route; the screens above are where it shows.
- Two tabs stay in step: a store rehydrates when another tab writes its key, and goes back to its starting state
  when another tab removes the key or clears storage (a reset there).
- No npm dependencies were added.
