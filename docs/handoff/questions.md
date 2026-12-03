# Question engine handoff (`src/engine/questions/**`)

Every IELTS Reading and Listening question type, drawn the way the computer-delivered test draws it, marked by one
pure function, with review mode, a question palette, a highlightable passage and the split exam layout.
Import from **`@/engine/questions`** only. Living demo: **`#/dev/questions`** (real sets from the manifest).

- Demo query: `?set=<id>` picks a set (`ac-t02-p2`, `ls-t01-p2`, `demo-solar-still` ...), `?mode=review` opens it
  marked with sample answers, `?fill=1` pre-fills sample answers in answer mode.
- Tests: `npx vitest run src/engine/questions` (5 files, 111 tests). They run against the **real content bank**:
  the answer key of every reading and listening file must score 100%, every typed variant must be accepted, and every
  `evidence` quote must be found in its passage or script (a cheap integrity check on new content too).
- Screenshots: `/tmp/c9-shots/questions/` (`final-*` desktop / phone, light / dark; `sweep-*` one per question type;
  `review/r*-*` from the hand-over review: touch highlighting, evidence flash, palette states, phone review layout;
  `r2/*` from the second review, incl. the Lecture notes and Choose two chips in review, desktop / phone, light / dark).
- No new dependencies. No browser storage. Everything is feature-detected (ResizeObserver, IntersectionObserver,
  Selection, scrollIntoView).

## What each type looks like

| Type | Interaction |
|---|---|
| multiple-choice | Radio option cards A-D (real radios: arrow keys work) |
| multiple-select | Checkbox cards limited to the number of items; a gentle hint when the limit is reached. Chosen letters are written into the group's item slots in ascending letter order |
| true-false-not-given, yes-no-not-given | Three-way segmented switch per statement (44px tall, roving tabindex, arrows) |
| matching-headings / -information / -features / -sentence-endings, matching | Option list shown once, a compact picker per item (popover on desktop, kit `Sheet` on phones). When `allowReuse` is not true, used options are greyed and picking one moves it from the other question. On phones the list folds, and once it scrolls away a slim sticky bar keeps it one tap away |
| sentence-completion | The sentence with an inline input in place of `____` (an inline picker when the group has a word bank) |
| summary / note / table / flow-chart / form completion, diagram-labelling | The `body` drawn as text (`# ` sub-headings, `- ` bullets, `Label: value` rows), a table (stacked into cards when the pane is narrow), numbered flow steps with arrows, a paper form, or a drafting-grid diagram frame; inputs at `[[n]]` gaps, inline pickers when the group has `options` (word bank) |
| short-answer | Question, then an input |
| map-labelling | `MapDiagram` with clickable letters plus a letter picker per place. Tapping a letter gives it to the current place and moves on to the next place still to do. A letter names one place unless `allowReuse` |

Typed gaps: `autocapitalize`/`autocorrect`/`spellcheck` off, number badge inside the gap, width stepped from the longest
accepted answer (so it never gives the exact length away), **Enter or Tab moves to the next question** (Shift+Tab
back), and a soft amber warning when the answer breaks the group's word limit (marking stays forgiving). In review the
inputs are read-only and Tab is left alone, so keyboard users reach each "Explanation" and "Show in text" button.
Body lines and table cells with a gap get tall leading (room for the 34px box); lines without one keep normal rhythm.

Review mode (`mode="review"`): inputs lock; every item shows a correct / wrong marker (icon + colour + spoken label),
the learner's answer, the accepted answer(s) ("Also accepted: ..." for typed variants), a collapsible explanation
(open by default when wrong) and **Show in text** when the item has evidence. Wrong typed gaps also show the key inline.

## Public API

```ts
type Answers = Record<number, string>;   // item number (item.n) -> "B" | "iv" | "NOT GIVEN" | typed text; '' = none
interface ItemResult { ok: boolean; given: string; expected: string[]; type: QuestionType; groupId: string }
interface MarkResult { total: number; correct: number; items: Record<number, ItemResult>;
  byType: Partial<Record<QuestionType, { correct: number; total: number }>> }
type QuestionMode = 'answer' | 'review';
type FlagSet = ReadonlySet<number> | readonly number[] | Readonly<Record<number, boolean>>;
```

**Numbers.** Every callback, `answers` key and `result.items` key uses the content's own `item.n` (1..13 inside a
passage). `offset` only changes what the learner sees (passage 2 of a mock shows 14-26). Item numbers must be
unique within one `markSet` / `QuestionSetView` call, so give each passage of a mock its own answers object.

### markSet and helpers

```ts
markSet(groups: readonly QuestionGroup[], answers: Answers): MarkResult
countQuestions(groups): number          countAnswered(groups, answers): number
firstUnanswered(groups, answers): number | null        // lowest unanswered item number
questionNumbers(groups): number[]       rangeLabel(group, offset?): string   // "Questions 14-18"
isTypedGroup(group): boolean            hasWordBank(group): boolean
findQuote(text, quote): [start, end] | null           locateQuote(texts[], quote): { index, start, end } | null
```

