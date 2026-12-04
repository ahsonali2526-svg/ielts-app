# Speech handoff: TTS, recording, recognition, fluency (`src/lib/speech/**`)

No UI lives here. This module is the reliable layer under `@/engine/audio` (ScriptPlayer, VoiceRecorder, useSpeak)
and the speaking feature. Import everything from **`@/lib/speech`**. (`@/lib/speech/tts` also works for the TTS,
voice and text helpers.)

**Contract: nothing throws, everything settles.** On a browser without speech, a recorder or a recogniser, each
entry point resolves with a typed result that carries a friendly `message` (British spelling, ready to show).
Every browser API is feature-detected and wrapped in try/catch, so it is safe in sandboxed iframes, Android WebView,
Firefox and headless Chrome (which has the API but zero voices).

| File | What |
|---|---|
| `tts.ts` | `speak`, `ScriptSession`, `estimateScriptSeconds`, `stopSpeaking`, `primeTts`, `isTtsSupported` (+ re-exports below) |
| `voices.ts` | `loadVoices`, `pickVoice`, `assignVoices`, `describeVoice`, voice gender / accent / quality detection |
| `text.ts` | `normaliseForSpeech`, `estimateSeconds`, `chunkText` |
| `recorder.ts` | `createRecorder` (getUserMedia + MediaRecorder + AnalyserNode level meter) |
| `recognition.ts` | `createRecognizer` (optional live transcript) |
| `fluency.ts` | `analyseSpeech`, `annotateTranscript`, `scoreTimings`, `analyseActivity` (pure) |
| `support.ts` | `getSpeechSupport()`: one synchronous capability summary |
| `index.ts` | the barrel (explicit named exports) |
| `env.ts`, `testing.ts` | internal helpers and test doubles (not exported) |

Tests: 288 unit tests in 7 files (`npx vitest run src/lib/speech`), with fake `speechSynthesis`,
`SpeechSynthesisUtterance`, `MediaRecorder`, `getUserMedia`, `AudioContext` and `SpeechRecognition` in `testing.ts`
(feel free to import those doubles in your own tests: `import { installSpeech, installMedia } from '@/lib/speech/testing'`).
The fake engine can behave like Chrome or Safari (`synth.cancelReports = 'end'`), drop utterances (`'silent'`), lose
`end` (`'no-end'`) or skip `start` (`'no-start'`).

---

## 1. Rules for UI built on top (please read)

1. **Start speech and recording inside a tap or click handler.** iOS only lets a page speak after it has spoken
   during a user gesture, and the microphone prompt needs one. If speech starts later (after a countdown, an
   `await`), call `primeTts()` in the handler first.
2. **Always clean up on unmount**: `session.destroy()`, `handle.cancel()`, `recorder.cancel()` (if not stopped),
   `recognizer.abort()`, `releaseRecording(take)`. Pass an `AbortSignal` to `createRecorder` and abort it in the
   cleanup: the screen can close while the permission prompt is still open, before you have a recorder to cancel.
   On `pagehide` one-off speech is cancelled and a playing `ScriptSession` is paused (it shows "paused" if the page
   comes back from the back-forward cache).
3. **One speaker at a time.** A new `speak()` stops the previous one; a `speak()` while a `ScriptSession` plays
   *pauses* the session (it can resume). `stopSpeaking()` silences everything (call it on route change).
4. **Voices can be missing.** `loadVoices()` may resolve `[]` (headless, some Linux, WebView). Playback then uses the
   browser default or reports `no-audio`; always keep the transcript available as the fallback.
5. **Show which accent is actually playing**: en-CA and en-NZ voices are rare, so `pickVoice` falls back
   (en-NZ to en-AU to en-GB, en-CA to en-US). `describeVoice(voice).accent` tells you what you got.
6. **Recognition is an extra, never a requirement.** Firefox Android has none, Chrome's needs a connection, and
   phones cannot share the microphone between the recogniser and a recording: check
   `canRecogniseWhileRecording()` (or `getSpeechSupport().recogniseWhileRecording`) before running both.
7. **Fluency numbers are practice indicators, not band scores.** Label them that way (docs/research/speaking.md
   10.3). Hide pace when `seconds` is 0, hide everything "range"-like when `analysis.reliable` is false, and hide
   sentence stats when `analysis.punctuated` is false (recogniser output has no punctuation).
8. Map settings like this: `rate: settings.ttsRate`, `accent: settings.ttsAccent === 'auto' ? undefined : settings.ttsAccent`.

