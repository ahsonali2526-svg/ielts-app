# Tools feature handoff (`src/features/tools/**`)

Six lazy routes, exported as `routes` from `src/features/tools/routes.tsx` (absolute paths):

| Route | Screen | What it does |
|---|---|---|
| `/tools` | `ToolsHub` | Countdown card (or a date form when no date is set), then one card per tool with a live status line (active plan, checklist ticks, best typing speed). |
| `/tools/band-calculator` | `BandCalculator` | Tabs (`?tab=need`, `?tab=tables`). **Overall**: correct answers out of 40 (stepper and slider, Academic or General reading table) or bands typed directly, plus Writing and Speaking half-band steppers. Shows the overall band with the rounding as three numbered steps (add, divide by 4, round with the rule that applied), CEFR level, and how many more bands reach the next half band. **Target**: pick a target and an optional weakest skill; up to five example score mixes, each with the correct answers needed for Listening and Reading. **Tables**: the three raw-score tables, published anchor points starred, the facts.json disclaimer and sources. |
| `/tools/study-plan` | `StudyPlanScreen` | Picker: cards from `manifest.studyPlans` (days, minutes a day, total hours) with the best fit for the days left highlighted. Follow view: ring and bar over the whole plan, today's tasks as a checklist with links to their routes, a catch-up note, and the schedule by day (chips) or by week (cards). |
| `/tools/requirements` | `Requirements` | Tabs (`?tab=canada|australia|cefr`). Explorer over `facts.requirements`: search, purpose and country filters, a band headline read from the "typical" text, a confidence badge and the official link. Canada CLB table with a "Find your CLB" calculator, Australian English levels, a CEFR ladder with the UKVI cut-offs. Every tab ends with a "check the official source" note and the last-checked date. |
| `/tools/test-day` | `TestDay` | Countdown in weeks and days with advice for the phase (mascot mood changes), change or remove the date, a 17-item checklist in three groups, and a clock-time timeline of the computer test from an editable start time, with Speaking and on-screen facts. |
| `/tools/typing-check` | `TypingCheck` | A one-minute typing test on one of four original Task 2 style paragraphs (no pasting). Live wpm and accuracy, then a result card: words a minute on a coloured speed scale, accuracy, minutes needed for 250 words and advice. |

Every screen uses `<Page>`, `PageHeader` (with a back link to `/tools`), sets the title, and has empty states for a
missing data set (no study plans in the manifest, no requirement rows, no CLB / CEFR / Australia / band tables).
facts.json is read only through `logic/facts.ts`, which checks every field and never throws.

## State this feature writes (all in the progress store, so backups carry it)

| Key in `useProgress.done` | Meaning |
|---|---|
| `plan/<planId>` | When the plan was started. The latest start is the active plan. |
| `plan/<planId>/<label>/<index>` | A ticked task, e.g. `plan/plan-30-day-steady/Day 4/0`. |
| `testday/<itemId>` | A ticked test-day checklist item. |

Ticks are set with `markDone`; unticking (and "Start again" / "Reset") removes keys with `useProgress.setState`
(see `logic/done.ts`). None of these keys start with an activity kind, so ticking earns no XP: the linked activities do.

The typing check calls `recordAttempt({ kind: 'writing', refId: 'typing-check', mode: 'typing', seconds,
detail: { wpm, accuracy, textId } })` once per finished run. It has no `band`, `correct` or `total`, so it earns XP and
practice time without touching the Writing band estimate or accuracy averages. The test date is `profile.testDate`.

## Public API (for other modules: import by path; features normally link by URL instead)