- Typed answers: `matchesAnswer` (case, punctuation, hyphens, currency, a leading article, number and time formats).
- Choice answers: compared case-insensitively with whitespace collapsed (`"iv"` = `"IV"`, `"not  given"` = `"NOT GIVEN"`).
- Word-bank completion groups are choice groups: the stored value is the option key, not the word.
- Multiple-select is marked as a set across the group: each chosen letter that is in the key earns one mark, in any
  slot and order; a letter chosen twice counts once. Letters are paired with items by a maximum matching, so an item
  that accepts several letters (`answer: ['A', 'B']`) never takes the only letter another item could use.
  `items[n].ok` belongs to the item whose key letter was (or was not) chosen; a missed item's `given` is one of the
  letters that earned nothing, so review can say "You: A".
- A group with no items (content still being written) is skipped everywhere: it scores nothing, draws nothing and
  leaves no gap in the palette. `rangeLabel` returns `''` for it.

```ts
const result = markSet(set.groups, answers);
useProgress.getState().recordAttempt({ kind: 'reading', refId: set.id, title: set.title, seconds, correct: result.correct, total: result.total });
const byN = new Map(set.groups.flatMap((g) => g.items.map((it) => [it.n, it] as const)));
useProgress.getState().addMistakes(Object.entries(result.items).flatMap(([n, r]) => {
  const item = byN.get(Number(n));
  return r.ok || !item ? [] : [{ key: `reading/${set.id}/${n}`, kind: 'reading' as const, refId: set.id, title: set.title, tag: r.type,
    prompt: item.prompt ?? `Question ${n}`, given: r.given, expected: r.expected[0] ?? '', explanation: item.explanation }];
}));
```

### QUESTION_TYPE_META and summarizeByType

```ts
QUESTION_TYPE_META: Record<QuestionType, { label: string; short: string; tip: string }>
summarizeByType(result, sort?: 'order' | 'weakest'): { type, label, short, correct, total, pct /* 0..1 */ }[]
```

```tsx
<BarList items={summarizeByType(result).map((r) => ({ label: r.label, value: Math.round(r.pct * 100), max: 100, hint: `${r.correct} of ${r.total}` }))} formatValue={(v) => `${v}%`} />
```

### useAnswers

```ts
useAnswers(initial?: Answers): { answers; setAnswer(n, value); setAnswers(all) }   // drops '' values
```

`QuestionSetView.onChange` can fire several times in one event (multiple-select rewrites its slots, picking a used
option clears the other question). `setAnswer` from `useAnswers` (or any functional `setState`) handles that.

### QuestionSetView

```ts
<QuestionSetView
  groups: readonly QuestionGroup[]  answers: Answers  onChange: (n, value) => void
  mode?: 'answer' | 'review'        result?: MarkResult      // computed from answers in review when omitted
  offset?: number                   paragraphLabels?: string[] // fallback options for matching-information
  onShowEvidence?: (evidence: string, n: number) => void
  activeQuestion?: number           jumpKey?: number           // bump jumpKey to jump to the same question again
  onActiveQuestion?: (n: number) => void
  disabled?: boolean                tips?: boolean             // strategy "Tip" per group (default true; off in mocks)
  className?: string />
```

Each group is a card: "Questions x-y", the type, the rubric, the word-limit chip and an optional tip. Every question is
focusable and reports `onActiveQuestion` when it gains focus; a new `activeQuestion` (or `jumpKey`) focuses it and
scrolls it to the middle of its scroll pane.

```tsx
const { answers, setAnswer } = useAnswers(saved?.answers);
const [active, setActive] = useState<number>();
const [jump, setJump] = useState(0);
<QuestionSetView groups={set.groups} answers={answers} onChange={setAnswer} mode={mode} result={result}
  activeQuestion={active} jumpKey={jump} onActiveQuestion={setActive} onShowEvidence={(quote) => { setQuote(quote); setFlash((k) => k + 1); setPane('left'); }} />
```

### QuestionNav

```ts
<QuestionNav groups answers result? flagged?: FlagSet active?: number onSelect: (n) => void offset? hideSummary? className? />
```

Numbered palette: unanswered (outline), answered (skill tint), flagged (amber flag corner), current (ring,
`aria-current="step"`); in review correct / wrong with a check or cross corner. One tab stop, arrows / Home / End.
One scrolling row on phones (keeps the current number in view, and its edges fade while more numbers hide there),
wraps from 640px. Buttons are 44px below 1024px (touch), 36px on desktop. Groups are separated by a hairline.
Flagging itself is the screen's job: keep a `Set<number>` and pass it in.

```tsx
<QuestionNav groups={set.groups} answers={answers} result={result} flagged={flagged} active={active}
  onSelect={(n) => { setActive(n); setJump((k) => k + 1); setPane('right'); }} />
```

### PassageView

```ts
<PassageView texts: readonly ReadingText[] highlightQuote?: string | null flashKey?: number fontScale?: number
  highlighting?: boolean className? />
```

- `.passage` serif type, paragraph letter badges, `style` heading / bullet / note blocks, and a frame per General
  Training `format` (pinned notice, advert, email with "Subject:", a document card for the rest).
