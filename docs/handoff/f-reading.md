# Reading feature (`src/features/reading`)

Routes `/reading` (hub) and `/reading/:id` (one passage: ready, test, review). Everything is derived from
`manifest.reading`, so new passages need no code changes. Empty bank, empty module, no filter results and unknown ids
all have friendly states with a way back.

## Screens

**Hub** (`ReadingHub.tsx`)
- Academic / General Training switch (defaults to `profile.module`; stored in the query string as `m` only when it
  differs from the profile).
- Hero strip (`hub/HubIntro.tsx`): SkillArt, the one suggested passage (resume > next new in exam order > weakest
  score) with a single primary button, and four stats (passages done, average score, band estimate from the last five
  marked sets, minutes reading).
- "Practise a question type" chips (`hub/TypeChips.tsx`): types present in the module, most common first, with counts.
  Choosing one filters to sets that contain it, shows its strategy tip and a link to the guide article
  (`/guide/article/<id>` from `manifest.articles[].questionType`, Reading articles preferred, related types as fallback).
- Filters (`hub/HubFilters.tsx`): test, passage / section, level, status. Selects on desktop, a bottom sheet of chips
  on phones. All filters live in the query string so Back returns to the same list.
- Cards (`hub/SetCard.tsx`): TopicArt, title, blurb, topic, words, question count, type badges (the chosen type lit),
  difficulty bars, best-score ring, in-progress bar. Grouped under "Test N" headings while most tests show 2+ cards.

**Passage** (`ReadingSetScreen.tsx`)
1. Ready card (`set/ReadyScreen.tsx`): words, questions, suggested 20 min, level; Timed or Relaxed; one big button
   (Resume / Start again when answers are saved). A saved timed run that has already used its 20 minutes resumes
   Relaxed (`resumeMode`), so it is never marked the instant it opens. Side card lists the question types with tips and guide links, and
   the best score so far.
2. Test (`set/ExamSession.tsx`): nav chrome hidden; `TestBar` (save and leave, title, answered bar, text size
   90-125%, `TimerPill` countdown or time spent); `ExamSplit` with `PassageView` + glossary left and `QuestionSetView`
   right (Passage / Questions tabs on phones); `QuestionNav` along the bottom with flag-for-review toggle and Submit.
   Answers autosave to `useProgress.inProgress` (`reading/<id>`) 400 ms after a change, every 15 s, on tab hide and
   on leave; mode and flags go to `c9.reading.sessions` via `safeStorage`. Submitting with blanks or flags asks first
   ("Keep reading" jumps to the first blank). Timed runs warn at 5 minutes and mark themselves at 0. Marking is
   guarded by a ref, so time running out while the submit dialog is open never records the attempt twice.
3. Review (same component, so highlights survive): `set/ResultSummary.tsx` with verdict + Mascot, score ring,
   band estimate via `rawToBand` scaled to 40 (labelled approximate), time used, XP, accuracy by question type with
   Guide links, mistakes-log note, Next passage / Try again. Then the split in review mode: "Show in text" highlights
   and flashes the evidence in the passage (switches to the Passage tab on phones).

## Recording (ARCHITECTURE section 8)
On submit, once: `recordAttempt({ kind: 'reading', refId: set.id, title, seconds, correct, total, mode,
detail: { module, words, unanswered, byType } })`, `addMistakes(buildMistakes(set, result))` (keys
`reading/<id>/<n>`, prompts and answers spelled out), and `resolveMistake` for earlier mistakes on this passage that
are now right. The saved run is cleared.

## Public API
`routes` (routes.tsx) is what the app uses. Pure helpers other modules may reuse (e.g. mock tests, home, path):

```ts
import { progressKey, nextUp, nextSetId, hubStats, guideArticleFor, scaledTo40, bandFor } from '@/features/reading/logic';

progressKey('ac-t02-p1');                        // 'reading/ac-t02-p1'
nextUp(manifest.reading, 'academic', { best, inProgress });   // { entry, reason: 'resume' | 'next' | 'again' } | null
nextSetId(manifest.reading, 'ac-t02-p1', { best, inProgress }); // next unfinished id in the same module, wrapping
hubStats(manifest.reading, 'general', attempts, { best, inProgress }); // { total, done, started, avgPct, band, minutes, attempts }
guideArticleFor('note-completion', manifest.articles);        // ArticleEntry | undefined
scaledTo40(10, 13);   // 31
bandFor('academic', 10, 13); // rawToBand('readingAcademic', 10, 13)
```

Also exported from `logic.ts`: `filterSets`, `filterChoices`, `groupByTest`, `parseFilters`, `filtersToParams`,
`setStatus`, `sortSets`, `setsForModule`, `eyebrowFor`, `partLabel`, `partNoun`, `moduleLabel`, `verdictFor`,
`resumeMode(mode, elapsedSeconds)`, `activeFilterCount`, `clearFilters`, `bandKindFor`, `readingMinutes`,
`SUGGESTED_MINUTES`, `TIMED_SECONDS`, `DIFFICULTY_LABELS`, `STATUS_LABELS`. `mistakes.ts`: `buildMistakes(set, markResult)`, `promptFor`, `answerText`. `session.ts`:
`loadSession / saveSession / clearSession`, `loadTextSize / saveTextSize`, `TEXT_SIZES`.

Deep links: `/reading?m=general&type=matching-headings&status=new` (params `m`, `test`, `part`, `level`, `type`,
`status`).

## Tests
`logic.test.ts`, `session.test.ts`, `mistakes.test.ts`: 34 tests (filters, query round-trip, stats, picks, band
maths, guide fallbacks, resume mode, storage parsing and corruption, mistakes-log prompts).
Run: `npx vitest run src/features/reading`.

## Notes for other modules
- `SkillArt`'s own display rule beats a Tailwind `hidden` class on the svg: wrap it in an element that carries the
  breakpoint classes.
- Screenshots: `/tmp/c9-shots/reading/` (hub, ready, test, review, evidence highlight, not found; desktop and phone,
  light and dark).
