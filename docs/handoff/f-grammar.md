# Grammar feature handoff (`src/features/grammar/**`)

Routes `/grammar`, `/grammar/:id` and `/grammar/mistakes`, each a lazy chunk (`routes.tsx`, exported name `routes`).
Everything is derived from `manifest.grammar` and `manifest.mistakes`, so new lessons and mistake packs appear with no
code change; empty lists show an `EmptyState` with a way on. No new npm dependencies.

## Screens

| Route | Component | What it does |
|---|---|---|
| `/grammar` | `GrammarHub` | SkillArt header; **Recommended next** gradient hero (read-but-unpractised, else next new lesson on the path, else weakest score under 80%, else the oldest); progress panel (ring of lessons practised, average best, questions, per-level bars, open grammar slips); **Common mistakes** doorway card; lessons grouped Foundation / Intermediate / Advanced, filterable by topic (`?cat=<category>`). Each card: category, title, summary, question count, practice minutes, best-score ring, "Read" or "New", and "Up next" on the recommended one. |
| `/grammar/:id` | `LessonScreen` | Header (level, category, read time, questions, best), "Why it matters", numbered sections (`Prose` markdown) with example cards (serif, `SpeakButton`), **Typical mistakes** (wrong struck through in `bad`, right in `good`, why), **Use it in the test** tips ordered for the learner's paper (Academic or General). Sticky "Practise (n questions)" bar on phones, sticky aside with practise card and contents on desktop. Practise opens `ExerciseRunner` with the lesson's exercises; on finish `recordSession` (kind `grammar`: recordAttempt + mistakes log + fixed slips resolved). After the runner's own summary, "Done" shows the result card: score ring, best score with "New best" (only when the round beats the best from before it), slips saved, **Next lesson** (primary; under 50% **Review the lesson** becomes primary), Practise again, plus an "Up next" card. The screen is keyed by `:id`, so "Next lesson" always opens the new lesson at the top in reading mode. Unknown ids show `ErrorState` with a way back; a failed load offers an in-app retry. |
| `/grammar/mistakes` | `MistakesScreen` | Mode switch Browse / Quick-fire (`?mode=quiz`), topic chips (`?cat=`). Browse: search, wrong / right / why cards (your own open slips first, tagged "you missed this"), 24 per page with "Show more". Quick-fire: intro card, then 10 `fromMistakes` questions with up to 3 of your earlier slips brought back, a sticky speed-bonus clock (12 s a question) above the runner, and a result card (score, time, XP incl. bonus, Another round). |

Recording (ARCHITECTURE section 8):
- Lesson read: `markDone('grammar/<id>')` when the end-of-lesson card scrolls into view (IntersectionObserver, feature
  detected) or when practice starts.
- Lesson practice: `recordSession(r, { kind: 'grammar', refId: lesson.id, title })` from `@/engine/exercises`.
- Quick-fire: `recordQuickFire` (below): `refId: 'mistakes'`, `mode: 'quick-fire'`, `xp = xpFor(base) + speedBonus`,
  `detail: { bonus, limit, bestStreak, category? }`; slips logged as `grammar/mistakes#mistake-<itemId>`.

## Public API (pure, `logic.ts`, unit tested)

```ts
LEVELS; levelLabel(level): string; categoryLabel(category): string     // "nouns-articles" -> "Nouns and articles"
TIP_META: Record<TipWhere, { label; detail }>; sortTips(tips, module)
lessonKey(id) => `grammar/${id}`
lessonOrder(entries); groupByLevel(entries); categoryOptions(items): { value, label, count }[]
lessonStatus(id, best, done): { state: 'new' | 'read' | 'practised'; pct: number | null; attempts }
hubStats(entries, best): { total, completed, avgPct, exercises, byLevel }
recommendNext(entries, best, done): { entry, reason: 'start'|'practise'|'continue'|'improve'|'refresh' } | null
recommendCopy(reason, pct): string; nextLessonAfter(entries, id, best): GrammarEntry | null
practiseMinutes(n); readingMinutes(lesson); sectionId(i)
flattenMistakes(packs); filterMistakes(items, category | null, query?)
pickRound(items, { count = 10, seed, category, retry: Set<itemId> }): MistakeItem[]
isNewBest(pct, prevBest | null): boolean
QUIZ_COUNT = 10; SECONDS_PER_QUESTION = 12; quizLimit(n); speedBonus({ seconds, correct, total }, limit): 0..30
MISTAKES_REF = 'mistakes'; openMistakeIds(log): Set<itemId>; openGrammarMistakes(log): number
fixedKeys(answers, { kind, refId }, log): string[]
```

```ts
// inside the grammar feature (other features link by URL, ARCHITECTURE section 2)
const rec = recommendNext(manifest.grammar, useProgress.getState().best, useProgress.getState().done);
// rec?.entry.id -> `/grammar/${rec.entry.id}`
const round = pickRound(items, { seed: 'x', retry: openMistakeIds(useProgress.getState().mistakes) });
```

`record.ts`:

```ts
recordQuickFire(result: RunnerResult, { limit, category? }): { correct, total, seconds, bonus, xp, logged }
```

`meta.ts`: `categoryIcon(category): LucideIcon`, `LEVEL_ICONS`, `TIP_ICONS`.

## Notes for other modules

- **Home / Path**: deep links that work: `/grammar/<lessonId>`, `/grammar?cat=<category>`, `/grammar/mistakes`,
  `/grammar/mistakes?mode=quiz`, `/grammar/mistakes?mode=quiz&cat=tenses`.
- **Progress**: quick-fire slips are logged as `grammar/mistakes#mistake-<itemId>` (prompt "Which sentence is
  correct?"), lesson slips as `grammar/<lessonId>#<exerciseId>`. The best quick-fire round is `best['grammar/mistakes']`.
- **Exercise engine**: the runner's summary XP is `xpFor` only; the quick-fire speed bonus is shown on our own
  result card after "Done". A `summaryExtra` slot on the runner would let us show it on the summary itself.

## Tests and screenshots

`npx vitest run src/features/grammar`: 19 tests (logic.test.ts: labels, path order, status, stats, recommendation,
next lesson, new-best rule, categories, minutes, mistake filters, seeded rounds with retries, speed bonus, log helpers;
record.test.ts: quick-fire XP with bonus, logged slips, slips resolved by a later round). Screenshots of the hub,
a real lesson, the practice runner, the lesson result, the mistakes bank, the quick-fire run and its result
(desktop and phone, light and dark) are in `/tmp/c9-shots/f-grammar/`; the review pass re-shot them on the shared
server (port 5188) in `/tmp/c9-shots/f-grammar/r2/`. Practice flow script: `/tmp/c9-work/f-grammar/practise.cjs`
(`--script`, `STOP=start|summary` to stop early), quick-fire: `/tmp/c9-work/f-grammar/quiz.cjs`.

## Known gaps

- The speed-bonus clock is wall-clock (time spent reading feedback counts), matching the runner's own timing.
- Two result views follow each practice (the runner's summary, then ours with Next lesson). An `actions` slot on
  the runner's summary would let us merge them.
- The hero's translucent overlays use `bg-on-brand/<alpha>` (white in both themes), not raw `bg-white`.
