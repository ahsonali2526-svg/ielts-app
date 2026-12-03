# Speaking feature handoff (`src/features/speaking/**`)

Everything the learner sees under `#/speaking`. Built on `@/engine/audio` (VoiceRecorder, SpeechReport, PrepTimer,
SpeakingTurnTimer, SpeakButton, useSpeak), `@/engine/writing` (SelfAssess, ModelAnswer, findPhraseRanges),
`@/lib/speech` (recorder, recogniser, TTS priming), `@/graphics/art` (Mascot, SkillArt, SkyScene, TrophyScene,
EmptyArt), the UI kit and `@/store`. All content comes from the manifest, so new Part 1 topics, cue cards and
pronunciation packs appear with no code change; every list has an empty state.

## Routes (`routes.tsx`, all lazy)

| Route | Screen | What it does |
|---|---|---|
| `/speaking` | `hub/SpeakingHub` | SkillArt header, simulator hero (last band), pronunciation lab card, "today's cue card" (daily seed), Part 1 shelf (opening frames first, search, show all, ticks once practised), Part 2 shelf (category chips with counts) |
| `/speaking/part1/:id` | `part1/Part1Screen` | One question at a time: examiner reads it aloud (auto, plus "Hear it again"), VoiceRecorder 30 s (target zone 10 s), sample answer with "listen" and topic words marked, tip, vocabulary sidebar, question list. Wrap-up: every take, SpeechReport when a transcript exists, SelfAssess, save |
| `/speaking/cue/:id` | `cue/CueScreen` | Stepper Card, Prepare, Talk, Review, Part 3, Finish. Paper task card, "Hear the task", PrepTimer 60 s with revealable example notes, long turn (record or practise aloud) on SpeakingTurnTimer up to 2 min, review (playback, SpeechReport, ModelAnswer sample talk with highlights and vocabulary, follow-up questions), Part 3 one by one with function tag and starter frames, wrap-up + SelfAssess |
| `/speaking/pronunciation` | `pronunciation/PronunciationScreen` | Tabs in `?tab=pairs|stress|twisters|shadowing`. Minimal pairs game (10 rounds, auto-marked, score, compare buttons) + listen-and-repeat list + articulation tip; word stress (tap the stressed beat, noun / verb mode, part-of-speech badge, beat pattern and note); tongue twisters and shadowing (listen, slow listen, per-chunk listen, record and compare) |
| `/speaking/simulator` | `simulator/SimulatorScreen` | Setup (record or practise aloud, mic check, examiner voice, captions, opening topic, chosen or random card), run (examiner tile, part stepper, spoken lines with part transitions, timed answers, prep minute, long turn, Part 3, "End test"), results (takes per part, SpeechReport per part with transcripts, SelfAssess, save with band) |

Missing ids show a "floated away" EmptyState with a way back; load failures show ErrorState with retry.

## Fallbacks

- **No microphone / denied / blocked iframe:** VoiceRecorder offers "Practise without recording". The long turn
  and simulator use `useAnswerRecorder`, which falls back to timing the answer (with a kind note) and keeps
  every later answer timed; the learner can also choose "Practise aloud" up front.
- **No speech synthesis or no voice:** every question is always shown as text in the simulator when the voice is off,
  unsupported or captions are on ("Show the words" otherwise). When a line was not heard (`say` resolves other
  than `ended`), the simulator waits for "Start answering" instead of opening the microphone at once. The minimal
  pairs game shows "This game needs read aloud" and keeps the list.
- Screen wake lock during the long turn and the simulator (feature-detected).

## Progress (ARCHITECTURE.md section 8)

`recordAttempt({ kind: 'speaking', ... })`, once per finish (`hooks/useRecordOnce`):

| Activity | refId | mode | band | correct / total |
|---|---|---|---|---|
| Part 1 topic | topic id (`p1-work`) | `part1` | SelfAssess band or none | answered / questions |
| Cue card | card id (`cc-person-1-1`) | `cue-card` | SelfAssess or none | answered / (1 + Part 3) |
| Simulator | `simulator` | `simulator` | SelfAssess or none | answered / questions |
| Minimal pairs round | `pairs-<setId>` | `pronunciation` | none | score / 10 |
| Word stress round | `stress-all` / `stress-pos` | `pronunciation` | none | score / 10 |
| Tongue twisters / shadowing | `twisters` / `shadowing` | `tongue-twister` / `shadowing` | none | none (once per visit) |

`markDone`: `speaking/<cardId>/sample` when the sample talk is shown; `speaking/twister/<id>`,
`speaking/shadow/<id>` per line kept. The hub reads `best['speaking/<id>']` for its ticks, and the simulator hero
reads the latest attempt with `refId: 'simulator'`.

## Module API (internal, but stable names)

