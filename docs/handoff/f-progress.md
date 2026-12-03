# Progress feature handoff (`src/features/progress/**`)

Route **`/progress`** (lazy). Five tabs kept in the query string, so any screen can deep-link:

| Link | Opens |
|---|---|
| `/progress` | Overview |
| `/progress?tab=skills` | Skills |
| `/progress?tab=history` / `?tab=history&skill=reading` | History, optionally filtered (any `ActivityKind`) |
| `/progress?tab=mistakes` / `&view=resolved\|all` / `&skill=listening` | Mistakes log |
| `/progress?tab=achievements` (alias `?tab=badges`) | Badges and level ladder |

Build links with `tabSearch(tab, extra)` from `logic/tabs.ts` if you are inside this folder; other features should
write the URL by hand (features never import each other).

## What each tab shows

- **Overview**: first goals card with Nimbus for new learners (finish one activity, hit the daily goal once, try all
  four skills, 3-day streak; one primary "Start my first activity" button; hidden once all four are done),
  BandGauge (overall estimate vs target) with per-skill BandBadges and a "Try X" nudge for missing skills,
  RadarChart (you vs target), Level (LevelEmblem, XP bar, altitude), Streak (StreakFlame, best, freezes), this week's
  minutes vs the daily goal (bar chart with a dashed goal line), headline counters (questions answered + accuracy,
  words learned, essays + words written, minutes studied), the practice Heatmap with three facts under it (active
  days in the last 30, minutes per active day, best day) and a Donut of minutes per skill. The Level card names the
  next level's title.
- **Skills**: one card per skill (Listening, Reading, Writing, Speaking, Vocabulary, Grammar, Mock tests): SkillArt,
  estimated band or best %, attempts, average, time, TrendChart (bands with the target line, or % for
  vocabulary/grammar), strongest and weakest question types from `detail.byType` (falls back to the mistakes log's
  trickiest tag), "N of M passages tried" from `manifest.counts`, History link and a Practise button.
- **History**: filter chips by skill with counts, totals (activities, time, XP), attempts grouped by day ("Today",
  "Yesterday", "Thu 26 Nov") with kind icon, title, mode, duration, time, score chip / band and XP; rows link to
  the item (`routeFor`; mock attempts open `/mock/result/:id`). 40 at a time with "Show more".
- **Mistakes**: To review / Resolved / All, skill chips, grouped by skill then tag; each card shows prompt, your
  answer, correct answer, explanation, "Practise again" (source route) and "Got it" (resolves, sound, toast with
  Undo). "Clear resolved" behind a confirm. Side panel: trickiest open tags (BarList) and resolved tally.
