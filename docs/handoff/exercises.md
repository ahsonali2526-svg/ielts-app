# Exercise engine handoff (`src/engine/exercises/**`)

The bite-sized, game-like practice loop behind Grammar lessons, Vocabulary quizzes and Games. Import everything from
**`@/engine/exercises`** (the barrel). Gallery: **`#/dev/exercises`** (run a real lesson or a generated quiz; every
exercise kind in every state; the summary screen). Linkable states: `?run=grammar&lesson=<id>`,
`?run=vocab&deck=<id>`, `?run=confused|spelling|paraphrase|mistakes`, add `&hearts=3` for hearts.

- Five exercise kinds from `src/content/schema.ts` (`mcq`, `gap`, `order`, `spot`, `match`), one view each, one runner.
- Five pure, seeded generators turn content into exercises: `fromVocab`, `fromConfused`, `fromSpelling`,
  `fromParaphrase`, `fromMistakes`.
- Uses the kit (`Button`, `Feedback`, `ProgressBar`, `ProgressRing`, `Stat`, `askConfirm` ...), art (`Mascot`, `XpGem`,
  `Sparkles`, `EmptyArt`, `SkillArt`), `@/lib/sound` (`play`, `haptic`), `@/lib/speech` (`speak`), `@/lib/random`,
  `@/lib/gamification` (`xpFor`) and the shell's `useChrome`. No new npm dependencies.
- 78 unit tests in 7 files, including a whole-bank test that runs every real lesson exercise and every real pack
  through the engine: `npx vitest run src/engine/exercises/`.

## Quick start

```tsx
import { ExerciseRunner, recordSession } from '@/engine/exercises';

<ExerciseRunner
  exercises={lesson.exercises}
  title={lesson.title}
  skill="grammar"
  onFinish={(r) => recordSession(r, { kind: 'grammar', refId: lesson.id, title: lesson.title })}
  onExit={() => navigate(`/grammar/${lesson.id}`)}
/>
```

The runner is a whole screen: render it instead of your page content (not inside a `Page`). While mounted it hides
the app navigation through `useChrome` (pass `focus={false}` to keep it).

## Public API

### `markExercise(exercise, response): boolean`

```ts
type ExerciseResponse = number /* mcq option, spot segment (-1 = No error) */ | string /* gap */
  | readonly string[] /* order: the tiles as built */ | readonly number[] /* match: right index per left item, -1 = none */;
markExercise(exercise: Exercise, response: ExerciseResponse | null | undefined): boolean
```

| Kind | Right when |
|---|---|
| `mcq` | the option index equals `answer` |
| `gap` | any accepted answer matches (rules below) |
| `order` | the built sentence reads exactly as `tokens.join(' ')` (repeated words are interchangeable) |
| `spot` | the index equals `errorIndex` (`-1` for "No error") |
| `match` | every left item is joined to its partner (two right items with the same text are interchangeable) |

**Gap rules** (`markGap(prompt, answers, response)`):
- Forgiving like `matchesAnswer`: case, punctuation, curly quotes, extra spaces.
- **Strict about articles** (unlike reading answers): "the bit bigger" is not "a bit bigger", "the global warming" is
  not "global warming". This is the strict-article marking the grammar gaps need.
- Contracted and full forms match each other: `'m`=am, `'s`=is/has, `'re`=are, `'ve`=have, `'d`=would/had,
  `'ll`=will, `n't`=" not" (plus won't, can't/cannot, shan't, let's).
- Words retyped from around the gap are ignored: up to four words before it ("I'm doing" for "I ____ a course",
  "sister doesn't eat" for "My sister ____ meat") and up to three after it ("It's going to fall" for "It ____ fall.").

```ts
markExercise(gap, "I'm doing");        // true for "At the moment, I ____ a course" keyed ["am doing", "'m doing"]
markExercise(spot, -1);                // true when errorIndex is -1
```

Helpers for feedback, summaries and logs: `isComplete(exercise, response)` (can "Check" be pressed?),
`answerText(exercise)`, `responseText(exercise, response)`, `promptText(exercise)`, `fillGap(prompt, text)`,
`wrongPairs(matchExercise, response)`, `expansions(text)` (contraction readings).

### `<ExerciseView />`: one exercise

```ts
<ExerciseView
  exercise: Exercise
  state?: 'answering' | 'correct' | 'wrong'     // correct / wrong lock the view and reveal the answer
  onAnswer?: (response: ExerciseResponse | null) => void   // every change; null while incomplete
  onSubmit?: () => void                         // Enter in a gap's field
  defaultResponse?: ExerciseResponse            // e.g. to show a reviewed answer
  seed?: Seed                                   // tile / column shuffle (default: exercise id)
  keyboard?: boolean                            // number keys pick options (default true; false when several share a page)
  autoFocus?: boolean                           // focus the gap field (default true)
  hideInstruction?: boolean
/>
```