```ts
// components
<CueCardSheet title bullets category? compact? />             // the paper task card
<ExaminerTile state="idle|speaking|listening|thinking|done" compact? />
<QuestionPractice id index total question part={1|3} examiner sample tip? fn? terms? take? onRecorded revealed onReveal eyebrow? />
<TakePlayer take label? part? />                              // plays a StoredTake, timing badge
<LiveTurn rec minSeconds maxSeconds onFinish finishLabel? size? />   // running answer on SpeakingTurnTimer
<WrapUp items target onSave saved savedBand? next title? onBack? />  // end of a round: takes, report, SelfAssess
toRecords(items: WrapUpItem[]): AnswerRecord[]
<SampleAnswer text terms? fn? />  <VocabList terms />  <Tip>  <FunctionTag fn />  <FrameChips fn />
<TopicTile id topic? size? />                                 // per-topic pictogram tile
DetailSkeleton, NotFound, LoadFailed, VoiceSwitch, NothingYet // screen states

// hooks
useExaminer(): { say, sayNow, stop, speaking, supported, voiceOn, setVoiceOn, canSpeak }
useAnswerRecorder({ mode: 'record'|'practise', transcribe? }): { status, seconds, live, problem, practiseOnly, meterRef, begin(max, onLimit), finish(), cancel() }
useTakes(): { takes, keep(key, { blob?, seconds, transcript?, activity? }), clear() }   // in-memory object URLs
useAutoSay(examiner, text, key, enabled?)  useRecordOnce(): { record, saved, reset }
useMicCheck()  useWakeLock(active)  useBoolPref(key, fallback)

// logic (pure, tested)
planInterview, buildInterview, partsOf, estimateInterviewSeconds, greeting, ANSWER_LIMITS   // interview.ts
mergePacks, pairRounds, stressRounds, isStressCorrect, stressedForm, stressPattern, sharedSpellings,
parseMarked, chunkText, countStressed, scorePct, scoreVerdict                                 // pronunciation.ts
summarise, answerTiming, joinTranscripts, clock, spokenLength, plural                        // session.ts
part1Look, sortPart1, filterPart1, groupCueCards, categoryMeta, cueSubject, lowerFirst       // topics.ts
FUNCTION_META, functionMeta                                                                   // functions.ts
simulator/useInterview({ steps, examiner, mode, takes, onComplete })                          // step machine
//   returns { step, index, phase, rec, notes, startAnswer, finishAnswer, skipSay, finishPrep, quit }
//   quit(): Promise<AnswerRecord[] | null>  (null when the test already finished; after quit nothing advances or completes again)
```

Example (another screen embedding a Part 2 card):

```tsx
<CueCardSheet title={card.title} bullets={card.bullets} category={card.category} />
```

Features must not import from here (ARCHITECTURE.md section 2): link to the routes instead, e.g.
`/speaking/cue/<id>`, `/speaking/pronunciation?tab=stress`, `/speaking/simulator`.

## Tests

`npx vitest run src/features/speaking`: 28 tests in 2 files (topics, interview plan and script against real
content, pronunciation rounds / marking / shadowing mark-up against the whole bank, session summaries, and the
simulator step machine with a silent examiner and fake timers, including time-limit moves, prep, quit, no double completion after "End test", and keeping an answer that is mid-save when the test is ended).

## Screenshots

`/tmp/c9-shots/speaking/`: hub (desktop, phone, dark), Part 1 (question, sample on phone, summary dark), cue card
(card, prep, talk phone dark, review dark), pronunciation (pairs, stress phone, shadowing dark, twisters phone
dark), simulator (setup, setup phone dark, run desktop and phone, results), not found. Scripts that drive the flows
are in `/tmp/c9-work/speaking/*.cjs`.

## Review notes (staff review, 28 Nov)

- Simulator: "End test" during a save, or while the end-of-test line was being spoken, could finish the test twice or
  drop the last answer. `useInterview` now has a one-way `over` latch and waits for an in-flight save.
- Empty content guards: a Part 1 topic with no questions shows a friendly empty state; cue cards without example notes
  or follow-ups hide those blocks.
- Copy: no "just"; the no-voice notice in minimal pairs no longer says "the list below" (it is beside on desktop).
- Hub lab chips wrap instead of truncating ("Tongue twisters" was cut at 390 px).
- Review screenshots: `/tmp/c9-shots/f-speaking/`.

## Known gaps / notes

- Headless Chromium has no voices and no microphone, so the spoken and recorded paths were verified by unit tests
  and the fallback paths by screenshots. Worth checking on a real phone: iOS first-tap speech in the simulator
  (we call `primeTts()` from the Start tap), and recording inside the sandboxed iframe.
- No pronunciation scoring by design: the minimal pairs and stress games test the ear; recordings are compared by
  the learner.
- Word stress plays the bare word through TTS, so a noun / verb pair such as "record" may sound the same from the
  device voice; the badge, beat pattern and note carry the difference.
- The simulator keeps recordings in memory only; leaving the screen discards them (said in setup).
