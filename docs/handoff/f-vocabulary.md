# Vocabulary feature handoff (`src/features/vocabulary/**`)

Eight lazy routes (ARCHITECTURE.md section 7), built from the kit, art, the exercise engine, `SpeakButton` /
`useSpeak`, the SRS store and the progress store. Everything is derived from `manifest.vocabDecks`,
`manifest.confused`, `manifest.spelling` and `manifest.paraphrase`, so new decks and packs appear with no code
change; every screen has a skeleton, an error state with a way back and an empty state.

| Route | Screen | What it does |
|---|---|---|
| `/vocabulary` | `VocabularyHub` | Hero: words learned, mastered, due today, a 7-day review forecast and ONE call to action ("Review n due cards", else "Learn new words" in the suggested deck). Global word search (decks lazy-load on the first search; matches show the deck name and link to `?word=`). Deck grids by category (Topic decks with `TopicArt`, Academic, Collocations, Phrasal verbs, Idioms, Linking, Task 1, Speaking phrases, unknown categories last), each card with count, learned / total bar and a due / done / new badge; groups over 8 decks collapse behind "Show all". Word game cards (Confused words, Spelling bee, Paraphrasing). |
| `/vocabulary/deck/:id[?word=id]` | `DeckScreen` | Description, progress ring, New / Learning / Learned / Mastered / Due, "Learn new words" (or "Review" / "Quiz me" when every word is seen), "Quiz me". Full word list: search, Saved + band chips with counts, sort (deck, A to Z, band, needs practice). Rows expand to definition, highlighted example, IPA, register, collocations, synonyms, opposites, family, note, read-aloud for word and example, bookmark, SRS stage and next review. `?word=` opens and scrolls to a word. |
| `/vocabulary/learn/:id` | `LearnScreen` | Up to `useSrs.newPerDay` (default 10) unseen words, flashcards with a 3D flip (cross-fade under reduced motion), Again / Hard / Good / Easy with `previewIntervals` labels (test-date cap applied), Again returns 3 cards later (max 3 times). End screen: Nimbus, XP, known-first-time ring, rating chips, every word with its next review, "Quiz these words" (`/vocabulary/quiz/:id?words=a,b`). `newPerDay = 0` shows a "paused" state linking to Settings. |
| `/vocabulary/review[?deck=id][&prompt=term\|meaning]` | `ReviewScreen` | Every due card across decks (or one deck), most overdue first, max 200, mixed prompts (meaning to term / term to meaning; learning cards always term first). "All caught up" state with time to the next card and a Learn button. |
| `/vocabulary/quiz/:id[?words=]` | `QuizScreen` | `ExerciseRunner` over `fromVocab` (10 questions; chosen words, else studied words once 8+, else the deck). Records with `recordSession(mode 'quiz')` and feeds SRS via `quizGrades` (miss = again; hit on a due card = good). |
| `/vocabulary/confused[?quiz=1\|?pair=id]` | `ConfusedScreen` | Searchable pair cards (both words, meanings, examples, read-aloud, memory tip) + "Start a quiz" (10 from `fromConfused`) or "Practise this pair" (4). |
| `/vocabulary/spelling[?mode=type\|choose&play=1]` | `SpellingScreen` | Type it: hear the word (normal and slow), definition always shown as the clue, the example with the word hidden on request, instant check, "So close!" for one slip, letter-by-letter diff, tip; rounds of 10 with open spelling mistakes first. Choose it: `fromSpelling` in the runner. |
| `/vocabulary/paraphrase[?play=1]` | `ParaphraseScreen` | "How it works" example, technique families with counts (parsed from the free-text `technique`), then 10-question rounds of `fromParaphrase` (technique in each explanation). |

Keyboard (flashcards): Space or Enter flips (anywhere on the page, or on the focused card; focused buttons and links keep their own Space / Enter), 1-4 rate; held-down keys (auto-repeat) are ignored and a card can only be graded once, so a double tap never double-schedules a word. Focus mode: the app chrome is hidden during flashcard,
spelling and runner sessions and returns on the end screens.

## Recording (ARCHITECTURE.md section 8)