---

## 2. Text-to-speech

### `speak(text, options?) => SpeakHandle`

```ts
speak(text: string, options?: {
  voice?: SpeechSynthesisVoice | null; lang?: string /* default 'en-GB' when no voice */;
  rate?: number /* 0.5..2 */; pitch?: number /* 0..2 */; volume?: number /* 0..1 */;
  raw?: boolean /* skip normaliseForSpeech */;
  onBoundary?(b: { charIndex; charLength; chunkIndex; chunkCount; progress /* 0..1 */ }): void; // local voices only
  onStart?(): void; onEnd?(outcome: SpeakOutcome): void /* always exactly once */; onError?(e: TtsError): void;
}): { cancel(): void; done: Promise<SpeakOutcome> }      // SpeakOutcome = 'ended' | 'cancelled' | 'error' | 'unsupported'
```

Splits long text into sentence-sized chunks (at most 180 characters, fewer at slow rates; never mid-word or inside
a spelled-out name) to dodge Chrome's ~15 s cut-off. A watchdog per chunk recovers when `end` never fires, a start
watchdog retries a silently dropped utterance once on the default voice (asking for the same accent), remote Google
voices get the pause/resume keep-alive (never on Android), and a frozen background tab is waited out rather than
skipped. A voice that has failed once during the visit is skipped straight away afterwards (by `speak`,
`ScriptSession` and `pickVoice`), so a broken voice costs one pause, not one per sentence. `onStart` fires once, on
the first piece the engine actually starts.

```ts
// Pronunciation button
const onClick = () => {
  handle.current?.cancel();
  handle.current = speak(word, { voice, rate: settings.ttsRate, onEnd: () => setPlaying(false) });
  setPlaying(true);
};
```

### `ScriptSession`: multi-voice listening scripts

```ts
new ScriptSession({
  turns: { speaker: string; text: string }[];            // a ListeningSet's `script` fits as is
  voices?: Record<string, SpeakerVoice>;                  // from assignVoices (includes the 'narrator' entry)
  narrator?: string | null;                               // read before turn 0 (a ListeningSet's `scenario`)
  rate?: number; volume?: number;
  gaps?: Partial<{ sameSpeaker: number; speakerChange: number; afterNarrator: number }>; // ms, DEFAULT_GAPS 220/480/900
  onTurn?(index, turn); onProgress?(0..1); onState?(state); onEnd?(); onError?(e: TtsError);
})
// read-only: state ('idle'|'playing'|'paused'|'ended'), currentTurn (-1 = narrator), turnCount, hasNarrator,
//            rate, progress (0..1 by characters), estimatedSeconds
// controls:  play(), pause(), resume(), stop() (rewinds), seekTo(turnIndex), setRate(rate), destroy()
// events:    session.on('turn' | 'progress' | 'state' | 'end' | 'error', listener) => unsubscribe
```

- Pause is implemented as cancel + resume-from-position (native pause is unreliable; on Android it cancels). Resume
  restarts from the word reached on voices with word events, otherwise from the start of the sentence.
- `setRate` applies mid-sentence on voices with word events, otherwise from the next sentence.
- `end` fires only when the last turn finishes naturally, never from `stop()`.
- Errors pause the session and emit `error` (codes: `unsupported`, `not-allowed`, `no-audio`, `failed`); being
  interrupted by another speaker pauses quietly.

```tsx
// engine/audio ScriptPlayer, in outline
useEffect(() => {
  let session: ScriptSession | null = null;
  let alive = true;
  void loadVoices().then((list) => {
    if (!alive) return;
    const voices = assignVoices(set.speakers, list, settings.ttsAccent === 'auto' ? undefined : settings.ttsAccent);
    session = new ScriptSession({ turns: set.script, voices, narrator: set.scenario, rate: settings.ttsRate,
      onTurn: setTurn, onProgress: setProgress, onState: setState, onEnd: onEnded, onError: (e) => toast(e.message) });
    setSession(session);
  });
  return () => { alive = false; session?.destroy(); };
}, [set.id]);
// <Button onClick={() => session?.play()}>   (inside the click handler, for iOS)
```

### `estimateScriptSeconds(turns, { narrator?, rate?, voices?, gaps? }) => number`

Whole seconds for the full playback (narrator, gaps and per-speaker pace included) without touching the engine.
For list screens: `About ${Math.round(estimateScriptSeconds(set.script, { narrator: set.scenario }) / 60)} min`.

