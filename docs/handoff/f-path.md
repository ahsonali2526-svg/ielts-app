# Path handoff: the guided learning path (`src/features/path/**`)

Route `/path` (lazy, `routes` exported from `routes.tsx`). A vertical winding trail that climbs from **Ground level**
(bottom) to **Cloud Nine** (top) through 8 to 10 stages of 5 to 8 steps, generated from the content manifest for the
learner's module. Nothing is locked: the next recommended step glows, pulses and has Nimbus beside it; "Continue"
opens it.

## What the learner sees

- **Header**: eyebrow "Academic path" / "General Training path", title, subtitle with stage and step counts; on
  desktop a small `ClimbScene` showing overall progress.
- **Summary card** (sticky side column on desktop, top of page on phones): progress ring (% of steps), altitude
  ("Ground level", "1,400 m", "Cloud Nine"), steps done of total and current stage, an "Up next" tile, the one primary
  button ("Start the climb" / "Continue", or "Mock tests" at the summit) and "Show me on the trail".
- **Stage list** (desktop): every stage with done/total, gold tick when cleared; a click scrolls to its banner and
  moves focus to the stage's first step (so keyboard users land there). "Show me on the trail" likewise focuses the
  next step.
- **Trail**: sky gradient from the art module's theme variables (dawn in light, night with stars in dark), cloud
  stepping stones, a dotted road that turns gold up to the learner, stage banners (number, title, blurb, altitude,
  progress bar, "Cleared"), the Cloud Nine summit with flag (Nimbus cheers there when everything is done) and hills
  at the bottom. Done steps: skill-coloured disc, green tick, best score chip. The page scrolls to Nimbus on arrival.
- **Phones**: the trail bleeds edge to edge; a floating "Continue" pill appears above the tab bar once the summary
  card has scrolled away (IntersectionObserver, feature-detected).
- **Stage celebration**: the first time a stage is found complete, a toast ("Stage 2 cleared: Foundations", "+20 XP"),
  a confetti puff (skipped under reduced motion, guarded canvas, no worker), the banner pops, and the game store gets
  `track({ 'path.stages': n, 'path.stage.<id>': 1 }, { xp: 20 * n })`. The per-stage counter makes it once only.
- States: route skeleton from the shell, a `Suspense` skeleton while the trail chunk loads, `ErrorState` with retry
  if building throws, `EmptyState` (link to the guide) for an empty content bank.

## Public API

```ts
// logic/buildPath.ts (pure)
type PathModule = 'academic' | 'general';
type PathNodeKind = 'article' | 'tool' | 'deck' | 'grammar' | 'part1' | 'cue' | 'pronunciation' | 'simulator'
  | 'listening' | 'reading' | 'task1' | 'letter' | 'task2' | 'sample' | 'mock';
interface PathNode { id; title; kind; to /* route */; doneKey; altKeys?: string[]; donePrefixes?: string[]; skill: SkillKey; meta?; minutes? }
interface PathStage { id; number; title; blurb; skill: SkillKey; nodes: PathNode[] }
buildPath(manifest: PathManifest, module: PathModule): PathStage[]
allNodes(stages): PathNode[]

// logic/progress.ts (pure)
pathStatus(stages, { best, done }): PathStatus   // { stages: StageStatus[], done, total, pct, next, currentStage, altitude, completeStageIds }
isNodeDone(node, { best, done }): boolean       // doneKey / altKeys, or any key under donePrefixes, in done or best
altitudeFor(pct): number                        // metres, 0..9000, rounded to 50
altitudeLabel(metres): string                   // 'Ground level' | '2,450 m' | 'Cloud Nine'
stagesToCelebrate(status, counters): StageStatus[]
stageCounterKey(stageId): string                // 'path.stage.<id>'
trailOffset(index): number                      // zig-zag -1..1

// logic/geometry.ts (pure): stageGeometry(count, startIndex, metrics), trailPath(points), litPoints(...)
```

```ts
import { manifest } from '@/content';
import { useProgress } from '@/store';
import { buildPath } from '@/features/path/logic/buildPath';      // features should link to /path instead
const stages = buildPath(manifest, 'academic');
const s = pathStatus(stages, useProgress.getState());           // s.next?.node.to -> '/guide/article/overview-what-is-ielts'
```

