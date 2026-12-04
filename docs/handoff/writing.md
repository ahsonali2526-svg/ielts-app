# Writing engine handoff (`src/engine/writing/**`)

The shared writing engine behind the Writing feature, Mock tests and (for self-marking) Speaking. Everything is offline
and honest: the analyser measures and spots patterns, it **never awards a band**, and the UI says so.

Import from the barrel only: `import { WritingEditor, analyzeWriting, ... } from '@/engine/writing'`.
Gallery: **`/#/dev/writing`** (real tasks from the manifest; add `?s=practice | checks | model | samples | compare |
assess` for one section and `?task=task1 | letter | task2`). Screenshots: `/tmp/c9-shots/writing/final-*` and `review/v2-*` (the most recent, taken after the last visual change).

## What there is

| Export | What it does |
|---|---|
| `WritingEditor` | Distraction-free answer box: auto-grow, live word count + ring to the minimum, paragraph count, optional countdown (start / pause / reset, warning toast and tick at 5 minutes left, starts itself on the first keystroke), autosaved drafts with restore, copy, clear (kit confirm dialog), exam mode, keyboard-safe sticky footer |
| `analyzeWriting(text, task, options?)` | Pure, 3-4 ms per essay. Counts, structure, linkers, register, stock phrases, spelling, word forms, position / overview / purpose signals, common grammar and word-choice slips (`languageErrors`), a per-criterion checklist and up to six prioritised suggestions |
| `WritingFeedback` | The analysis as cards: key numbers + sentence-rhythm sparkline, "What to try next", "Going well", "Sentences to check", one pass / warn / info checklist per criterion, chips (style signals, linkers by function, repeated words, words worth a second look) |
| `SelfAssess` | Guided self-marking for Writing (Task 1, letter, Task 2) and Speaking: descriptor rows for bands 5-9 (+ "below 5"), 3-4 yes/no honesty checks that suggest a lower band, result with a radar chart |
| `ModelAnswer` | Typeset answer with paragraph numbers, tappable highlights that open a note under their paragraph, legend, word count, "Highlights" switch, vocabulary list. Also renders band-sample annotations (strength / weakness tones with fixes) |
| `CompareWithModel` | Yours beside the model (stacked on phones): word counts, paragraph structure on one shared scale, numbers, plain-English differences, both texts |
| `PromptCard` | The rubric as candidates see it: Task 1 with `ChartView` visuals, letters with three bullets and the "Dear ..." line, Task 2 questions. Keeps line breaks; `- ` lines become bullets |
| `findLanguageErrors`, `groupErrorsBySentence`, `SentenceChecks`, `LANGUAGE_RULES` | Offline common-slips checker (130 data rules: "discuss about", "people is", "more easier", "since five years" ...) and its card. Used by `analyzeWriting` and by `SpeechReport` for transcripts |
| `findPhraseRanges`, `segmentText`, `paragraphSpans`, `splitSentences`, `mattr` | Text helpers. `findPhraseRanges` matches exactly like the content validator (`normalizeForSearch`), so every validated highlight / annotation is found |
| `criteriaFor`, `selfAssessBand`, `honestyCap`, `writingCriterionLabel`, `writingCriterionCode` | Criteria data and maths (descriptors from `facts.json`, built-in fallback) |
| `MIN_WORDS`, `TASK_MINUTES`, `LONG_WORDS`, `LONG_SENTENCE` | 150 / 150 / 250 words, 20 / 20 / 40 minutes, our "long" thresholds (220 / 220 / 350 words, 35-word sentences) |
| `compareInsights`, `copyText`, `PromptText` | Small extras used by the components |

## Public API

### WritingEditor

```ts
<WritingEditor
  value: string
  onChange: (text: string) => void
  minWords: number                 // MIN_WORDS[task]: 150 or 250 (0 or less is treated as 1)
  targetMinutes?: number           // adds the countdown; changing it restarts the countdown
  storageKey?: string              // useProgress.saveDraft key, e.g. `writing/${id}`
  placeholder?: string             // default "Start writing here…"
  examMode?: boolean               // spellcheck / autocorrect / autocapitalise off, like the computer test
  onTimeUp?: () => void            // once, when the countdown ends
  readOnly?: boolean  label?: string  autoFocus?: boolean  className?: string
/>
```

