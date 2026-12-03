# Writing feature handoff (`src/features/writing/**`)

The Writing screens, built on the writing engine (`@/engine/writing`, see `writing.md`), the kit, art and the stores.
Everything is derived from `manifest` (task1, letters, task2, bandSamples, articles) and handles empty lists.

## Routes (`routes.tsx`, all lazy, absolute)

| Route | Screen | What it does |
|---|---|---|
| `/writing` | `WritingHub` | Tabs Task 1 (Academic) / Letters (GT) / Task 2 / Samples (`?tab=`, default from `profile.module`), filters in the query (`visual`, `topic`, `tone`, `purpose`, `type`, `kind`), cards with visual-type thumbnails or `TopicArt`, done / draft / band state, "what next" primary action, stats strip, "How Writing is marked" strip linking to the guide |
| `/writing/task1/:id`, `/writing/letter/:id`, `/writing/task2/:id` | `Task1Screen`, `LetterScreen`, `Task2Screen` (one shared `TaskScreen`) | Prompt (PromptCard, ChartView for Task 1) + steps as tabs (`?step=plan|write|review|model`) |
| `/writing/samples` | `SamplesScreen` | All band-sample sets, filterable |
| `/writing/samples/:id` | `SampleScreen` | Three levels as tabs (`?level=0..2`), annotations marked in the text (strength = good colour, weakness = warn colour with the fix), examiner comments per criterion, takeaways |

### Task screen steps

- **Plan**: "Think first" questions, a paragraph shape with word targets (per visual type / essay type / letter),
  register card for letters, **"Need ideas?"** hints revealed one at a time (Task 1 overview / key features / grouping;
  letter paragraph plan; Task 2 idea groups, position, paragraph plan), tips, link to the matching guide article.
- **Write**: `WritingEditor` with 150 / 250 words and 20 / 40 minutes, draft autosave key `writing/<id>`, "Revise your
  last answer" (the text saved with the last attempt), primary "Finish and check". Kept mounted so the countdown keeps going.
- **Review**: `WritingFeedback` (analyzeWriting with prompt / tone / essayType), `SelfAssess` (letter-specific kind for
  letters), a "Saved" celebration card, `CompareWithModel`.
- **Model**: `ModelAnswer` with highlights (+ vocabulary for Task 2), tips or pitfalls, next task.
- Desktop: prompt beside Plan / Write (sticky for text prompts); Review and Model go full width with the question folded
  into a one-line "The task" bar (`PromptPeek`). Phones: the bar is also used while writing.

### Recording (ARCHITECTURE section 8)

- `recordAttempt({ kind: 'writing', refId: id, title, seconds, mode: <task kind>, band?, detail: { words, task, text, criteria? } })`
  **once per submission** (`useSubmission`): when the learner saves a self-assessed band, or (without a band) when they
  leave the screen / close the tab after finishing. Finishing again with unchanged text makes no new submission; an
  edited-and-refinished unmarked answer replaces the earlier one. `seconds` is active writing time (idle gaps > 90 s left out).
- After recording, the draft is cleared (the text travels with the attempt, capped at 6000 chars) so lists show "Done".
  It is cleared only while it still holds the submitted text (`clearDraftIf`), so edits made after finishing are kept,
  and checked again one tick later because the editor flushes a pending save on unmount after the workspace cleanup.
- The Review step's "Saved" card reads the band from the recorded submission: a new "Finish" starts unmarked, and
  re-saving the self-assessment for the same submission does not change the recorded band (attempts are immutable).
- `markDone('writing/<id>')` when the Model step is opened; band samples are marked when the highest level is viewed.

## Public exports (stable; other modules may import these)

```ts
// routes.tsx
export const routes: RouteObject[];
// hub.ts (pure)
type HubTab = 'task1' | 'letters' | 'task2' | 'samples';
defaultTab(module): HubTab; itemStatus(id, { done, drafts, bands }): { state: 'done'|'draft'|'new'; words?; band? };
latestBands(attempts): Map<string, number>; suggestNext(list, statusOf, drafts); nextAfter(list, id); doneCount(ids, done);
filterOptions / applyFilters / countBy / validFilter
// session.ts (pure)
attemptInput(meta, submission, band?, criteria?): AttemptInput; lastAnswer(attempts, refId): LastAnswer | null;
needsNewSubmission, makeSubmission, clampSeconds, newClock/startClock/stopClock/readClock, touchClock, readActive
// steps.ts (pure): TaskStep, TASK_STEPS, initialStep(param, hasDraft), revealOne, hintProgress, IDLE_MS
// samples.ts (pure): annotate(text, annotations) -> { paragraphs, missing }, levelFromParam, levelName, countTypes,
//   commentRows(task), splitTakeaway(line)
// taskModel.ts: loadTask(kind, id), listFor(kind), hintsFor, tipsFor, eyebrowFor, analyzeOptionsOf, selfAssessKindOf, ...
// labels.ts: taskRoute(kind, id), sampleRoute(id), hubRoute(tab), TASK_META, visualLabel, toneLabel, essayLabel, ...
// guides.ts: structureFor(kind, type), thinkFirst(kind, type), TONE_GUIDE, guideArticleFor, markingGuideRoute()
// useSubmission.ts: useSubmission(meta): { submission, finish(text, words, seconds): boolean, record(band?, criteria?) }; clearDraftIf(key, text)
// components: TaskCard, SampleCard, CardGrid (cards.tsx), VisualThumb, MarkingStrip, AnnotatedAnswer, useStatusOf()
```

Example (dashboard "continue" link): `taskRoute('task2', 't2-education-1')` -> `/writing/task2/t2-education-1`;
add `?step=write` to open the editor directly. A hub tab: `hubRoute('letters')`.

```tsx
<AnnotatedAnswer text={s.text} band={s.band} annotations={s.annotations} level="Lower" />
```

## Tests

`npx vitest run src/features/writing`: 236 tests in 4 files (useSubmission hook: once per submission, unmarked on unmount / pagehide, replace on re-finish, draft clearing; hub filters / status / next; session submissions,
payload, active clock, steps; bank-wide: every task has hints, tips, structure, guide links; every band-sample
annotation is found in its text and paragraphs rebuild the text; criteria rows, takeaway parsing). The bank-wide cases grow with the content.

## Notes

- Review screenshots (shared server on 5188): `/tmp/c9-shots/f-writing/`. Build screenshots: `/tmp/c9-shots/writing-feature/` (hub, each step of Task 1 / letter / Task 2, samples list and viewer,
  mobile and dark). The shared dev server was failing to start while other features had missing files, so they were
  taken with a private Vite instance (port 5197, config in `/tmp/c9-work/writing-feature/`) that stubs missing imports.
- The engine's `ModelAnswer` paints weaknesses in the bad colour; the sample viewer uses its own `AnnotatedAnswer`
  so weaknesses are in the warn colour as the brief asked.
- No npm dependencies added; no files outside `src/features/writing/**` and this note were touched.

## Known gaps

- The countdown restarts if the page is reloaded (drafts survive); pause state is not persisted (engine behaviour).
- On a phone the annotation number can wrap onto its own line after a long highlight.
- The band-sample prompt card is long on phones (it sits above the levels); a fold like `PromptPeek` could be added.