```tsx
const [response, setResponse] = useState<ExerciseResponse | null>(null);
const [state, setState] = useState<ExerciseState>('answering');
<ExerciseView exercise={ex} state={state} onAnswer={setResponse} />
<Button disabled={!response} onClick={() => setState(markExercise(ex, response) ? 'correct' : 'wrong')}>Check</Button>
```

What each kind looks like:
- **mcq**: big option cards with key hints (1-5), the chosen option fills the sentence's `____` live (a "think / am
  thinking" option fills two gaps), a big word card with a speaker button for one-word prompts. One column when an
  option is long or the container is narrow (container query), two otherwise.
- **gap**: the sentence with an inline field sized to the answer; the hint as a chip ("Hint: boil"). A hint that lists
  choices without brackets ("a / an / the", "by / until") becomes tappable chips that fill the field.
- **order**: tiles shown exactly as written; tap or drag from the bank to the ruled line, tap (or drag out) to send
  back, drag within the line to reorder. Tiles fly with shared-layout animation; used tiles leave ghosts so the bank
  never jumps. The starting order is seeded and never the correct sentence.
- **spot**: the sentence as tappable parts plus "No error"; after checking, the wrong part is struck through and the
  correction pops in beside it.
- **match**: two columns; tap left then right (either first). A joined pair shares a colour (from the skill scopes)
  and a numbered badge, so colour is never the only signal; tap a joined item to undo it. The right column is
  shuffled and never starts solved. After checking: green pairs, red pairs with "→ the real partner".

### `<ExerciseRunner />`: the practice loop

```ts
<ExerciseRunner
  exercises: readonly Exercise[]
  title?: string                  // under the progress bar and on the summary
  shuffle?: boolean               // seeded by `seed`; a new order on each "Practise again"
  seed?: Seed
  lives?: number                  // hearts; running out offers a refill, never a dead end
  review?: boolean                // wrong answers come back once at the end (default true)
  skill?: SkillScopeKey           // colour scope (default: inherited)
  xpKind?: ActivityKind           // for the summary's XP preview (default 'grammar')
  xpMode?: string                 // e.g. 'quiz'
  focus?: boolean                 // hide the app navigation while mounted (default true)
  onFinish: (r: RunnerResult) => void    // once per session, when the summary appears
  onExit?: () => void             // the close button (asks first when answers would be lost)
  onDone?: () => void             // the summary's "Done" (default: onExit)
/>

interface RunnerResult {
  correct: number; total: number; seconds: number; wrong: Exercise[];   // the contract (first pass only)
  answers: AnswerRecord[];        // every checked answer, review round included: { exercise, round, correct, skipped, given, expected }
  bestStreak: number;
  endedEarly: boolean;            // "Finish here" after running out of hearts
}
```

Flow: top bar (close, glowing progress bar that grows when a wrong answer joins the review round, a flame streak chip
from 2 in a row, optional hearts) → exercise → floating dock with **Skip** and a big **Check** → feedback banner
(praise or a gentle nudge, the right answer, the explanation, Nimbus reacting, a flame on 3/5/10 in a row) →
**Continue** → ... → review-round intro → summary (score ring, XP preview, time, best streak, every mistake with
your answer, the answer and the explanation, "Fixed in review" badges, "Practise again" and "Done" in a floating bar).
Sounds: `tap`/`flip` on picks, `correct`/`wrong` with haptics on check, `complete` on the summary.

Keyboard: Tab reaches everything. 1-5 pick an option (0 = "No error", 1-8 = sentence parts in spot), arrows move
within option groups, Enter checks, continues and starts the review round, Backspace removes the last tile,
Alt + arrow moves a placed tile. Focus moves to Continue after a check and to each new exercise (announced as
"Question 3 of 14: Build the sentence"). Works from 360px (no horizontal scroll at 360 or 390).

### Generators (pure, seeded; `count` default 10)

```ts
fromVocab(items: VocabItem[], { count?, seed?, pool?: VocabItem[], kinds?: VocabQuestionKind[], deckId? }): PracticeExercise[]
fromConfused(pairs: ConfusedPair[], { count?, seed? })      // each quiz sentence as a 2-option mcq; one per pair first
fromSpelling(items: SpellingItem[], { count?, seed? })      // the word blanked in its example; options = word + misspellings
fromParaphrase(items: ParaphraseItem[], { count?, seed? })  // which rewrite keeps the meaning; technique in the explanation
fromMistakes(items: MistakeItem[], { count?, seed? })       // "Which sentence is correct?"; the why as explanation
type VocabQuestionKind = 'meaning-to-word' | 'word-to-meaning' | 'gap' | 'synonym' | 'match';
```