| Activity | Call |
|---|---|
| Learn / Review | `useSrs.grade(key, rating)` on every rating (nothing lost on leaving early), then once at the end `recordAttempt({ kind: 'vocabulary', refId: deckId \| 'all', mode: 'learn' \| 'review', total: cardsSeen, correct: knownFirstTime, seconds, detail: { again, hard, good, easy } })`. "Finish here" (X after the first rating) ends and records. |
| Deck quiz | `recordSession(r, { kind: 'vocabulary', refId: deckId, mode: 'quiz' })` + `grade` per `quizGrades`. |
| Confused / paraphrase | `recordSession(..., { refId: 'confused' \| 'paraphrase', mode: 'quiz' })`. |
| Spelling (both modes) | `refId: 'spelling'`, `mode: 'spelling'`; wrong words go to `addMistakes` with key `vocabulary/spelling#spelling-<id>` (the runner's key format too); a later right answer calls `resolveMistake`. |
| Bookmarks | `toggleBookmark('vocabulary/<deckId>/<itemId>')`. |

## Public API (inside the feature; other features link by URL)

```ts
export const routes: RouteObject[]                       // routes.tsx (name unchanged)

// logic/*.ts (pure, tested)
groupDecks(decks: DeckEntry[]): DeckGroup[];  categoryMeta(category: string): CategoryMeta;  CATEGORY_ORDER, CATEGORY_META
progressByDeck(cards, now): Map<deckId, DeckRow>;  deckProgress(rows, deckId, total): DeckProgress;  learnedShare(p)
wordStage(card | undefined, now): { strength, label, due, when };  suggestDeck(order, rows);  deckOf(key);  itemOf(key)
searchWords(decks: SearchDeck[], query, limit = 60): WordHit[];  scoreItem(item, q);  normaliseQuery(text)
filterWords(items, { query, filter, sort, cards, deckId, saved, now }): VocabItem[];  bandCounts(items);  WORD_SORTS
createFlashSession(cards: StudyCard[]); flashReducer(state, { type: 'flip' } | { type: 'rate', rating }); flashSummary(state)
pickNewWords(items, cards, deckId, limit); buildLearnCards(items, deckId, title); buildReviewCards(keys, decks, cards, mode, seed); promptFor(...)
planQuiz(items, cards, deckId, words?): QuizPlan;  quizGrades(answers, cards, now): [key, Rating][]
checkSpelling(given, word); alignSpelling(given, word); spellingRound(items, missed, seed, size = 10); hideWord(example, word)
spellingMistakeKey(itemId); missedSpellingIds(mistakes)                                   // new
techniqueFamilies(technique); countTechniques(techniques); TECHNIQUE_META                 // new
highlightParts(text, term, pos): { text, hit }[]
```

Example: `const hits = searchWords(decks.map((d) => ({ id: d.id, title: d.title, items: d.items })), 'sustain');`

Linkable URLs for other modules (home, path, search): `/vocabulary/review`, `/vocabulary/learn/<deckId>`,
`/vocabulary/deck/<deckId>?word=<itemId>`, `/vocabulary/quiz/<deckId>`, `/vocabulary/spelling?mode=choose`.

## Tests and screenshots

- `npx vitest run src/features/vocabulary`: 35 tests in `logic/logic.test.ts` and `logic/study.test.ts`
  (categories, progress, search ranking, word list filters and sorts, quiz planning and SRS grading, flash session
  reducer, prompts, review card building, spelling check / alignment / rounds / mistake keys, technique parsing).
- Typecheck: no errors in this folder.
- Screenshots in `/tmp/c9-shots/vocabulary/` (hub, search, deck, expanded word, learn front / back / end, review,
  quiz, confused, spelling landing and play, paraphrase, empty review, unknown deck; desktop and 390px, light and
  dark). Seeded SRS state for shots: `/tmp/c9-work/vocabulary/srs.json` (`shot.sh` there passes it with `--ls`).

## Notes and known gaps

- `ExerciseRunner` sessions use their own "Practise again" (same questions reshuffled only if `shuffle`); a fresh
  mix needs leaving and starting again.
- The deck screen's retry on a load error re-runs the loader in place (failed loads are evicted from the content cache).
- Review sessions cap at 200 cards; the rest stay due.
- Paraphrase technique families come from a keyword parse of free text; a content field (`techniques: string[]`)
  would make the counts exact.
- No new npm dependencies.

## Review pass (staff review, 2026-11-28)

- Fixed: a double tap or a key landing before the next render could call `useSrs.grade` twice for one card
  (ref guard in `FlashSession`); auto-repeat keys ignored; Enter now flips from anywhere, as documented.
- Fixed: the sticky rating footer overlapped the card's last lines at 390px (solid fade, label hidden on phones).
- Fixed: "Review n more" on the review end screen counted SRS cards of decks that no longer exist, so it could lead
  to "All caught up"; it now counts only cards of decks in the manifest.
- Fixed: the deck screen retry no longer reloads the whole app; "All caught up" memos no longer rerun every render.