### Other TTS helpers

`isTtsSupported()`, `isSpeaking()`, `stopSpeaking()`, `primeTts()`, `createScriptSession(options)` (factory form),
`DEFAULT_GAPS`.

---

## 3. Voices

```ts
loadVoices(opts?: { timeoutMs?: number /* 2500 */; allLanguages?: boolean; refresh?: boolean }): Promise<SpeechSynthesisVoice[]>
getVoicesNow(): SpeechSynthesisVoice[]                       // no waiting
onVoicesChanged(listener: (voices) => void): () => void      // Edge adds online voices late

pickVoice(voices, { accent?: Accent; gender?: 'female' | 'male'; avoid?: string[]; online?: boolean }): SpeechSynthesisVoice | null
assignVoices(speakers: { id; gender?; accent? }[], voices, preferredAccent?: Accent): Record<string, SpeakerVoice>
//   SpeakerVoice = { voice: SpeechSynthesisVoice | null; pitch: number; rate: number /* multiplier */; shared: boolean }
//   The result has an extra NARRATOR ('narrator') key.
describeVoice(voice): { label; accent: Accent | null; lang /* 'en-GB' */; gender; quality: 'natural'|'good'|'basic'|'poor'; offline }
voiceAccent(voice), voiceGender(voice), voiceIdentity(voice)
```

- English only by default; voices load late and `voiceschanged` may never fire, so `loadVoices` listens, polls and
  times out. An empty answer is not cached (a later call retries).
- `pickVoice` puts **gender first** (questions say "the man"), then accent by lang tag with sensible fallbacks, then
  quality: Natural / Neural > Premium > Siri > Enhanced > Microsoft > ordinary local > Google network voices. It
  never picks Apple's joke voices (Bad News, Zarvox ...) or Eloquence / eSpeak unless nothing else exists, skips
  remote voices when offline, and steers away from a voice that has failed during this visit.
- Gender is read from names across vendors ("Google UK English Female", Microsoft Sonia / Libby / Ryan / Thomas,
  Apple Daniel / Karen / Moira / Samantha, Android codes like `en-gb-x-rjs-local`).
- `assignVoices` gives each speaker a **distinct voice** where possible (most confident match first, so the speaker
  with an exact voice is never robbed). When voices must be shared, each extra speaker gets a different pitch and
  pace (and a man on an unnamed, probably female, Android voice is pitched lower).

---

## 4. Text preparation

```ts
normaliseForSpeech(text): string
//  "H-A-R-T-L-E-Y" -> "H, A, R, T, L, E, Y"     "Y-A-double R-O-W" -> "Y, A, double R, O, W"
//  "P-E-N-H-A, double L, O-W" -> "P, E, N, H, A, double L, O, W"   (a short group that carries a spelling on)
//  "letters A-E" / "paragraphs B-G" / "the A-Z" -> "A to E" ...     "2-3 days", "6:30-8:30", "10–12" -> "... to ..."
//  "9.30 a.m." -> "9:30 a.m."   "Well..." -> "Well,"   "&" -> "and"   "30°C" -> "30 degrees Celsius"
//  markdown, [stage directions], emoji, tags removed
//  "£12.50", "Dr", "e.g.", "a.m.", scores ("3-1"), phone numbers and dates with hyphens are left natural
estimateSeconds(text, rate = 1): number       // about 165 wpm at rate 1, with time for full stops and commas
chunkText(text, maxChars = MAX_CHUNK_CHARS): string[]
```

`speak` and `ScriptSession` normalise for you (pass `raw: true` to `speak` to skip it). Every spelling in the
current listening bank (26 sets, 828 turns) was checked through it: each letter is now spoken on its own.

---

## 5. Recording

```ts
createRecorder({ maxSeconds: number; onLevel?(0..1); onTick?(seconds); onStop?(take: Recording); signal?: AbortSignal }): Promise<RecorderResult>
// RecorderResult = { ok: true; recorder: Recorder } | { ok: false; error: { code; message; embedded } }
// codes: 'unsupported' | 'insecure-context' | 'blocked-by-policy' | 'permission-denied' | 'no-microphone' | 'microphone-busy'
//        | 'cancelled' (you aborted `signal`: show nothing) | 'unknown'
// Recorder: { state: 'ready'|'recording'|'stopped'|'cancelled'; mimeType; seconds; start(): boolean; stop(): Promise<Recording>; cancel(); getLevel() }
// Recording: { blob; url; seconds; mimeType; activity: ActivityStats | null }
recorderProblem(): RecorderError | null     isRecorderSupported()     queryMicPermission(): Promise<'granted'|'denied'|'prompt'|'unknown'>
pickMimeType(): string                      releaseRecording(take)
```

