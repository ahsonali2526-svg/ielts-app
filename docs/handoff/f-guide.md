# Feature handoff: guide (`src/features/guide/**`)

## Routes (lazy, absolute; `routes` export unchanged)

| Path | Screen | What it does |
|---|---|---|
| `/guide` | `GuideHub` | "Start here" trio (then "Up next", then "All read"), FAQ and Myths doorway cards, tip of the day, search across titles and summaries (`?q=`), section chips (`?shelf=`), one illustrated shelf per section (Overview, Listening, Reading, Writing, Speaking, Vocabulary and Grammar, Study, Test day) with numbered article cards, minutes and read ticks. Search with no article hits points to matching FAQ answers. |
| `/guide/article/:id` | `ArticleScreen` | `Prose` reading layout, top reading progress bar, key points box, minutes left ring, text size (remembered), "On this page" contents, "Mark as read", previous / next within the shelf, "Practise this question type" for articles with `questionType`. Skeleton, not-found and retry states. |
| `/guide/faq` | `FaqScreen` | Searchable (`?q=`, highlights matches, opens every panel when 3 or fewer match) multi-open `Accordion`, grouped by category with chips (`?cat=`, counts follow the search; empty topics greyed out except the selected one). When only the answer matches, a closed panel shows a highlighted excerpt of it under the question. A topic with no hits offers "See N in all topics" instead of a dead end. Side cards link to Myths and the guide. |
| `/guide/myths` | `MythsScreen` | 3D flip cards (Myth front, Truth back; both faces share one grid cell so cards never jump), "Busted" stamp that thumps on with sparkles, flip sound + haptic, category chips (`?cat=`), progress card with one primary "Bust the next myth" (scrolls to and flips the next unbusted card) and "Start again". Reduced motion: instant flip, no stamp animation. |

Every screen: `<Page skill=...>`, `PageHeader` with Nimbus / skill art, document title, skeletons, `ErrorState` with retry, `EmptyState` when the bank is empty, `FactsNote` ("Facts last checked on ..." from `src/data/facts.json` `lastVerified`, hidden when missing).

## Recording (ARCHITECTURE.md section 8)

- Article "Mark as read": `recordGuideOnce(id, title, seconds)` -> one `recordAttempt({ kind: 'guide', refId: id, mode: 'read' })` then `markDone('guide/<id>')`; never pays twice.
- Myths: busting is a per-browser convenience (`safeStorage` key `c9.guide.mythsBusted`, not in backups, no XP per card). Busting all of them records once: `recordGuideOnce('myths-all', 'Myths vs facts', seconds, 'myths')` (so `done['guide/myths-all']` is set) with a toast.
- FAQ records nothing.

## Public API (all in `src/features/guide`)

```ts
export const routes: RouteObject[];                                 // routes.tsx
export function recordGuideOnce(refId: string, title: string, seconds: number, mode?: string): boolean; // record.ts
// logic.ts (pure, unit tested)
SHELVES, shelfDef(id), shelfIdFor(section), isShelfId(v), buildShelves(articles): Shelf[]
guideKey(refId) -> 'guide/<refId>', isRead(done, id), countRead(list, done), nextUnread(list, done, exceptId?)
STARTER_IDS, startHere(articles, count = 3)
neighbours(articles, id): { shelf, index, total, prev?, next? } | undefined
practiseTarget(entry, { reading, listening }): { hub, type, count, to } | null   // to = '/reading?type=<t>' etc.
tableOfContents(md): { id, text }[]
normalise, queryWords, searchArticles(list, query), highlightParts(text, query)
FAQ_CATEGORIES, MYTH_CATEGORIES, categoryLabel, groupByCategory, categoryCounts, filterItems, flattenPacks, paragraphsOf
formatMinutes(total), readingSeconds(elapsedMs, minutes)
MYTHS_REF_ID = 'myths-all', parseIdList(raw), bustedCount(items, busted), faqAutoOpen(results, query)
matchSnippet(text, query, radius = 60): string | null   // excerpt around the first typed word, cut on spaces, with …
// parts.tsx
ShelfArt, FlipCardsArt, BubblesArt, Highlight, ArticleCard, FactsNote, factsCheckedDay(source?)
```

Example, linking to an article and showing whether it is read:

```tsx
const read = useProgress((s) => isRead(s.done, 'overview-format'));
<Button to="/guide/article/overview-format">{read ? 'Read again' : 'Read the format guide'}</Button>
```

Deep links other modules can use: `/guide?q=band`, `/guide?shelf=writing`, `/guide/faq?q=retake`, `/guide/faq?cat=results`, `/guide/myths?cat=speaking`.

## Notes for other modules

- Reading and listening hubs: "Practise this question type" links to `/reading?type=<QuestionType>` or `/listening?type=<QuestionType>`. Please honour `?type=` as a pre-selected filter.
- Everything derives from the manifest; new article sections fall onto Overview until added to `SHELVES`.
- Tests: `npx vitest run src/features/guide` (29 tests).
- Search boxes on the hub and FAQ follow `?q=` when it changes from outside (back button, deep link) while staying in sync with typing.
- Myths: "Bust the next myth" ignores repeat taps while it scrolls, its timer is cleared on unmount and on "Start again", and flips read live state (no stale closures). Reduced motion: instant scroll and flip. Faces carry the `-webkit-` backface prefix for Safari.
- Article: `ArticleBody` is keyed by id, so moving to the next article resets the reading timer and the celebration.
- Screenshots: `/tmp/c9-shots/guide/` (hub, article, faq, myths; desktop and mobile, light and dark, plus flipped card). Review shots are in `/tmp/c9-shots/guide/review/`. The shared dev server (5188) was failing to start the app because of other modules' missing files, so they were taken on a private server (`/tmp/c9-work/guide/serve.mjs`, port 5297, stubs missing route modules).
