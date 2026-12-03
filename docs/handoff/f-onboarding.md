# Onboarding handoff (`src/features/onboarding/**`)

The `/welcome` first-run flow. Eight steps, one question per screen, with Nimbus reacting to every choice over a
`SkyScene`. Nothing is written to the profile until the last button, which saves it with `onboarded: true` and goes on
to `location.state.from` (set by the shell's first-run redirect) or `/`. When the profile is already onboarded, the
same flow opens pre-filled as **"Edit your goals"** (a close button leaves without saving; dots are clickable).

| # | Step | What it does |
|---|---|---|
| 1 | Welcome | Live numbers from `manifest.counts` (words, questions, model answers, mock tests; zeros are hidden, an empty bank shows an `EmptyState`), SkillArt tiles and three promises. |
| 2 | Your name | Optional `Input` (Enter continues), "Skip" while empty. Nimbus greets by first name. |
| 3 | Which test? | `RadioCardGroup`: Academic / General Training with one-line explanations, plus a "Not sure?" helper card. Required. |
| 4 | Target band | Big animated band number, `Slider` 5.0 to 9.0 in halves, the plain-English meaning from `facts.bandScale`, and up to three real requirements from `facts.requirements` that ask for about that band, filtered by test type (one per country first, better-sourced first). Hidden when none fit. |
| 5 | Current level | A 5 x 2 grid of bands 4.0 to 8.5, or "I don't know yet", which offers the optional **3-minute level check**. Required (either a band or "don't know"). One tab stop; arrows (left/right, up/down by a row), Home and End move and choose. Back from the check, the result card is scrolled into view. |
| 6 | Test date | `Input type="date"` (min today, past dates refused with an error) and an "I haven't booked yet" card. Shows "in 107 days, about 15 weeks". |
| 7 | Daily goal | 10 / 20 / 30 / 45 / 60 minutes as RadioCards (Casual, Regular, Serious, Intense, Exam sprint), with a gold "Suggested" badge on the plan's suggestion. Required. |
| 8 | Your plan is ready | Stats (gap to climb, days left, minutes a day), a tip with "Use 45 min a day" when the goal is below the suggestion, a `ClimbScene` with Nimbus on the current band, confetti, and "Start learning" (or "Save my goals"). |

**Level check:** one grammar lesson per level (foundation, intermediate, advanced; picked from the manifest at random)
gives 6 quick questions (mcq, gap, spot only), and the vocabulary deck with the widest band spread gives 4
(`fromVocab`, one word each at bands 5, 6, 7, 8 where present). Run in the shared `ExerciseRunner` (no review round).
A lesson that fails to load is left out (the others still make the check); only when nothing loads does it show the
`ErrorState`. Score is weighted by level (weight = band - 4) and mapped to 4.0 to 8.5, shown as "about 6.0 (5.5 to 6.5)" and set as
the current band. It is recorded once as `recordAttempt({ kind: 'grammar', refId: 'level-check', title: 'Level check',
mode: 'placement', band, ... })` (no mistakes are logged: a placement is not practice). Loading shows skeletons, a
load failure an `ErrorState`, and fewer than 4 usable questions an `EmptyState`, each with "Pick my level".

Other touches: progress `Dots`, back button, each step slides in its direction (fades only under reduced motion),
Nimbus hops and his bubble is an `aria-live` region, `tap` / `tick` / `complete` sounds (guarded), the primary
button sits in a sticky bottom bar on phones, the page scrolls to the top on each step, and an unfinished first run
survives a reload (sessionStorage `c9.onboarding.draft`, guarded; cleared when saved).

## Public API

Only `routes` is consumed by the app; the rest is exported for tests and for anyone who wants the same rules.

```ts
// routes.tsx
export const routes: RouteObject[];   // [{ path: '/welcome', lazy: WelcomeScreen }]

// logic.ts (pure)
type StepId = 'welcome' | 'name' | 'module' | 'target' | 'level' | 'date' | 'goal' | 'plan';
STEP_IDS, STEP_COUNT, clampStep(i)
interface Draft { name; module: Module | null; targetBand; currentBand: number | 'unknown' | null; testDate: string | null; notBooked; dailyGoalMin: number | null }
emptyDraft(): Draft;  draftFromProfile(profile): Draft;  canContinue(step, draft, today?): boolean
profilePatch(draft, { onboarded, createdAt }, today?): Partial<Profile>    // onboarded: true; createdAt kept for returning learners
GOAL_OPTIONS: { minutes, label, blurb }[]  (10, 20, 30, 45, 60);  goalOption(min);  snapGoal(min)
bandMeaning(band): { title, description }          // 7 -> "Good"; 6.5 -> "Between Competent and Good"
requirementRange(typical): [lo, hi] | null         // "6.0-6.5 overall" -> [6, 6.5]
requirementExamples(band, module, limit = 3, list = facts.requirements): RequirementFact[]
planSummary(draft, today?): { gap, daysLeft, suggestedMin, goalBelowSuggestion, weeksAtGoal }
headlineNumbers(manifest.counts): { key, value, label }[];  formatCount(n)

// levelCheck.ts (pure, seeded)
pickLessons(grammarEntries, seed); pickDeck(deckEntries); buildCheck(lessons, deck | null, seed): CheckItem[]
scoreCheck(items, Map<exerciseId, boolean>): { correct, total, band, range };  resultMap(runnerResult)

// nimbus.ts:  nimbusLine(step, draft, { editing?, today? }): { mood: MascotMood; text }
// stepCopy.ts: stepCopy(step, editing?): { title, subtitle }
```

```tsx
// Features never import each other (ARCHITECTURE.md section 2), so other screens use the flow by URL:
<Button variant="outline" to="/welcome" icon={Target}>Edit your goals</Button>   // opens pre-filled for an onboarded learner
```

## Notes for other modules

- **Values from Settings:** "Edit your goals" snaps a saved `dailyGoalMin` to a goal card (5 -> 10, 15 -> 20, 90 -> 60)
  and a saved `currentBand` onto the 4.0 to 8.5 grid, so one card is always selected; saving writes the snapped values.
  A restored sessionStorage draft is validated the same way. The close button returns to `state.from` (or `/`).

- **Settings / Home:** link to `/welcome` for "Edit your goals"; it is safe for an onboarded learner (pre-filled,
  close without saving). `profile.dailyGoalMin` can now be 45 or 60 (the store allows 1 to 240); core's
  `DAILY_GOAL_OPTIONS` is still `[5, 10, 20, 30]`, so a Settings picker built from it will not show 45 or 60.
  **Core / settings:** consider widening it to `[10, 20, 30, 45, 60]` to match onboarding.
- **Progress:** the level check appears in the history as a grammar attempt titled "Level check" (`mode: 'placement'`).
- **Art:** `Mascot` (and probably other art roots) carries the `c9a-svg` class whose `display` beats Tailwind's
  `hidden` / `lg:block`; wrap art in a span to show or hide it responsively.
- Suggested minutes are a rough rule (about 100 guided hours per half band, a quarter of it in-app), shown as
  guidance only, never as a promise.

## Files

```
routes.tsx  WelcomeScreen.tsx (flow)  LevelCheck.tsx  components/Stage.tsx
steps/{IntroSteps,ChoiceSteps,BandSteps,PlanStep}.tsx  steps/types.ts
logic.ts  levelCheck.ts  nimbus.ts  stepCopy.ts  draftStore.ts  useConfettiBurst.ts
__tests__/{logic,levelCheck,nimbus}.test.ts
dev/harness.html + harness.tsx   dev-only: the flow without the shell, for screenshots while other routes are broken
                                 (open /src/features/onboarding/dev/harness.html#/welcome, add ?dark). Not a build entry.
```

## Tests and screenshots

- `npx vitest run src/features/onboarding`: 26 tests (steps and validation, profile patch, band meanings,
  requirement parsing and picking against the real facts.json, plan maths, level-check building and scoring, Nimbus
  lines and copy rules: no em dashes, "simply" or "just", saved-draft parsing).
- Typecheck: no errors in this folder.
- Every step, fresh, desktop and phone, light and dark, plus edit mode and the level check (question, summary,
  result): `/tmp/c9-shots/onboarding/app/`; review pass (phone dark level-check result, keyboard focus): `/tmp/c9-shots/onboarding/review/` (walk scripts in `/tmp/c9-work/onboarding/`).

No npm dependencies added.

## Known gaps

- The level check covers grammar and vocabulary only (no listening or reading), so it is a rough guide.
- Requirement examples come from facts.json, where many entries are `confidence: low`; the screen always says
  "Typical figures. Always check with the organisation itself."