```tsx
const abortRef = useRef<AbortController | null>(null);
useEffect(() => () => abortRef.current?.abort(), []);   // unmount: cancels a pending prompt OR a live recorder

const onRecord = async () => {                          // a click handler
  abortRef.current?.abort();
  const controller = (abortRef.current = new AbortController());
  const result = await createRecorder({ maxSeconds: 120, onLevel: setLevel, onTick: setSeconds, onStop: setTake, signal: controller.signal });
  if (!result.ok) {
    if (result.error.code !== 'cancelled') setError(result.error.message);   // e.g. "Open the app in its own tab to record."
    return;
  }
  recorderRef.current = result.recorder;
  if (!result.recorder.start()) setError('The microphone could not start. Please try again.');
};
// stop button: const take = await recorderRef.current.stop();   <audio src={take.url}>, show take.seconds
// discarding a take, and on unmount: releaseRecording(take)
```

- The level meter runs from creation (before `start()`), so a "check your microphone" step works. The context is
  resumed as soon as the microphone opens; Safari and sandboxed iframes may keep it silent until `start()`.
- The time limit has its own timer, so it lands on time even if the learner switches tab.
- Format: `audio/webm;codecs=opus` (Chrome), `audio/mp4` (Safari), `audio/ogg;codecs=opus` (Firefox), or the
  browser's own choice. 64 kbps, 1 s timeslice (a crash loses at most a second).
- Chrome's WebM has no duration (`<audio>.duration` is Infinity): **show `take.seconds`**.
- Tracks are always stopped and the AudioContext closed (stop, cancel, time limit, unplugged mic, error).
- `onStop` fires for `stop()`, the time limit and an unplugged microphone, never after `cancel()`.
- `take.activity` gives pause statistics from the input level alone (works offline, no transcript), see 7. It is
  `null` without Web Audio, and also when the tab spent part of the take in the background (the browser then
  samples too rarely to measure pauses): hide the pause tiles rather than showing zeros.

---

## 6. Speech recognition (optional)

```ts
createRecognizer({ lang = 'en-GB', interim = true, onResult?({ final, interim, segments }), onError?(e), onEnd?(result) }): Recognizer
// Recognizer: { supported; listening; transcript; start(): boolean; stop(); abort(); reset() }
// error codes: 'unsupported' | 'permission-denied' | 'no-microphone' | 'network' | 'language-not-supported' | 'unavailable'
isRecognitionSupported()    canRecogniseWhileRecording()
```

- Continuous across the engine's silence time-outs: it reopens itself until `stop()`, so thinking pauses never end
  the transcript. A service that fails instantly is retried with back-off and then reported as `unavailable`.
- On Android it chains one-shot sessions (continuous mode repeats itself there) and drops growing duplicates.
- `stop()` waits for the last words, then `onEnd` fires once (with a guard for engines that never end).
- `reset()` clears the transcript for a new answer and works mid-session too ("Start again" while listening):
  words heard before the reset never come back, even though the engine keeps re-sending its whole result list.

```ts
const recognizer = createRecognizer({ onResult: ({ final, interim }) => setLive(`${final} ${interim}`) });
if (support.recogniseWhileRecording) recognizer.start();      // in the same click as recorder.start()
// later: recognizer.stop(); const analysis = analyseSpeech(recognizer.transcript, take.seconds);
```

---

## 7. Fluency analysis (pure)