Features must not import from another feature; **Home** can link to `/path` and show "Continue your path" by URL.

## Teaching order (each step skipped if its content is missing; a stage with no content is dropped)

1 Know the test (overview articles, band calculator, first vocab deck) · 2 Foundations (foundation grammar, two
topic decks, a core Part 1 topic, vocabulary-learning article) · 3 Listening basics (guide + parts 1 and 2) ·
4 Reading basics (guide + passage/section 1 and 2 of the module) · 5 Writing Task 1 (academic: charts, process and
maps; general: letters of each tone) · 6 Writing Task 2 (structure, essay types, one essay per type on varied topics,
linking deck) · 7 Speaking (parts 1 to 3, cue card, pronunciation, phrases deck) · 8 Harder sets (listening 3 and 4,
passage 3, advanced grammar, collocations) · 9 Exam skills (band samples, time management, timed sets, simulator) ·
10 Full mock tests (module mocks 1 to 3, test-day articles). Thin stages are topped up to 5 from per-stage extras.
Steps are unique across the path (by id and done key).

## Done keys (please keep recording these)

`guide/<articleId>`, `vocabulary/<deckId>`, `grammar/<lessonId>`, `speaking/<part1Id|cueId>`, `listening/<id>`,
`reading/<id>`, `writing/<task1|letter|task2|sampleId>`, `mock/<mockId>`. Notes for other modules:

- **Speaking**: the pronunciation step ticks from what the lab records today: any key starting `speaking/pairs-`,
  `speaking/stress-`, `speaking/twisters` or `speaking/shadowing` (`donePrefixes`), and also `speaking/pronunciation`
  or a pack id (`speaking/pronunciation-sounds`). Its score is the best across those keys. The simulator step expects
  `speaking/simulator` (`refId: 'simulator'`, which the simulator records).
- **Mock**: the step expects `mock/<mockTestId>` (e.g. `mock/academic-1`), i.e. `refId` = the manifest mock id.
- **Writing band samples**: `markDone('writing/<sampleId>')` (already what the writing hub reads).
- **Tools**: the band calculator records nothing itself, so opening it from the path marks `tools/band-calculator`
  (no XP: `tools` is not an activity kind).
- **Counters**: `path.stages` (all-time stages cleared) is available for a future badge.

## Tests and checks

33 unit tests: `npx vitest run src/features/path` (real manifest for both modules: 8 to 10 stages, 5 to 8 steps,
order, unique ids and keys, routes well formed and pointing at real content, academic charts vs general letters,
module-specific reading and mocks; empty and partial manifests; progress, out-of-order progress, alt keys and key prefixes, stage
completion and celebration bookkeeping, summit, altitude, geometry). Typecheck clean for this folder.

Screenshots (`/tmp/c9-shots/path/`): fresh `v5-mob*.png`, `v4-desk.png`, `fresh-mob-dark.png`,
`fresh-desk-dark.png`; seeded `seeded{,-dark,-mob,-mob-dark}.png`; summit `summit-desk.png`, `summit-mob-dark.png`;
celebration `celebrate-desk.png`; full dark page split in `full-part*.png`. Review pass (`r/`): fresh desktop and phone dark, seeded phone top and desktop dark, stage jump.

## Accessibility

DOM order runs Stage 1 to Stage 10 (shown bottom to top), so Tab climbs the path. Each step is one tab stop with a
full accessible name ("Step 3 of 72: ... Guide, 4 min read. Up next."); the label card is a mouse-only duplicate
(`tabIndex=-1`, `aria-hidden`). The next step has `aria-current="step"`. Animations (pulse, float, pop, rise) are
stopped by the global reduced-motion rules; confetti and smooth scrolling are skipped under reduced motion.

## Known gaps

- "Timed" steps open the normal set screen; there is no shared URL flag for exam mode yet (a `?mode=exam` param
  would be welcome from reading/listening).
- The path follows `profile.module`; there is no in-page module switch (Settings changes it).
- No npm dependencies were added.
