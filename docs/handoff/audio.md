# Audio engine handoff: listening player, recorder and speaking report (`src/engine/audio/**`)

The audio UI on top of `@/lib/speech`. Import everything from **`@/engine/audio`** (the barrel). Every browser API is
reached through `@/lib/speech`, so nothing here throws on a browser without speech, a microphone or a recogniser:
each component has a kind fallback screen and a way to carry on.

- **Gallery:** `#/dev/audio` (light/dark toggle in the header). `?s=` shows one section: `player`, `pronounce`,
  `speaking`, `report`, `states-player`, `states-recorder`, `states-speak`. The `states-*` sections draw every screen
  (including all fallbacks) from fixed models, so they render in headless browsers with no voices and no microphone.
- **Real content:** the gallery runs on real listening sets (`ls-t01-p1`, `-p2`, `-p3`, `ls-t02-p4`), the first
  vocabulary deck and the first cue card; `__tests__/content.test.ts` checks the logic against all 32 listening sets.
- **Tests:** 86 in 9 files, `npx vitest run src/engine/audio`. Pure logic (timeline, quotes, timing, recorder state
  machine), plus component state machines on the fake `speechSynthesis`, `getUserMedia`, `MediaRecorder`,
  `AudioContext` and `SpeechRecognition` from `@/lib/speech/testing`, including regression tests for the races fixed
  in the staff review (see "Review changes" at the end).