- **Achievements**: TrophyScene summary (earned of total, tier tallies, newest badge), All/Earned/Locked filter,
  every badge group with BadgeArt tiles (locked art + progress bar + "8 of 10" hint, or earned date), a detail Modal
  ("Go and earn it" links to where the badge is earned), and the 20-level ladder (scrolls to the learner's rung).

Every tab is code-split with a skeleton fallback and its own error boundary ("Try again" remounts the tab); every
empty list has an EmptyState with one action.

## Public API

```ts
// routes.tsx
export const routes: RouteObject[];          // [{ path: '/progress', lazy: ProgressScreen }]
// ProgressScreen.tsx
export function ProgressScreen(): JSX.Element;
```

Pure logic in `logic/` (unit tested, usable by anything inside this folder):

```ts
// tabs.ts
PROGRESS_TABS, TAB_LABEL, parseTab(value): ProgressTab, tabSearch(tab, extra?): string   // tabSearch('history', { skill: 'reading' }) -> '?tab=history&skill=reading'
// format.ts
kindSkill(kind): SkillKey; kindLabel(kind); modeLabel(mode); tagLabel(tag); attemptScore(a): ScoreView;
mockOverall(detail); pctTone(pct); reopenRoute(a); formatCount(n); clockTime(at); formatHours(seconds); prettify(text)
// history.ts
parseKind, filterAttempts, kindCounts, totals, dayLabel, groupByDay(attempts, today?)
// mistakes.ts
parseView, filterMistakes(list, view, kind), groupMistakes(list), trickiestTags(list, limit?), withoutResolved(list), reopened(list, key)
// overview.ts
weekStudy(week, dailyGoalMin), headline(counters, days), heatDays(days), heatStats(heat, today), timeBySkill(stats), firstGoals(input)
// skills.ts
CORE_SKILLS, BUILD_SKILLS, typeBreakdown(attempts, kind), strongestWeakest(stats, minTotal?), mistakeTags(mistakes, kind),
skillSummary(attempts, kind, module, bands), bankSize(kind, manifest.counts) -> { total, noun }, uniqueTried(attempts, kind)
// badges.ts
badgeProgressText(item), badgeRoute(group), TIER_ORDER, TIER_LABEL, tierCounts(shelf), filterShelf(shelf, filter),
latestBadge(shelf), levelLadder(xp)
```

Example: `skillSummary(useProgress.getState().attempts, 'reading', 'academic', estimateBands(...))` gives
`{ attempts, seconds, avgPct, bestPct, avgBand, band, trendKind: 'band', trend: [{ at, value }] }`.

## Notes for other modules

- **Practice screens**: pass `detail: { byType: markResult.byType }` (the question engine's shape,
  `{ [questionType]: { correct, total } }`) to `recordAttempt`. The Skills tab then names the strongest and weakest
  question types. Give `addMistakes` a `tag` (question type id, grammar category or exercise kind) so the log groups
  and ranks well; `tagLabel` turns ids into readable names.
- **Clearing resolved mistakes and Undo** use `useProgress.setState` with the pure helpers above, because the store
  has no `clearResolved` / `reopenMistake` action. **Core**: if you add those actions, this tab can switch to them.
- Seed script for screenshots (real stores, browser clock moved day by day across five weeks):
  `/tmp/c9-work/progress/seed.cjs` (`PROGRESS_TAB=skills node tests/e2e/shot.cjs --route /progress --script ...`).
- No new dependencies.

## Tests and screenshots

`npx vitest run src/features/progress`: 38 tests (logic.test.ts, bank.test.ts, overview.heat.test.ts). Typecheck clean
(the only project error at review time was in `src/features/settings/SettingsScreen.tsx`, not this module).
Screenshots (desktop/mobile, light/dark, new learner and seeded learner, badge modal): `/tmp/c9-shots/progress/`.

## Review notes (staff review)

- A `?skill=` link to a skill with nothing in the current view now keeps a chip (count 0) on History and Mistakes,
  so the filter is visible and can be switched off; the Mistakes empty state no longer says "All caught up!" when
  the emptiness comes from the skill filter.
- "Show more" paging resets when back/forward changes the filter or view, not only on a click.
- Calendar copy no longer claims a fixed colour for "a day at your goal" (the Heatmap shades relative to the busiest
  day). The duplicated "N active days" caption was removed (the Heatmap prints it).
- The header subtitle uses a non-breaking hyphen so "9-day streak" never splits across lines on phones.
- History rows draw their focus ring inside the card (the card clips overflow).
- Review screenshots: `/tmp/c9-shots/progress/review/`.

## Known gaps

- Full-page phone screenshots show the fixed tab bar mid-page (a capture artefact).
- On phones the five tabs scroll sideways; "Achievements" sits past the edge until scrolled (the kit's Tabs scroll).
- Vocabulary flashcard sessions have no score, so a vocabulary card with only flashcard runs shows a note instead of
  a trend line.
- The seed script reloads onto the Overview, so it ignores query strings in `--route`; use `PROGRESS_TAB` instead.
- RadarChart's inner ring labels ("6.0") can touch the top vertex when a band sits on a ring (charts module).
