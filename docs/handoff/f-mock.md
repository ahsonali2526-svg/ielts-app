# Mock tests handoff (`src/features/mock/**`)

The full IELTS rehearsal: a hub, a strict but humane runner for the whole test or one timed section, and a result
screen that re-renders any saved mock attempt with the full answer review.

| Route | Screen | File |
|---|---|---|
| `/mock` | Hub | `hub/MockHub.tsx` |
| `/mock/:id` (`?scope=listening\|reading\|writing\|speaking`, default full) | Runner (chrome hidden) | `runner/MockRunner.tsx` -> `runner/MockSession.tsx` |
| `/mock/result/:attemptId` | Result | `result/MockResultScreen.tsx` |

All three are lazy routes in `routes.tsx` (export name `routes`, absolute paths).

## What each screen does

- **Hub**: Academic / General Training switch (defaults to `profile.module`, kept in `?module=`), a "next test" hero
  (in-progress sitting first, else the first test never taken in full, else the one taken longest ago), stats (best
  overall band, full tests taken, target), "How the full test works" (four sections on a proportional timeline with
  official timings), one card per `manifest.mockTests` entry of the module (passage titles, best band per section,
  "In progress" / "Up next" badges, Take the full test or one timed section; two columns from `md`), and "Your
  results" (trend of overall bands, latest six results linking to their result pages) shown above the test grid
  only once there are results. Empty module: `EmptyState` with a way on.
- **Runner**: a small pure state machine (`logic/machine.ts`) in `useReducer`. Section intro (time, shape, rules,
  Start, "Skip Speaking" on the Speaking intro) -> Listening: per part 30 s reading time ("I'm ready" skips it),
  then one exam-mode `ScriptPlayer` play, questions numbered 1-40 via part offsets, palette + flags -> 2-minute
  check over all four parts -> Reading: 60-minute clock, passage switcher, `ExamSplit`, one 1-40 `QuestionNav` with
  flags, confirm on unanswered / flagged -> Writing: 60 minutes, Task 1 / Task 2 tabs with live word counts,
  `PromptCard examMode` + `WritingEditor examMode` (no per-task timer) -> Speaking: Part 1 questions (Nimbus reads
  them on request), Part 2 cue card with `PrepTimer` then `VoiceRecorder` (1-2 min zone, skip allowed), follow-up,
  Part 3, "End Speaking" -> Marking: `SelfAssess` per written task and Speaking (empty tasks score 0, said plainly)
  -> finish. The top bar shows leave, section, a section stepper (desktop) and the countdown (warns at 10 and 5
  minutes, toasts on time up; running out moves on exactly like Finish).
- **Saving**: the state is encoded into `useProgress.inProgress["mock/<id>"]` (see `logic/persist.ts`): after each
  change (600 ms debounce), every 15 s of clock, on `pagehide` / hidden tab and on Leave. Opening `/mock/:id` again
  resumes; asking for a different scope than the saved one shows a choice (continue it, or discard and start).
  Leaving (X, browser back, any in-app link) asks first through `useBlocker` + `useConfirm`. Time away from the
  page is not counted.
- **Finish**: one `recordAttempt` (see below), wrong Listening / Reading answers to `addMistakes` (keys
  `listening/<setId>/<n>` and `reading/<setId>/<n>`, the same keys the skill screens use), `clearInProgress`, then
  `navigate('/mock/result/<attemptId>', { replace: true })`.
- **Result**: everything is drawn from the attempt's `detail` (`readDetail` is defensive). Hero with `BandGauge`
  vs target and the rounding explained (`(6.0 + 6.5 + 6.5 + 7.0) ÷ 4 = 6.5 -> 6.5`, plus the .25 / .75 rule in
  words), section cards (raw scores, per-part bars, Task 1 / Task 2 bands and the "Task 2 counts twice" sum, time
  spent), `RadarChart` of the four skills vs the target, accuracy by question type (`BarList`, weakest first), and the
  full review: Listening (marked `QuestionSetView` review + `TranscriptView` with Show in text), Reading (`ExamSplit`
  with evidence highlighting), Writing (prompt, `CompareWithModel`, annotated `ModelAnswer`), Speaking (your Part 2
  transcript, the band 8 model talk, Part 1 and Part 3 sample answers). Missing id -> friendly `EmptyState`.

## Recorded attempt (ARCHITECTURE section 8, core's mock contract)

```ts
{ kind: 'mock', refId: test.id, title: 'Academic mock test 3' | 'Academic mock test 3 · Reading',
  seconds,            // time inside sections (intros and marking excluded)
  correct, total,     // Listening + Reading together, when any
  band,               // single section: that band; full test: overall, only when all four bands exist
  mode,               // single section only: 'listening' | 'reading' | 'writing' | 'speaking'
  detail: MockDetail }  // v1: testId, module, scope, bands, overall, sections, byType, answers, writing, marks, talk, target
```