```tsx
const [text, setText] = useState('');
<WritingEditor key={task.id} value={text} onChange={setText} minWords={MIN_WORDS.task2}
  targetMinutes={TASK_MINUTES.task2} storageKey={`writing/${task.id}`} />
```

- **Give the editor a `key` per task** (as above). A draft is restored only on mount, so reusing one instance for a
  different `storageKey` would carry the old text across.
- Drafts: restored on mount only when `value` starts empty; saved 0.7 s after typing stops, on `pagehide` /
  hidden tab and on unmount. Clearing deletes the draft (`saveDraft(key, '')`). Use the content id as the key so the
  dashboard "Continue" rail can link back (core's convention).
- Practice mode has a Spellcheck switch (off by default); exam mode hides it and says so.
- The footer sticks to the bottom of the screen while typing. It sits above the on-screen keyboard (VisualViewport)
  and above any fixed bottom tab bar, which it measures, so no shell variable is needed.
- Screen readers: the word count is read when the box gets focus (`aria-describedby`). Only milestones are announced
  ("Your saved draft is back", "Minimum reached: 252 words"), never every keystroke or every autosave.

### analyzeWriting

```ts
analyzeWriting(text: string, task: 'task1' | 'task2' | 'letter', options?: {
  prompt?: string;                                  // enables "copied from the question"
  tone?: 'formal' | 'semi-formal' | 'informal';     // letters: expected register (else read from the greeting)
  essayType?: string;                               // Task 2: problem-solution / two-part need no opinion
}): WritingAnalysis
```

Main fields (see `types.ts` for all): `words`, `minWords`, `length { status: 'empty'|'tiny'|'short'|'near'|'good'|'long', missing }`,
`paragraphs`, `paragraphWords[]`, `sentences`, `sentenceLengths[]`, `avgSentenceLength`, `longSentences[]` (> 35 words),
`shortParagraphs[]`, `lexical { mattr, level, uniqueWords, repeated[] }`, `linkers { total, distinct, byFunction[], overused[],
initialShare, initialRun, stacking }`, `style { hedges[], hedgeCount, passiveEstimate, complexShare, figures, comparisons,
examples, generalisations }`, `informal[]` (contractions, slang, vague words, exclamation marks, questions, each with
`hurts` for this task and register), `firstPerson`, `overview` (Task 1), `position` + `conclusion` + `genericOpening`
(Task 2), `letter` (greeting, sign-off, register, match, purposeEarly, opensWithName), `cliches[]`, `misspellings[]`,
`wordForms[]` ("informations"), `languageErrors[]` (see findLanguageErrors), `plainWords[]`, `repeatedOpeners[]`, `copied`, `paragraphHint`, `checks[]`
(`{ id, criterion, status: 'pass'|'warn'|'info', label, detail }`), `suggestions[]` (max 6,
`{ id, criterion, priority: 1|2|3, title, detail }`, most urgent first), `strengths[]` (max 4).

```ts
const deferred = useDeferredValue(text);
const analysis = useMemo(() => analyzeWriting(deferred, 'task2', { prompt: task.prompt, essayType: task.essayType }), [deferred, task]);
```

How some detectors decide (so feature copy can match):

- **Linking.** Sentence adverbials ("however", "moreover") are overused at 3 uses; clause joiners ("because",
  "although", ", so", ", yet") at 4. Openings: 50% of sentences (or 4 in a row) opening with a linker is a warning
  ("stacking"); 40% or more is a gentle note ("busy-openings"). "Varied, natural linking" is praised only under 30%.
  Calibrated on the bank: model answers stay under 40%, band 8 samples under 20%, band 5.5-6.5 samples 30-65%.
- **Register.** Quoted speech ('Well done!', "Don't worry") is skipped, so a quoted exclamation is not "informal".
  One question in an essay is a style choice; two or more is a warning.
- **Letters.** The greeting sets the register (or `options.tone` does). Formal + named reader ("Dear Dr Banerjee")
  expects "Yours sincerely"; formal + unnamed ("Dear Sir or Madam") expects "Yours faithfully". Purpose must appear in
  the first two sentences of a formal or semi-formal letter, the first four of an informal one (where congratulations,
  apologies, thanks, news, plans and favours all count). A missing purpose is a priority-3 polish note for friends.

Calibration (kept true by tests, and the bank-wide cases grow with the content): **none of the model answers (198 today) gets
a warning or a "Fix first" suggestion**, every model letter shows its purpose and a matching sign-off, and in every band
sample set the weakest answer gets at least as many suggestions and warnings as the strongest, with lower word variety.
Most model answers get 0-3 polish-level suggestions (examples, echoing the position, a long sentence), which is honest:
they are checks, not marks.

### WritingFeedback

```ts
<WritingFeedback analysis={analysis} task?={'task2'} className? />
```

Under 40 words it shows a friendly "Keep writing" card with Nimbus instead of checks. With no suggestions it says so and
reminds the learner to proofread for what a checker cannot see (articles, plurals, verb endings).

"Sentences to check" (after the suggestions) shows each sentence with a common slip, the words marked in place, then
`found → fix` and a one-line reason. Up to 8 sentences, then a "Show all" button (`aria-expanded`). With none it shows
one quiet line ("No common slips found. This check only knows common mistakes, so read your answer through too."): it
never says the text is error-free. The uncountable plurals stay in the "Worth a second look" chips, as before.

### findLanguageErrors

```ts
findLanguageErrors(text, { spoken?, informal?, wordForms? }?): LanguageError[]
// LanguageError = { id, start, end, found, fix /* '' = leave the words out */, reason, criterion: 'grammar'|'lexical',
//                   sentence: { start, end, text, clippedStart, clippedEnd } }
groupErrorsBySentence(errors): SentenceGroup[]   // { start, end, text, clippedStart, clippedEnd, errors }
<SentenceChecks errors={errors} mode?={'writing' | 'speech'} limit?={8} />
```

- Pure, offline, no dependencies, about 1 ms per essay. Offsets are into the text exactly as given (CRLF included).
- Rules are data in `errors.ts` (`LANGUAGE_RULES`): a regex whose named group `x` marks the words to replace, the fix,
  a short kind reason in British English, the criterion, and an optional guard on the words before the match. Rules run
  one sentence at a time; overlapping hits keep the earlier, then longer, one. Quoted words are masked first, so
  "Never write 'people is'" is not flagged. A fix is capitalised only when it starts a sentence.
- `spoken: true` (transcripts) skips rules that depend on spelling, capitals or punctuation (`written`) and register
  rules (`formal`), and includes uncountable plurals. In sentences over 45 words (unpunctuated speech) the group text
  is a window of about 12 words either side of the slip, shown with an ellipsis.
- `informal: true` (a letter to a friend; `analyzeWriting` sets it from the register) skips formal-register rules.
- `wordForms` (default: same as `spoken`): uncountable plurals ("informations"). Off for writing because the analyser's
  own `wordForms` check already reports them, and spelling stays with `misspellings`.
- **Precision first.** Every rule is tested against every model answer in the bank (Task 1, letters, Task 2, the top
  band sample of each set, Speaking Part 1, cue cards and Part 3, in both spoken and written mode) and must stay
  silent, and against the 200 corrected sentences of the grammar "common mistakes" packs. When a pattern could not be
  made safe it was dropped. On the lower band samples (5.5 to 7) it finds about 30 slips, all real on a hand check; it
  catches about a quarter of the wrong sentences in the mistakes packs.
- `analyzeWriting` adds a grammar check `common-slips` (warn with the count and one example, or an info line that never
  claims the text is clean) and, when there are word-choice slips, a lexical check `word-choice`. No band, as always.
- Adding a rule: put it in the right section of `LANGUAGE_RULES`, then add a hit (with its fix) and a near miss to
  `CASES` in `__tests__/errors.test.ts`; the coverage test fails until you do. Run the bank tests: any model answer it
  fires on is a false alarm to fix (tighten the rule or drop it), never a reason to edit the content.

### SelfAssess

```ts
type SelfAssessKind = 'writing-task1' | 'writing-letter' | 'writing-task2' | 'speaking';
<SelfAssess kind onResult={(r: SelfAssessResult) => ...} initial?={{ task: 6, ... } | previousResult} submitLabel?="Save my band" />
interface SelfAssessResult {
  kind; band: number;                                   // mean of the four, nearest half band (roundHalf)
  criteria: Partial<Record<CriterionId, number>>;       // writing: task coherence lexical grammar; speaking: fluency lexical grammar pronunciation
  details: { id; code; label; band }[];
}
```

```tsx
<SelfAssess kind="writing-task2" onResult={(r) => useProgress.getState().recordAttempt({
  kind: 'writing', refId: task.id, title: task.title, seconds, band: r.band, detail: { words: analysis.words, criteria: r.criteria } })} />
```

**Note for ARCHITECTURE.md readers:** `onResult` receives this object, not a bare number (the brief asked for
`{ band, criteria }`). There is an extra `writing-letter` kind so letters get letter-specific checks.
Descriptors come from `facts.json` `criteria.writing[] / criteria.speaking[]` (`{ id: 'TA'|'TR'|'CC'|'LR'|'GRA'|'FC'|'P', bands: { "5": "..." } }`);
any missing piece falls back to built-in own-words text. Changing `kind` on a mounted instance starts afresh.
Keyboard: the band rows are a radio group (arrows, Home, End); each honesty question is a Yes / No toggle pair.

### ModelAnswer

```ts
<ModelAnswer text highlights?={AnswerHighlight[]} vocabulary?={{ term, meaning }[]} band? title?="Model answer"
             note?={string | null} defaultHighlights?={true} />
interface AnswerHighlight { phrase: string; why: string; tone?: 'model' | 'strength' | 'weakness'; fix?: string }
```

```tsx
<ModelAnswer text={task.modelAnswer} highlights={task.highlights} vocabulary={task.vocabulary} band={task.modelBand} />
// band samples:
<ModelAnswer title="Sample answer" band={s.band} text={s.text}
  highlights={s.annotations.map((a) => ({ phrase: a.quote, why: a.note, tone: a.type, fix: a.fix }))} />
```

Highlights are `<mark role="button">` (Enter / Space open, Escape closes, `aria-expanded`), so long phrases wrap
naturally; closing a note returns focus to its highlight. Short lines (greetings, sign-offs) are not numbered. A phrase
that is not found still shows its note under the answer (even when none is found).

### CompareWithModel

```ts
<CompareWithModel yours model task?="task2" modelBand? yoursLabel? modelLabel? />
compareInsights(yours: WritingAnalysis, model: WritingAnalysis): string[]   // at most four
```

### PromptCard

```ts
<PromptCard task="task1" item={{ title?, prompt, visuals }} />
<PromptCard task="letter" item={{ title?, situation, task, bullets, salutation, tone? }} />
<PromptCard task="task2" item={{ title?, prompt, essayType? }} />
<PromptCard task="letter" prompt={bandSample.prompt} title? />          // a plain prompt string
// all: showTitle? minutes? minWords? examMode? (no chart hover, no tags) footer? className?
```

Content items (`WritingTask1`, `WritingLetter`, `WritingTask2`) can be passed straight in. The standard rubric lines
("Give reasons ...", "Write at least ...") are added only when the prompt does not already contain them. On desktop,
consider `lg:sticky lg:top-6` around a text prompt so it stays in view beside a long answer (the gallery does this; not
for Task 1, whose chart can be taller than the screen).

### findPhraseRanges

```ts
findPhraseRanges(text: string, phrases: readonly string[], { all?: false, dropOverlaps?: true }?): { start, end, phraseIndex }[]
segmentText(text, ranges, from?, to?): { text, start, end, range | null }[]
```

Offsets are in the original text; ranges are sorted; missing phrases are absent (compare `phraseIndex`).

## Notes for other modules

- **Writing feature:** record the attempt once with `kind: 'writing'`, `refId: <content id>`, `detail: { words }` and
  `band` from SelfAssess; `markDone('writing/<id>')` when a model answer is studied. Wrap screens in
  `<Page skill="writing">`; every component here follows the surrounding skill colour.
- **Mock tests:** the real test has ONE 60-minute clock for both tasks. Run your own `useCountdown(3600)` + `TimerPill`
  and render two `WritingEditor`s with `examMode` and **no** `targetMinutes`. Use `PromptCard ... examMode`.
- **Speaking:** `<SelfAssess kind="speaking" onResult={(r) => ... band: r.band ...} />`.
- **Performance:** feed `analyzeWriting` a `useDeferredValue` of the text; it is pure and fast, but there is no need
  to analyse on every keystroke.
- **Content writers:** the bank-wide test fails on purpose when a new model answer trips a warning or a "Fix first"
  suggestion, or a model letter's purpose or sign-off is not recognised. Read the failing check's detail: either the
  answer needs a tweak or a detector does (tell the writing-engine owner).
- The gallery's theme button changes the learner's theme setting (through `useProfile`), so the shell stays in charge
  of `data-theme`.
- No npm dependencies were added. No other module's files were touched.

## Tests

`npx vitest run src/engine/writing`: about 1,040 tests in 5 files (the bank-wide cases grow with the content).
- `text.test.ts`: phrase matching (quotes, dashes, ellipsis, whitespace, overlaps, all occurrences), folding parity
  with `normalizeForSearch`, paragraph and sentence splitting edge cases, MATTR, quotation stripping.
- `analyze.test.ts`: the real band samples (5.5 vs 8 essays and letters, 6.5 linker stacking, 5.5 busy openings),
  **every model answer in the bank** (no warnings, no "Fix first", overview found, letter purpose and sign-off,
  highlights all match), synthetic cases (length, Task 1 opinions and conclusions, position required or not, linker
  overuse for adverbials vs clause joiners, clichés, informal words, quoted speech, misspellings, copying the question,
  long sentences, letters, registers, named formal readers and purpose forms) and the output contract (max six,
  sorted, no band, no em dashes).
- `errors.test.ts`: one hit (with its fix) and one near miss per rule, coverage of every rule, offsets, overlaps,
  quotation masking, spoken and informal modes, transcript windows, reason wording, grouping, **zero hits on every model
  answer and speaking sample in the bank** and on the corrected mistakes sentences, and the `analyzeWriting` checks.
- `criteria.test.ts`: descriptors from facts.json, half-band rounding, honesty caps, labels.
- `components.test.tsx`: editor (counts, ring, exam mode, spellcheck switch, draft restore and autosave, clear with
  confirm, timer start and reset, milestone announcements, zero minimum), feedback, model answer notes, toggle,
  Escape and focus return, unmatched notes, prompt cards (letter, bullets, Task 2 rubric, Task 1 chart),
  self-assessment flow, nudge, keyboard and kind change, compare (including `aria-controls` only pointing at a
  rendered note, and each compare column being a named region).

## Staff review (2026-11-28)

- Contract re-checked against the brief: every export and prop exists. tsc is clean for this folder; 316 tests pass.
- Robustness: `analyzeWriting` was fuzzed with empty, whitespace-only, punctuation-only, emoji, CRLF, unclosed quotes
  and 100k-character inputs for all three tasks: no throws, no NaN or Infinity, each run well under a second.
- Fixed: model-answer highlights set `aria-controls` to a note that was not rendered while closed (now only while
  open); compare columns used `aria-label` on a plain `div` (now a `section`, so it is a named region).
- Rules sweep: no raw palette classes (only `text-white` on coloured fills), no `any`, no `@ts-ignore`, no native
  `alert`/`confirm` (the kit's `useConfirm` is used), no em dashes or "simply"/"just" in UI copy.
- Fresh screenshots could not be taken on review day: the whole app fails to start because
  `src/features/tools/routes.tsx` imports screens that do not exist yet. Re-shoot `/dev/writing` in all four modes once
  that is fixed.

## Known gaps

- Apart from the common slips in `findLanguageErrors` (a short, high-precision list), the checker cannot see grammar
  errors (articles, agreement, tenses) or judge relevance and idea quality; it says so and points learners to SelfAssess. So a band 5.5 answer whose problems are all grammar can get few suggestions
  (one band 5.5 letter in the bank gets none). Passive voice and complex-sentence shares are labelled estimates.
- The common-slips checker misses most errors by design (it catches about a quarter of the mistakes-pack sentences):
  article use, tense choice and word order need a person. Its wording says "to check", never "wrong".
- Word lists (clichés, misspellings, uncountable nouns, purpose phrases) are deliberately short to avoid false alarms.
- Sentences over 35 words are listed as a note; only likely run-ons (over 50 words) are a warning, because strong
  writers use controlled long sentences.
- Quotation stripping needs a space or bracket before the opening quote; a quote containing an apostrophe in straight
  single quotes ('Don't stop') is not recognised as a quote.
- Lexical-variety thresholds are calibrated on the current band samples; revisit when more samples arrive.
- The countdown lives in each editor; pause state is not persisted across reloads (drafts are).