- **Screenshots:** `/tmp/c9-shots/audio/final/<mode>-<section>.png`, mode `d` desktop light, `dd` desktop dark, `m`
  phone light, `md` phone dark (older working shots are in `/tmp/c9-shots/audio/`). Phone-dark shots of `player`,
  `report`, `states-player` and `states-recorder` were retaken in `/tmp/c9-shots/audio/recovered/md-<section>.png`
  while the app could not boot (another folder's missing imports): `/tmp/c9-work/audio/harness-shot.cjs` mounts
  `AudioDemo` alone, without the app shell, through the shared dev server
  (`node harness-shot.cjs <section|all> <out.png> [mobile] [dark] [full]`).
- No npm dependencies added. Typecheck clean.

## Public API

```ts
import {
  ScriptPlayer, TranscriptView, SpeakButton, useSpeak, VoiceRecorder, SpeechReport, PrepTimer, SpeakingTurnTimer,
  accentLabel, durationLabel,
  type ScriptPlayerProps, type ScriptPlayerHandle, type PlayerMode, type FallbackReason, type ScriptSpeaker,
  type TranscriptViewProps, type TranscriptTurn, type SpeakButtonProps, type SpeakOptions, type UseSpeak,
  type VoiceRecorderProps, type VoiceRecording, type SpeechReportProps, type PrepTimerProps, type SpeakingTurnTimerProps,
} from '@/engine/audio';
```

A listening set's `speakers` (`Speaker[]`) and `script` fit `ScriptSpeaker[]` and `{ speaker, text }[]` as they are.
Arrays are compared by content, so a parent that rebuilds them on every render (`set.script.map(...)`) does not
restart the recording; different content (another set) resets the player: speech stops, exam mode shows its gate
again, the transcript fallback closes and "I have finished reading" clears.

### `<ScriptPlayer>`: the listening-test player

```ts
<ScriptPlayer
  scenario?: string | null             // the narrator's introduction, read first
  speakers: readonly ScriptSpeaker[]   // { id, name, role?, gender?, accent? }
  script: readonly { speaker: string; text: string }[]
  mode: 'exam' | 'practice'
  onEnded?: () => void                 // recording finished (exam fallback: "I have finished reading")
  onTurn?: (index: number) => void     // turn at the playhead; -1 = the introduction
  onFallback?: (reason: 'unsupported' | 'no-voice' | 'error') => void   // learner chose the transcript
  autoStart?: boolean                  // skip the gate: only when mounted straight from a tap
  title?: string                       // card heading, default "Recording"
  ref?: Ref<ScriptPlayerHandle>        // { playFrom(turn), pause(), stop() }: call from a click
/>
```

- Voices: `loadVoices` + `assignVoices` (gender first, then accent). `settings.ttsAccent` overrides the script's
  accents ('auto' keeps them); `settings.ttsRate` is the base speed. Each speaker's chip shows the accent actually
  playing ("Australian voice", or "Default voice" when the device gave none).
- **Exam:** a "Start recording" gate (with "Sound check"), then one play: no pause, no seek, an equaliser, a calm
  progress bar and "About 3 min left". If something interrupts it (another tab speaks, the page was hidden, an engine
  error) it shows "Carry on" (and the transcript on an error). Finished: "That is the end of the recording".
  `ref.stop()` rewinds, so it returns to the gate (never a "Carry on" that would quietly start from the top).
- **Practice:** now-speaking card (speaker, role, voice), a speaker timeline (one segment per turn, coloured by
  speaker; click or arrow keys jump between turns), start again, previous / next turn (previous restarts the turn
  once it is under way), play / pause, speed 0.8x / 1x / 1.2x (multiplied onto the learner's speed), sound check
  in the header (compact: a tick once heard, a muted icon with the reason in a tooltip if it failed; the status is
  announced to screen readers). The now-speaking card is not a live region, so a screen reader never talks over the
  recording; the timeline slider's value text carries the turn and speaker instead.
- **Fallbacks:** no `speechSynthesis` -> "This browser cannot play the recording"; no English voice listed ->
  "No English voice found on this device" with "Try playing anyway". Both offer "Read the transcript instead", which
  shows the transcript inside the card. In exam mode the transcript has "I have finished reading", which fires
  `onEnded`, so a flow that waits for the end still completes.
- Speech stops on unmount (`session.destroy()`) and on a **path** change while mounted (`/listening/a` -> `/b`).
  Search-param changes on the same screen (`?q=5`, a tab) do not stop it, so a screen can keep its own state in
  the URL while the exam recording plays. The same rule applies to `useSpeak` and to a live `VoiceRecorder` take.
- An empty script (and no scenario) shows "No recording here yet" instead of controls.

```tsx
const player = useRef<ScriptPlayerHandle>(null);
const [turn, setTurn] = useState<number | null>(null);
<ScriptPlayer ref={player} scenario={set.scenario} speakers={set.speakers} script={set.script} mode="practice" onTurn={setTurn} />
<TranscriptView scenario={set.scenario} speakers={set.speakers} script={set.script} activeTurn={turn}
                onPlayFrom={(i) => player.current?.playFrom(i)} />

// exam
<ScriptPlayer scenario={set.scenario} speakers={set.speakers} script={set.script} mode="exam"
              onEnded={() => setListeningDone(true)} onFallback={(why) => setMode(`transcript-${why}`)} />
```

### `<TranscriptView>`

```ts
<TranscriptView speakers script scenario? activeTurn?={number | null} highlightQuote?={string | null}
                onPlayFrom?={(index) => void} hideLegend? className? />
```

Chat-like rows: avatar disc (initial, speaker colour), name and role, speech bubble; consecutive turns by the same
speaker are grouped under one name. `activeTurn` lights its bubble ("Now") and is followed **only inside a scrolling
container** (wrap it in `max-h-[..] overflow-y-auto`): the page itself never jumps under the learner.
`highlightQuote` marks a question's `evidence` (tolerant of case, curly quotes, dashes, spacing and, as a second pass,
punctuation) and scrolls it into view; checked against the whole bank (`content.test.ts`). `onPlayFrom` adds a small
play button at the end of each bubble (index -1 = the introduction); each is named for screen readers ("Play from
turn 3, Amara"), the tooltip says "Play from here". Speaker roles wrap under the name on narrow screens rather than
being cut off. A scrolling wrapper should be keyboard-focusable (`tabIndex={0} role="group" aria-label=...`), as the
player's own transcript fallback is (it also adds a bottom fade).

```tsx
// review mode: "Show me where" for question n
<TranscriptView speakers={set.speakers} script={set.script} highlightQuote={item.evidence} />
```

### `<SpeakButton>` and `useSpeak()`

```ts
<SpeakButton text accent?={Accent} size?="sm|md|lg" label? rate? variant?="soft|solid|ghost" hideWhenUnsupported? />
useSpeak(): { speak(text, { accent?, gender?, rate?, onEnd? }?): Promise<SpeakOutcome>; stop(); speaking; supported;
              error: TtsError | null }
```

Press to speak, press again to stop; pulses while speaking. Defaults to the learner's accent and speed. Where speech
is unsupported the button stays visible but inert with the tooltip "Read aloud is not available in this browser"
(or renders nothing with `hideWhenUnsupported`); after a failed attempt the tooltip shows the engine's friendly
message. Default label: "Listen to “word”" for short text, "Listen" for a sentence. `useSpeak` stops on unmount and
route change; call `speak` straight from the click (iOS).

```tsx
<SpeakButton text={item.term} />
<SpeakButton text={item.example} size="sm" variant="ghost" label="Listen to the example" />
const { speak, speaking } = useSpeak();  <Button onClick={() => speak(card.term, { accent: 'american' })}>Hear it</Button>
```

### `<VoiceRecorder>`

```ts
<VoiceRecorder maxSeconds minSeconds?={number} onRecorded={(r: VoiceRecording) => void} autoTranscribe? prompt?={ReactNode} />
interface VoiceRecording { url?: string; seconds: number; transcript?: string; blob?: Blob; activity?: ActivityStats | null }
```

- States: idle -> asking for permission (Cancel; the dial stays focused, `aria-disabled` and `aria-busy`, so keyboard
  users do not lose their place) -> recording (live level halo, time ring with the target zone from
  `minSeconds` as an outer green rail, red dot timer, auto-stop at `maxSeconds`) -> take to review (styled native
  `<audio>`, length from the recorder's clock since WebM has no duration, "What we heard", Record again / Keep this
  take) -> kept ("Saved").
- `onRecorded` fires on **Keep** (not on every stop), and on finishing "practise without recording" (no `url`).
- Live transcript only where the browser can transcribe while recording (`canRecogniseWhileRecording`); otherwise a
  short note says why. The final words are collected after stop (with a 2.5 s guard).
- Errors (typed from `createRecorder`): permission denied, no microphone, microphone busy, blocked in an embedding
  page, insecure page, unsupported, unknown. Each has a title, plain-words body, a hint (an embedded page gets
  "Open Cloud Nine in its own browser tab"), "Try again" where the learner can fix it, and always **"Practise without
  recording"**: a stopwatch on the turn ring with the same hard stop. An impossible recorder (unsupported, blocked)
  shows its error at once, before any tap.
- Rapid taps are safe: a prompt that answers after the learner cancelled (or started again) is released and
  ignored, so it can never knock a newer, live take back to idle.
- Clean-up: an `AbortController` cancels a pending permission prompt or a live recorder on unmount / route change;
  the recogniser is aborted; discarded takes' object URLs are revoked at once. **The kept take's URL stays valid while
  the VoiceRecorder is mounted** and is revoked on unmount or when another take is kept: keep the recorder mounted
  while you play the take elsewhere, or copy `blob` if you need it longer.

```tsx
const [take, setTake] = useState<VoiceRecording | null>(null);
<VoiceRecorder maxSeconds={120} minSeconds={60} autoTranscribe prompt={card.title} onRecorded={setTake} />
{take ? <SpeechReport transcript={take.transcript} seconds={take.seconds} target={2} activity={take.activity} /> : null}
```

### `<SpeechReport>`

```ts
<SpeechReport transcript?={string | null} seconds target?={1 | 2 | 3} activity?={ActivityStats | null}
              title? allowTyping?={true} className? />
```

Time against the part's target (`scoreTimings`), a pace dial 60 to 200 wpm with the 110 to 160 comfortable zone
(hidden when `seconds` is 0 or the sample is too short), vocabulary variety (MATTR ring), fillers (count, rate per 100
words on a 0 to 10 bar, chips), linking words by group with "try ..." suggestions for unused groups, words leaned on,
the transcript with fillers / linkers / repeats marked (colour plus underline style plus a key), and two to four tips.
Badge "Not a band score" always. With no transcript: time, pauses from `activity` (time with voice, pauses a
minute, longest pause), and "Or type what you said" to analyse a typed answer ("Edit my answer" brings the draft
back). Top tiles lay out in threes or pairs so none is left alone on a row.

### `<PrepTimer>` and `<SpeakingTurnTimer>`

```ts
<PrepTimer seconds onDone={(notes: string) => void} autoStart?={true} defaultNotes? onNotesChange? children? />
<SpeakingTurnTimer minSeconds maxSeconds seconds?={number} autoStart? onMax? size?={200} hideMessage? />
```

`PrepTimer`: countdown ring (amber in the last 10 s), soft ticks for the last five seconds (`play('tick')`), "I am
ready" to finish early (the clock stops with it, so no ticks sound while the learner talks), a notes pad that nudges
towards keywords ("Try keywords, not full sentences"), word count.
`children` sit above the notes (put the cue card there). `onDone` fires once with the notes.

`SpeakingTurnTimer`: ring from 0 to `maxSeconds`, target zone as a green outer rail from `minSeconds`, centre label
"Warming up" / "In the zone" / "Time is up" with an icon, and a line of advice ("0:15 more to reach one minute.").
Controlled with `seconds` (no buttons), otherwise its own clock with Start / Pause / Reset that stops at the max.

```tsx
<PrepTimer seconds={60} onDone={(notes) => { setNotes(notes); setStage('talk'); }}><CueCard card={card} /></PrepTimer>
<SpeakingTurnTimer minSeconds={60} maxSeconds={120} />
```

## Notes for other modules

- **Listening feature:** do not gate answering on `onEnded` alone in exam mode if you show the transcript fallback;
  `onFallback` tells you the learner is reading instead (record it in `mode` / `detail` if useful). The player's
  `title` defaults to "Recording"; pass the set's title on practice screens.
- **Speaking feature:** `VoiceRecorder` + `SpeechReport` + `PrepTimer` compose the Part 2 flow (see the gallery's
  "Speaking turn" section). Record the attempt with `band` from `SelfAssess` as usual; the report's numbers are
  practice indicators only.
- **Vocabulary / pronunciation:** use `SpeakButton` on every term and example; it is cheap (one shared engine).
- **Mock tests:** use `mode="exam"` and do not render `TranscriptView` until the section is submitted.
- Colours: speakers use the skill scopes (listening violet, vocabulary blue, reading green, writing amber, games,
  guide) as a categorical set, always paired with the speaker's name and initial. The player, recorder and buttons
  otherwise inherit the surrounding `Page skill`.
- `audio.css` (in this folder) holds the equaliser keyframes, the level halo and the native `<audio>` skin; it uses
  tokens only and the global reduced-motion switch freezes the equaliser on a resting shape.
- Real-device checks still worth doing (not automatable here): iOS Safari first tap and silent switch, Android voice
  quality and pause, Edge's late online voices arriving before playback, recording inside the sandboxed iframe
  (needs `allow="microphone"`).

## Review changes (staff review)

Behaviour a feature team might notice, all covered by tests:

- Route-change stop is keyed on the path only (was path + search).
- `ScriptPlayer` compares `speakers` / `script` by content; new content resets the gate, transcript and "finished
  reading"; `stop()` returns exam mode to its gate.
- `VoiceRecorder` ignores stale permission answers (cancel, then record again before the first prompt settled used
  to leave the microphone recording behind an idle screen). A take that finishes after the screen moved on is
  released at once.
- The level halo no longer shows while idle (an unlayered CSS rule beat Tailwind's `opacity-0`; it is now keyed on
  `data-live`).
- `PrepTimer` stops its clock on "I am ready".
- `ScriptPlayer` header: long titles wrap to two lines instead of one truncated word, and on cards narrower than
  24rem the "Sound check" button shows its icon only (tooltip and accessible name kept), so the turn count fits too.
- Accessibility: distinct "Play from turn N, Name" labels, the record dial keeps focus while busy, no live region on
  the now-speaking card, keyboard-focusable scroll boxes.
- Layout: voice label on its own line in the now-speaking card, roles wrap in the transcript, speaker timelines over
  60 segments drop the minimum sliver width so they cannot overflow a phone card, empty-script state.

## Known gaps

- Headless Chromium has the speech API but no voices and no microphone, so the live player and recorder were seen
  in their fallback paths (both screenshotted); the playing states are verified by unit tests and the state gallery.
- The pace dial and timers are drawn from transcript and clock data only; there is no pronunciation scoring (by
  design, docs/research/speaking.md 10.3).
- The take preview in the state gallery uses a generated silent WAV, so the native player shows a real duration
  there; real Chrome WebM takes show `0:00` in the native control (the card shows the true length beside it).
- `VoiceRecorder` without `minSeconds` draws no target zone on the dial, while "Practise without recording" falls
  back to half of `maxSeconds` as its target: pass `minSeconds` for a consistent zone.