- Highlighting like the computer test: select words and press the floating **Highlight** button; select highlighted
  words (or tap a highlight) to **Remove** it; "Clear highlights" at the top. Kept in component state only.
  Phones work too: a long-press selection (and dragging its handles) is followed through `selectionchange`, and the
  button sits below the words there because the system copy menu takes the space above. The button follows the
  selection when the pane scrolls and hides once it leaves the screen.
- `highlightQuote` is searched across paragraphs ignoring case, whitespace, quote marks and dash styles (then without
  edge punctuation, then the longest part of an elided "..." quote). The hit scrolls to the centre and glows twice,
  then keeps a soft tint until the quote changes. Bump `flashKey` to flash the same quote again.
- Listening transcripts: pass `[{ title: 'Transcript', paragraphs: script.map((t) => ({ text: `${name}: ${t.text}` })) }]`
  with `highlighting={false}`; listening evidence quotes come from the script, so "Show in text" works the same.
- `fontScale` multiplies the 17px passage size (wire it to `settings.fontScale`).

### ExamSplit

```ts
<ExamSplit left right leftLabel rightLabel pane?: 'left' | 'right' onPaneChange? height? initialRatio? stickyTop? className? />
```

- Desktop (1024px and up): one card with two independently scrolling panes and a draggable divider (pointer,
  keyboard arrows / Home / End, Enter or double-click resets to 50/50; it announces both shares). Each pane is a tab
  stop with a visible inset ring, so the keyboard can scroll it. `height` defaults to `calc(100dvh - 9rem)`.
  Both panes are `position: relative`, so `.sr-only` labels inside them (review mode has dozens) stay inside the
  pane. Keep it that way if you wrap or restyle them: without it those labels escaped to the page and added a long
  blank scroll below the split (a regression test in `layout.test.tsx` guards it).
- Phone: a sticky segmented switch; both panes stay mounted (answers, highlights and inputs survive) and each pane's
  scroll position is remembered and restored instantly. The first visit to a pane starts at its top, just under the
  stuck switch. Control `pane` to jump to the passage from "Show in text".
- `stickyTop`: where the switch sticks on phones. With the app chrome showing pass
  `'calc(3.5rem + env(safe-area-inset-top))'` (the shell's phone top bar); with `useChrome({ hidden: true })` pass `'0px'`.
  The switch also sets `--q-sticky-top` so sticky parts inside (the matching option bar) stop just under it.

## Notes for other modules

- **Reading / Listening / Mock screens**: the demo's `src/engine/questions/demo/ExamDemo.tsx` is a complete,
  small reference screen (split, palette, flag, check, review summary with `rawToBand` and `summarizeByType`).
  A phone bottom bar should sit above the tab bar: `bottom: calc(4rem + max(0.5rem, env(safe-area-inset-bottom)))`
  while the chrome shows. Strict mocks: `tips={false}` and hide the chrome.
- **Listening audio**: the engine has no audio; put `ScriptPlayer` (from `@/engine/audio`) above the questions and
  keep the transcript for review only.
- **Saving progress**: `answers` is a plain `Record<number, string>`, so it drops straight into
  `saveInProgress(key, { answers, elapsed, at })`.
- **Content writers**: diagram labelling is the only type not yet in the bank (the demo uses an inline fixture in
  `demo/fixtures.ts`). Map groups treat letters as one-place-each unless `allowReuse: true`.
- **Content that moves**: the demo chips and the tests name preferred files (`ac-t02-p2`, `ls-t01-p2` ...) but say
  which types each one is there for. When a file is renamed or removed (the originality sweep removed `ac-t01-*`),
  the demo picks another real set from the manifest with the same types, and the tests do the same
  (`readingSet(id, needs)` in `__tests__/content.ts`). A test in `demo.test.ts` fails if the chips stop covering
  every question type. Only two marking tests stay pinned to exact answers in `ls-t01-p1` and `ls-t02-p3` g1.
- The module ships one small stylesheet (`questions.css`: popover and highlight keyframes, the evidence glow, the
  diagram grid). All colours come from the tokens.

## Known gaps

- Highlights live in component state (as specified); they are not saved between visits.
- No "notes" tool (the real test also lets candidates attach notes to highlighted text).
- Matching is pick-from-list rather than drag-and-drop (faster on phones and fully keyboard operable).
- Highlighting is a pointer / touch feature. A keyboard-only learner can select with caret browsing and Shift+arrows,
  and the button appears, but it is portalled to the end of the page, so it is far away in the Tab order.
- The phone option-list peek bar measures where `--q-sticky-top` puts it once, when the group mounts. If a screen
  shows or hides the app chrome afterwards, the bar decides "scrolled away" against the old offset until remount.
- The palette's amber flag corner uses `color-mix(in oklab, var(--warn) 20%, black)` for its glyph: the tokens have
  no "on-warn" foreground. If the lead adds one (`--on-warn`), swap it in (QuestionNav and the notice pin in
  `passage/formats.tsx`).