```ts
analyseSpeech(transcript: string, seconds: number): SpeechAnalysis
// { words, wpm, seconds, fillers: { word, count, kind: 'sound'|'phrase' }[], fillerCount, fillerRate /* per 100 words */,
//   uniqueWords, lexicalDiversity /* MATTR, 50-word window, 0..1 */, longestWordRun, repeatedWords: { word, count }[],
//   repetitionCount, sentenceCount, avgSentenceLength, punctuated, linkers: LinkerUse[] /* all 7 groups, in order */,
//   linkerVariety, formalLinkers, topWords, paceVerdict: 'too slow'|'good'|'too fast', paceZone, reliable, tips: string[] /* 2-4 */ }
annotateTranscript(transcript): { text; kind: 'text'|'filler'|'repeat'|'linker'; group? }[]   // joined = the transcript
scoreTimings(seconds, part: 1 | 2 | 3 = 2): { part; seconds; verdict: 'too short'|'a bit short'|'on target'|'too long';
                                             target: { min; max }; metMinimum; ratio /* 0..1 */; shortBy; message }
analyseActivity(levels: number[], intervalMs): { totalSeconds; speakingSeconds; phonationRatio; pauses; pausesPerMinute;
                                                 longPauses; longestPause; verdict: 'no speech'|'very hesitant'|'hesitant'|'flowing' }
mattr(words, window = 50)   paceVerdict(wpm)   paceZone(wpm)   countSpokenWords(text)
PACE = { slow: 90, min: 110, max: 160, veryFast: 180 }   TIMING_TARGETS   LINKER_GROUPS   LINKER_ORDER   MATTR_WINDOW   MIN_PAUSE_MS
```

- Thresholds are from docs/research/speaking.md 8.2 (110-160 wpm comfort zone, ~3 fillers per 100 words, MATTR,
  250 ms pauses, phonation ratio bands) and 1.2 (Part 2: at least 1 minute, aim for 90-120 s, the examiner stops
  you at 2). They live in one place at the top of `fluency.ts` for tuning.
- Conservative by design (no false accusations): "like", "you know", "I mean", "kind of" count as fillers only in
  filler positions; "so" counts as a linker only when it joins clauses (not "so good", "I think so"); ordinals and
  time phrases ("the first time", "next week") are not sequencing.
- Linker groups: adding, contrasting, giving examples, sequencing, reasons and results, opinion, hedging. Each group
  carries natural spoken `suggestions` for a "try these" chip row; essay connectors ("moreover") get a spoken swap.
- `annotateTranscript` uses the same rules as the counts, so a highlighted transcript always agrees with the numbers.
  A stumbled linker ("but but the food") is one linker use plus one repetition, never two uses.
- `scoreTimings` never throws: a `part` it does not know (for example parsed from a route) is treated as Part 2.

```tsx
const a = analyseSpeech(transcript, take.seconds);
const t = scoreTimings(take.seconds, 2);
// Stat tiles: a.wpm (paceVerdict), a.fillerRate, Math.round(a.lexicalDiversity * 100) + '%', a.linkerVariety
// Ring: t.ratio with t.message.  Tips: a.tips.  Highlighted transcript:
annotateTranscript(transcript).map((s, i) => <span key={i} className={s.kind === 'filler' ? 'bg-warn-soft' : s.kind === 'linker' ? 'bg-good-soft' : s.kind === 'repeat' ? 'bg-info-soft' : undefined}>{s.text}</span>);
```

Common slips in a transcript: `SpeechReport` (`src/engine/audio`) also runs the writing engine's
`findLanguageErrors(text, { spoken: true })` and shows a "Things to say differently" tile with `SentenceChecks
mode="speech"` (each slip, what to say instead and why). Spoken mode skips spelling, capital and register rules and
shows long unpunctuated stretches as a window of words around the slip. With a live transcript the tile notes that the
phone's transcription can mishear words. See docs/handoff/writing.md, findLanguageErrors.

---

## 8. Capability summary

```ts
getSpeechSupport(): { tts; recorder; recorderProblem: RecorderError | null; recognition; recogniseWhileRecording; embedded; online }
```

Synchronous, asks for no permission. Use it to choose a layout up front (hide the live-transcript switch, show the
recorder's problem message, suggest opening the app in its own tab when `embedded`).

---

## Notes for other modules

- **Changes in the staff review** (all additive, nothing renamed): `RecorderErrorCode` gained `'cancelled'` (add it
  to any exhaustive `Record<RecorderErrorCode, ...>` you keep), `RecorderOptions.signal`, `Recorder.start()` now
  returns a boolean, and `normaliseForSpeech` now says two-part ranges ("A-E", "2-3", "6:30-8:30") as "... to ...".
- **No gallery route**: this module is UI-free and owns no route. The visual layer (ScriptPlayer, VoiceRecorder,
  meters) belongs to `engine/audio`, whose `/kit`-style demo is the place to see it working.
- **No new dependencies** were added.
- Real-device checks still worth doing (cannot be automated here): iOS Safari voice list and the silent switch,
  Edge's online voices arriving late, Android pause behaviour, and recognition inside the sandboxed iframe (it needs
  `allow="microphone"`; without it the recorder reports `blocked-by-policy` and recognition `permission-denied`).