`detail.bands` feeds core's band estimates. A full test with Speaking skipped has three bands and no overall band.

## Public API (pure, importable inside this feature; other features should link by URL)

```ts
// paths.ts
runnerPath(testId: string, scope?: Scope): string      // '/mock/academic-1', '/mock/academic-1?scope=reading'
resultPath(attemptId: string): string                  // '/mock/result/<id>'

// logic/constants.ts
type SectionId = 'listening' | 'reading' | 'writing' | 'speaking'; type Scope = 'full' | SectionId;
SECTION_ORDER, TIMING, WARN_AT, PART1_PER_TOPIC, SECTION_LABEL, MODULE_LABEL
sectionInfo(id, module): SectionInfo                   // label, minutes, time, shape, blurb, rules
isSectionId(v), isScope(v)

// logic/plan.ts
testsFor(module, list?): MockTestEntry[]   findTest(id, list?)   testTitle(test, scope?)   scopeLabel(scope)
sectionsFor(scope)   parseScope(value)
partOffsets(parts) numberSlots(parts) globalGroups(parts) globalAnswers(parts, answers) locate(slots, n)

// logic/machine.ts (the runner's state machine)
createState(plan): MockState     reduce(state, action, plan): MockState
currentSection(state, plan)  hasStarted(state)  requiredMarks(state, plan)  canFinish(state, plan)
sittingProgress(state, plan)  speakingStep(pos, plan)

// logic/score.ts
scoreMock(state, plan, content): MockScore      scoreQuestions(sets, answers, kind)   scoreWriting(texts, marks)
explainOverall([l, r, w, s]): { sum, mean, band, rule, sentence }   explainWriting(t1, t2)
buildDetail(...)   readDetail(unknown): MockDetail | null   meanBand(values)   readingKind(module)

// logic/persist.ts
progressKey(testId)  encodeState(state)  decodeState(saved, plan)  savedScope(saved, testId)  resumeSummary(...)

// logic/history.ts
mockHistory(attempts, tests)  moduleSummary(attempts, tests)  nextTest(tests, history, inProgressIds)
attemptScope(a)  attemptBands(a)  attemptOverall(a)

// logic/record.ts
attemptInput(state, plan, score, test, target): AttemptInput
sectionMistakes(kind, sets, results, offsets): MistakeInput[]   promptFor(group, item, shown)   answerText(group, item, value)

// content.ts
loadMockContent(test, sections): Promise<MockContent>   planFor(test, scope, content)   part1Questions(content)   task1Kind(content)
```

Example (another screen linking in):

```tsx
<Button to="/mock">Mock tests</Button>
<Button to="/mock/academic-2?scope=reading">Timed Reading from mock test 2</Button>
```

## Notes for other modules

- **Home / Path / Progress**: an unfinished mock is `useProgress().inProgress['mock/<id>']`; link to `/mock/<id>`
  (the runner resumes it with its own scope). Its `answers` map has one metadata entry (key 0) plus one entry per
  answer, so "N answered" counts are close but include that one entry.
- **Shell**: the runner hides the chrome while mounted (`useChrome({ hidden: true })`) and draws its own sticky bar.
- **Writing engine**: on phones, inside the runner (chrome hidden), the `WritingEditor` sticky footer sat about
  150 px above the bottom of the viewport in headless Chromium (it seems to reserve room for the hidden tab bar).
  Worth a look by the writing-engine owner; the runner does not position it.
- **Audio**: headless Chromium has no voices, so the exam player was seen at its gate / loading state only.

## Tests

`npx vitest run src/features/mock`: 64 tests in 6 files: state machine sequencing (all stages, timing, time-up,
skips, speaking flow), scoring (official rounding examples from facts.json, writing double weight, tables per
module), persistence round trips and corrupt input, history / next-test, attempt recording and mistakes, paths.

Screenshots: `/tmp/c9-shots/mock/` (review pass: `/tmp/c9-shots/mock/r2/`) (hub, every runner stage, marking, result and review tabs; desktop and phone,
light and dark). Fixtures for stage screenshots are generated by `/tmp/c9-work/mock/gen.test.ts.txt` (copy into
`src/features/mock/__gen__/` and run with vitest; it writes `c9.progress` JSON seeds to `/tmp/c9-work/mock/`).

No npm dependencies were added.

## Known gaps

- Listening has no separate 10-minute transfer stage (computer-delivered format: answers are typed live, then the
  2-minute check).
- Reading highlights are not kept when switching passages (PassageView keeps highlights in component state).
- The Part 2 recording is not kept after the sitting (only its length and transcript, when the browser transcribes).