`fromVocab` mixes, per 10 questions: about 3 meaning → word, 2 word → meaning, 2 example-sentence gaps, 2 synonym
choices and 1 match set of four words to short meanings. Distractors share the part of speech (deck first, then
`pool`, then any part of speech) and never include a word that would also be right (listed synonyms either way, the
same definition). A gap is made only when the term, or an inflected form of it, is found in its example
(`findTerm`: plurals, -s/-ed/-ing with spelling rules, ~100 irregular verbs including prefixed ones, separable
phrasal verbs "do them up", placeholders "make someone's day" → "made my day"); 97% of the bank's words (2,946 of 3,030 in 47 decks) are
found. Each word is the target of one question while fresh words remain.

Generated exercises are ordinary `Exercise`s with optional `extras`:

```ts
interface ExerciseExtras {
  instruction?: string;   // heading, e.g. "Which word matches this meaning?"
  say?: string;           // a speaker button reads it (term, word to spell)
  placeholder?: string;   // gap field placeholder, e.g. "b…"
  tag?: string;           // 'meaning' | 'gap' | 'synonym' | 'match' | 'confused' | 'spelling' | 'paraphrase' | grammar category
  ref?: string;           // vocab: "deckId/itemId" (the SRS card key); match sets: the deck id; packs: the item id
}
```

```ts
const quiz = fromVocab(deck.items, { count: 10, seed: `${deck.id}|${dayKey()}`, pool: allItems, deckId: deck.id });
```

### Saving

```ts
recordSession(result, { kind, refId, title, mode? }): void   // recordAttempt once + addMistakes for first-pass mistakes
mistakesFrom(result, ctx): MistakeEntry inputs                // key `${kind}/${refId}#${exerciseId}`, tag from extras.tag or the kind
```

Also exported: `instructionFor(exercise)`, `findTerm`, `blankTerm`, `shortDefinition`, `tileOrder`, `columnOrder`, the
pure session reducer (`createSession`, `sessionReducer`, `sessionProgress`, `sessionResult`) and all types.

## Notes for other modules

- **Grammar feature**: `exercises={lesson.exercises}` and `recordSession(r, { kind: 'grammar', refId: lesson.id, title })`.
  For `/grammar/mistakes`, `fromMistakes(packItems, { count: 10, seed })` with `refId: 'mistakes'`.
- **Vocabulary feature**: quizzes are `mode: 'quiz'` (marked sets). To feed spaced repetition from a quiz, grade
  each answer's card: `r.answers.filter(a => a.round === 'main')` → `(a.exercise as PracticeExercise).extras?.ref`
  is the `${deckId}/${itemId}` card key (`'good'` when right, `'again'` when wrong). Confused / spelling / paraphrase
  screens: the matching generator plus the runner.
- **Games**: pass `lives={3}`, `shuffle`, `xpKind="game"`.
- **Shell**: the runner calls `useChrome({ hidden: true })`. Its floating dock and the summary's action bar sit at
  `bottom: var(--c9-dock-offset, 0px)` and the top bar at `top: var(--c9-top-offset, 0px)`; set those only if a
  screen shows the runner with chrome visible (`focus={false}`).
- **Art (for the art owner)**: `.c9a-svg { display: block }` is unlayered CSS, so Tailwind display utilities on a
  `Mascot` (`hidden`, `sm:hidden`) have no effect. I wrap mascots in a span; a `@layer` (or `:where()`) around the art
  base rules would let `className` work as expected.
- **Content (for the lead)**: in the paraphrase packs the right answer is the longest option in 34 of 90 items (above
  chance for 3-4 options), a mild giveaway. Trimming those paraphrases or lengthening a distractor fixes it; the
  generator shows options as written.

## Known gaps

- `order` accepts the one order the content gives; sentences with a second natural order (a moved adverb) would need
  an `alternatives` field in the schema.
- Drag needs a pointer; keyboard users move tiles with Enter/Space and Alt + arrows (equivalent, not drag).
- Time on the summary is wall-clock (idle time included). XP on the summary is a preview from `xpFor`; the real award
  is `recordAttempt`'s.
- Esc closes the runner (same as the close button: it asks first when answers would be lost). Keys pressed inside a
  dialog or outside the runner are ignored.
- Hearts are per session only (by design: practice is never rationed).
- Screenshots: `/tmp/c9-shots/exercises/` (landing and runner, desktop and phone, light and dark, every kind, review
  round, out of hearts, summary, 360px checks, a mouse-drag run). Final review set: `/tmp/c9-shots/exercises/final/`.
- Full-page screenshots show the summary's sticky action bar over the score ring: that is a capture artefact of
  `position: sticky` (the summary sits below the first viewport); in a real scroll it rests at the bottom as intended.
- The kit `Select` is native, so long lesson titles clip without an ellipsis at phone width (a kit-level polish).
