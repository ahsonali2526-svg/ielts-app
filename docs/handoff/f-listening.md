# Listening feature handoff (`src/features/listening/**`)

Routes `/listening` (hub) and `/listening/:id` (one set: ready, test, review). Everything is derived from
`manifest.listening`, so new sets appear on their own; an empty bank shows an empty state.

- **Tests:** 38 in 3 files, `npx vitest run src/features/listening` (catalogue, review helpers, full-test runs).
- **Typecheck:** clean for this folder.
- **Screenshots:** `/tmp/c9-shots/listening/` (`hub-*`, `ready-*`, `answer-*`, `review-*`, `review-evid-d`,
  `run-final2-d`, `run-final2-dmk` (full-test end); suffix `d` desktop, `m` phone, `k` dark).
- No npm dependencies added.

## What it does

**Hub** (`hub/`): intro strip with art, the one suggested set (resume a half-done set, else the first new one, else the
weakest) and the learner's numbers (sets done ring, band estimate, average score, minutes); filters in the URL
(`?test=&part=&type=&status=new|done`); cards grouped by test with part, title, blurb, accents, length, question
types, map icon, best score and an "in progress" note; a "Full test" row for each test that has parts 1 to 4.

**Set screen** (`set/`):
1. *Ready card*: the situation, what to expect (questions and types, speakers and accents, audio length, map,
   spelling), sound check (`SpeakButton`), Exam / Practice choice (remembers the last mode used), "Welcome back"
   with Carry on / Start again when answers were saved. Says plainly when the device cannot speak (reading mode).
2. *Test*: `ScriptPlayer` in a sticky rail (desktop) or at the top with a slim sticky mini bar (phone);
   `QuestionSetView` + `QuestionNav` in an answer panel (desktop) or a bar pinned to the bottom (phone). Exam mode:
   30 s reading countdown, then one play, app navigation hidden, two-minute check timer after the recording that
   submits on its own. Answers save to `useProgress.inProgress['listening/<id>']` (debounced, on hide, on leave).
3. *Review*: celebratory header (score ring, Nimbus, confetti for 80%+, band via `rawToBand`, time, mode,
   by-type `BarList`, "about N of 40" (dropped at the end of a full test, where the real total is shown) with marks to the next band, mistakes-log note), Try again / Next set (or
   "On to Part N" in a run) / All recordings; `QuestionSetView` in review mode beside a "Listen again" practice
   player and the `TranscriptView` (play from any turn; "Show in text" highlights the evidence and, on a phone,
   scrolls to it). Without speech: a "Reading mode" note and the transcript alone.
   On submit: `recordAttempt({ kind: 'listening', refId, title, seconds, correct, total, band, mode, detail: { test,
   part, bandEstimate, transcript, byType } })`, wrong and blank answers to `addMistakes` (key
   `listening/<id>#<n>`), correct answers resolve old mistakes, saved answers cleared.

**Full test**: `/listening/<part1>?run=start&mode=exam` plays parts 1 to 4 in order; scores so far ride in the URL
(`run=8-10.7-10`), so it survives a reload and needs no storage. After the last part the review shows a whole-test
summary straight under the score (total out of 40, official band, a bar per part). A stale or hand-edited `run`
is trimmed to the parts before the current one (`fitRun`), and part labels count from where the run started.
Exam mode: when the two-minute check runs out the set is marked and a "Time is up" toast says so.

## Public API

```ts
// src/features/listening/routes.tsx
export const routes: RouteObject[];   // lazy /listening and /listening/:id

// src/features/listening/logic/run.ts
type SetMode = 'exam' | 'practice';
interface PartScore { correct: number; total: number }
setHref(id: string, opts?: { mode?: SetMode | null; run?: readonly PartScore[] | null }): string
parseRun(value: string | null): PartScore[] | null      formatRun(scores): string
fitRun(run: PartScore[] | null, part: number): PartScore[] | null   // keep only scores of earlier parts
firstRunPart(part: number, earlier: number): number                 // part number of a run's first score
parseMode(value: string | null): SetMode | null
runTotals(scores): { correct; total; band }
runStep(entries, current: { test; part }, run, score, mode): { kind: 'single' } | { kind: 'next'; href; part; scores } | { kind: 'finished'; scores }
```

Linking from elsewhere (home, path, mistakes log):

```ts
import { setHref } from '@/features/listening/logic/run';
<Button to={setHref('ls-t01-p1')}>Start</Button>
<Button to={setHref(partIds[0], { mode: 'exam', run: [] })}>Full test</Button>   // a whole test, band at the end
```

`logic/catalogue.ts` (`groupByTest`, `applyFilters`, `suggestNext`, `nextSetId`, `listeningNumbers`, ...) and
`logic/review.ts` (`buildMistakes`, `itemContext`, `describeAnswer`, `headlineFor(correct, total, mode?)`,
`scaledTo40`, `clock`) are pure and tested; they are internal but safe to import.

## Notes for other modules

- **Progress / mistakes log**: listening mistakes carry `tag` = question type and a self-contained `prompt` (the
  form line or table cell with the gap blanked). `refId` is the set id, so a "Practise again" link is
  `setHref(refId)`.
- **Ui kit**: `Mascot` (and other art) puts its own display rule on the SVG, so a `hidden` class on the SVG loses;
  this feature wraps art in a span for responsive hiding. Worth fixing in the art layer.
- **Ui kit / shell**: a badge modal after the first attempt appears over the review; fine, but it covers confetti
  and, at the end of a full test, the whole-test summary until it is closed.
- While screenshotting, the shared dev server returned 500s for other features' routes that imported files not yet
  written (tools, mock), which blanks the whole app. A private server with a stub plugin
  (`/tmp/c9-work/listening/vite.stub.config.mjs`, port 5199; start it with
  `npx vite --config /tmp/c9-work/listening/vite.stub.config.mjs`, then `node /tmp/c9-work/listening/shot.cjs ...`)
  was used instead.

## Known gaps

- Headless Chromium has no voices, so the playing player was seen only in its "no English voice" fallback; the
  playing states belong to the audio engine and are covered by its tests.
- The full-test summary bands from the official table only when all four parts have 10 questions (they do today).
- No per-question "replay this bit" in exam review beyond play-from-turn in the transcript.