```ts
// routes.tsx
export const routes: RouteObject[];

// toolList.ts: the hub's list, handy for a "Tools" strip elsewhere
type ToolId = 'band-calculator' | 'study-plan' | 'requirements' | 'test-day' | 'typing-check';
interface ToolMeta { id: ToolId; title: string; blurb: string; route: string; icon: LucideIcon; scope: SkillScopeKey }
const TOOLS: readonly ToolMeta[];  toolMeta(id: ToolId): ToolMeta;
//   TOOLS.map((t) => <Card to={t.route}><t.icon /> {t.title}</Card>)

// logic/bands.ts (pure, agrees with @/lib/scoring)
explainOverall(bands: Bands): OverallExplanation      // { sum, mean, lower, upper, kind, overall, rule }
//   explainOverall({ listening: 6.5, reading: 6.5, writing: 5, speaking: 7 }).overall === 6.5
nextOverallStep(bands): { target; more } | null;  targetCombos(target, { weakest?, minEach? }): Combo[]
minCorrectFor(kind: BandKind, band): number | null; bandForCorrect(kind, correct): number; halfSteps; clampBand; formatMean

// logic/plans.ts
recommendPlan(entries, daysLeft): { recommendedId; fit }; activePlan(done, planIds); planPosition(plan, startDay, today?)
planProgress(plan, done): { done; total; pct; units }; weekGroups(plan); tasksBehind(progress, unitIndex); planHours(entry)
startKey(planId); taskKey(planId, label, index)
//   const active = activePlan(useProgress.getState().done, manifest.studyPlans.map((p) => p.id));

// logic/testDay.ts
countdown(testDate, today?): { days; phase; weeks; extra };  phaseTip(cd): { title; body }
CHECKLIST, CHECKLIST_SIZE, checklistKey(id); sessionTimeline(sectionMinutes()); clockTime; parseClock; formatMinutes
//   phaseTip(countdown(profile.testDate)).title  // "Two weeks to go"

// logic/requirements.ts
purposeOf(row); countriesOf(rows); filterRequirements(rows, { purpose?, country?, query? }); headlineOf(typical)
clbForSkill(rows, skill, band); clbResult(rows, bands): { perSkill; level; limitedBy }

// logic/facts.ts: defensive readers over src/data/facts.json (every one returns [] or null when a key is missing)
lastVerified(); rawDisclaimer(); officialAnchors(kind); requirementRows(); clbRows(); cefrRows(); cefrFor(band, rows)
ukviCutoffs(); australiaLevels(); sectionMinutes(); computerFacts(); scoringSources(); isWebLink(); linkHost()
uniqueByHost(urls): string[]          // one link per site, non-web references dropped (SourceNote uses it)
learnerText(text | null): string|null  // drops fact-checker sentences ("not re-read on 2026-11-27", ISO dates)
//   learnerText(australiaNote()) ?? 'Check the Home Affairs website.'

// logic/typing.ts and logic/typingRecord.ts
TYPING_TEXTS; typingStats(target, typed, seconds); charStates(target, typed); speedAdvice(wpm); COMFORTABLE_WPM = 25
bestTyping(attempts): { wpm; accuracy; at } | null;  typingHistory(attempts)
//   const best = bestTyping(useProgress.getState().attempts);   // for a profile stat

// components
<TestDateField submitLabel? allowClear? onSaved?(date) />     // saves profile.testDate, validates with testDateError()
<SourceNote title? sources?={urls} hideDate?>{body}</SourceNote>  // "check the official source" + last-checked date
<HalfBandStepper label value onChange min? max? size? />  <RawScoreField label value onChange total? />
```

## Notes for other modules

- **Home / progress:** `TOOLS`, `countdown` + `phaseTip`, `activePlan` + `planProgress` and `bestTyping` are pure and
  cheap if you want a countdown chip, a "today's plan" card or a typing stat. Link to the routes above.
- **Content team:** study plan task `to` routes are used as-is; `"/tools/band-calculator"` and other app routes all work.
  Plans whose first label is "Week n" are treated as weekly templates (each entry covers seven days).
- **Research / facts.json:** `rawToBand.rowConfidence`, `belowFloor` and the long `clbNote` read as notes to engineers,
  so the screens show plain-English summaries instead (the CLB note is behind a "full research note" disclosure).
  `overallRounding.rule`, `rawToBand.disclaimer` and `cefrNote` are shown verbatim; `australiaNote` goes through
  `learnerText()`, which drops sentences about re-checking or carrying ISO dates. Timeline facts swap "the candidate" for "you".

## Tests and screenshots

- `npx vitest run src/features/tools`: 8 files, 79 tests (bands vs `@/lib/scoring` for every combination, plans,
  requirements parsing, CLB, countdown phases, timeline, typing stats and advice, typing records, date validation,
  defensive facts readers against broken input).
- Screenshots in `/tmp/c9-shots/tools/` (build) and `/tmp/c9-shots/f-tools/` (review pass) (hub, calculator tabs, plan picker and follow view, requirements, CLB, CEFR,
  test day, typing running and result; desktop and 390px, light and dark).
- Other features' `routes.tsx` files were failing to compile while I worked (missing screen files mid-build), which
  stops the whole app loading. For screenshots I stubbed only those requests in my own browser session
  (`/tmp/c9-work/tools/stub.cjs`, Playwright `page.route`, plus HMR socket muting); no shared files were touched.

## Review pass (staff review, 28 Nov)

- CEFR ladder rebuilt: bars were anchored right with `min-w-fit`, so the "A2 and below" bar (min 0) spilled off the
  left edge and its label wrapped into three lines. Bars now start at band 1, grow from the left, keep a 5.5rem
  minimum without crossing the right edge, and the learner's target row is labelled.
- Source links: one per site (three identical "canada.ca" links before).
- Band calculator: the Reading table switch is a full-width row under both raw scores (it left a gap under Listening);
  the result card announces only "Overall band x" to screen readers instead of re-reading the whole card per tap.
- Target tab: weakest-skill chips wrap instead of clipping at 390px.
- Requirement cards: country and test type on their own lines with icons (the "·" separator wrapped to a line start).
- Australia: `0 points` shows as "Visa minimum, no points"; positive values as "+10 visa points".
- Typing check: the save is guarded so a finished paragraph and the timer cannot record twice; on phones the passage is
  a scroll box that follows the caret, so the input stays on screen.
- Study plan: the day strip starts scrolled to today on phones.

## Known gaps

- The typing check needs a physical or on-screen keyboard; it does not try to detect phone keyboards beyond advising.
- Plan start dates use the local day of the start tick; changing the device clock moves "today" in the plan.
- No npm dependencies were added.
