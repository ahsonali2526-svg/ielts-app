# Cloud Nine IELTS: architecture contract

Cloud Nine is a free, offline, no-login IELTS preparation web app. Product goals, in the owner's words:
**easy and interesting, high quality graphics, maximum data.** Everything below serves those three.

- **Easy**: one obvious next step on every screen, a guided path, zero setup, forgiving inputs, plain English.
- **Interesting**: game feel (XP, streaks, levels, badges, quests, mini-games), a mascot, instant feedback, celebration.
- **High quality graphics**: a consistent illustrated "sky at dawn" world, custom SVG art, real charts, smooth motion,
  polished light and dark themes, careful typography. Nothing may look like a default template.
- **Maximum data**: a large original content bank (tests, questions, words, model answers, lessons) loaded lazily.

This file is the contract between modules that are built in parallel. If you need something another module owns,
use the API written here; if the API is missing something, add it in YOUR module or leave a note in
`docs/handoff/<your-module>.md` rather than editing another module's files.

## 1. Stack and commands

Vite 8, React 19, TypeScript 7 (strict, `noUncheckedIndexedAccess`), Tailwind CSS 4 (CSS-first tokens in
`src/styles/index.css`), React Router 8 (`import { ... } from 'react-router'`, **hash router**), Zustand 5 (persist),
Zod 4 (content schemas), Motion 14 (`import { motion, AnimatePresence } from 'motion/react'`), lucide-react 1.x
(icons), markdown-to-jsx, canvas-confetti, Vitest 5 + Testing Library (jsdom). Fonts are self-hosted
(@fontsource-variable): Inter (UI), Plus Jakarta Sans (display), Source Serif 4 (passages).

```
cd ielts-prep
npm run typecheck          # tsc --noEmit (whole project; other modules may be mid-edit: judge YOUR files)
npx vitest run src/<your-dir>        # your unit tests
npm run content:validate -- <file>   # validate content JSON
npm run content:index      # rebuild src/content/generated/manifest.json
node tests/e2e/shot.cjs --route /your/route --out <png> [--mobile] [--dark] [--full] [--script steps.cjs]
```

`shot.cjs` starts (or reuses) ONE shared Vite dev server on port 5188 and prints console/page errors: use it to look
at your work on desktop AND `--mobile`, light AND `--dark`. Never run `vite build` while other agents are working
(it shares `dist/`); never kill the shared dev server. Do not add npm dependencies without need; if you must, say so
in your handoff note.

Hard rules: static SPA, **no backend, no network calls at runtime, no analytics, no external assets** (everything is
bundled). The app must work from `file://`-like relative hosting and inside a sandboxed iframe: relative asset URLs
only, hash routes only, and **every** use of `localStorage`, `speechSynthesis`, `SpeechRecognition`,
`navigator.mediaDevices`, `Notification`, `navigator.vibrate`, `wakeLock` must be feature-detected and wrapped in
try/catch with a graceful fallback UI. Never use `alert/confirm/prompt`.

## 2. Folder ownership

```
src/
  main.tsx  App.tsx            shell
  styles/index.css             design tokens (frozen; ask the lead for additions via handoff note)
  content/                     schema.ts validate.ts text.ts manifest.ts index.ts (frozen) + data/** (content writers)
  data/facts.json              canonical IELTS facts (band tables, criteria, requirements): from research
  lib/                         core: cx.ts storage.ts dates.ts random.ts scoring.ts gamification.ts srs.ts sound.ts
  lib/speech/                  speech: tts.ts recognition.ts recorder.ts fluency.ts
  store/                       core: profile.ts progress.ts game.ts srs.ts celebrate.ts backup.ts index.ts
  ui/                          UI kit (index.ts barrel): every primitive component
  graphics/art/                mascot, skill art, scenes, badges, empty-state art
  graphics/charts/             ChartView + chart kinds, MapDiagram, RadarChart, Heatmap, Sparkline, TrendChart, BandGauge
  engine/questions/            QuestionSetView, markSet, QuestionNav, question type meta
  engine/exercises/            ExerciseRunner, markExercise
  engine/audio/                ScriptPlayer, VoiceRecorder (UI on top of lib/speech)
  engine/writing/              WritingEditor, analyzeWriting, WritingFeedback, SelfAssess
  shell/                       AppShell (nav), router, theme, celebrations overlay, error boundary
  features/<name>/             one folder per feature; exports `routes` from routes.tsx
tests/e2e/                     shot.cjs, smoke runner
docs/                          this file, CONTENT_GUIDE.md, research/, handoff/
```

Imports use the `@/` alias (`@/ui`, `@/store`, `@/content`, `@/lib/cx`, ...). Features import from shared layers only,
never from another feature's folder (link to it by URL instead).

## 3. Design system

Tokens live in `src/styles/index.css`; read its header comment. Use **semantic utilities only**
(`bg-surface text-ink border-line bg-brand text-muted ...`), never raw palette classes such as `bg-white`,
`text-gray-600`, `bg-violet-500` (exception: `text-white` on gradients/brand fills). Dark mode then works with no
`dark:` variants.

- **Skill colour scopes**: wrap a subtree in `skill-listening | skill-reading | skill-writing | skill-speaking |
  skill-vocabulary | skill-grammar | skill-mock | skill-games | skill-guide | skill-brand`; inside it use `bg-skill`,
  `bg-skill-soft`, `text-skill`, `text-skill-ink`, `border-skill`, `bg-linear-to-br from-skill-from to-skill-to`.
  `<Page skill="reading">` sets the scope for a whole screen.
- **Shape**: cards `rounded-3xl`, controls `rounded-2xl`, chips `rounded-full`; generous padding (`p-5`/`p-6`).
- **Type**: headings `font-display font-extrabold tracking-tight`; numbers `font-display tabular`; body Inter;
  reading passages use the `.passage` class (serif). Minimum body size 15px; never below 12px.
- **Elevation**: `shadow-card` (resting), `shadow-raised` (hover / floating), `shadow-pop` (modals), `shadow-glow`.
- **Motion**: purposeful and quick (150-350ms). Use `motion` for enter/exit and layout, CSS `animate-*` tokens
  (`animate-pop`, `animate-rise`, `animate-float`, `animate-wiggle`) for small touches. Respect reduced motion: the
  CSS kill-switch is global; for JS-driven motion check `useReducedMotion()` from `@/ui`.
- **Layout**: mobile-first. Must be great at 390px wide and at 1280px+. Phone: bottom tab bar + single column.
  Desktop: left sidebar + roomy multi-column content (max content width ~1120px). Touch targets >= 44px.
- **Accessibility**: WCAG 2.2 AA contrast, visible focus (global ring exists), semantic HTML, `aria-*` on custom
  widgets, full keyboard operation, labels on icon buttons, no information by colour alone (pair with icon/text).
- **Voice**: friendly, short, encouraging, British spelling. Never em dashes in UI copy; use commas, colons or
  full stops. Never say "simply" or "just". The mascot is **Nimbus**, a cheerful little cloud.
- **Icons**: `lucide-react` (import individually). Illustrations: `@/graphics/art`. No emoji as icons in UI chrome.

### UI kit (`@/ui`): the kit agent implements at least these exports

`cx` (re-export of `@/lib/cx`), `Button` (variant `primary|skill|soft|outline|ghost|danger`, size `sm|md|lg`, `icon`,
`iconRight`, `loading`, `full`, `to` renders a router link), `IconButton` (`label` required), `Card` (`tone`
`surface|soft|skill|gradient`, `interactive`, `padding`), `Badge` (tone `neutral|brand|skill|good|bad|warn|info|gold`),
`Chip` + `FilterChips`, `ProgressBar`, `ProgressRing` (children = centre content), `Tabs` (`pill|underline`),
`Segmented`, `Modal`, `Sheet`, `ConfirmDialog`, `Tooltip`, `toast` + `Toaster`, `Input`, `Textarea`, `Select`,
`Switch`, `Checkbox`, `RadioCard`, `Slider`, `SearchInput`, `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`,
`Page` (props `skill`, `width: 'narrow'|'default'|'wide'`), `PageHeader` (`title`, `subtitle`, `back`, `actions`,
`art`), `SectionTitle`, `Stat`, `Accordion`, `Prose` (`md` string -> `.prose-c9`), `BandBadge` (`band`),
`Feedback` (`state: 'correct'|'wrong'|'info'`), `TimerPill` + `useCountdown` + `useStopwatch`, `Dots`/`Stepper`,
`Kbd`, `Divider`, `useReducedMotion`, `useMediaQuery`, `useIsMobile`, `SkillKey` type + `SKILL_META`
(label, icon, route, scope class for: listening, reading, writing, speaking, vocabulary, grammar, mock, games, guide).
The gallery route `/kit` shows every component in every state.

## 4. Content layer (`@/content`): frozen API

- `manifest` (see `src/content/manifest.ts`): light index for list screens, including `manifest.counts` (headline
  totals) and `manifest.mockTests`.
- Loaders (lazy, cached): `loadReading(id)`, `loadListening(id)`, `loadDeck(id)`, `loadGrammar(id)`, `loadTask1(id)`,
  `loadLetter(id)`, `loadTask2(id)`, `loadBandSample(id)`, `loadPart1(id)`, `loadCueCard(id)`, `loadArticle(id)`,
  `loadStudyPlan(id)`, and whole-collection loaders `loadAllDecks()`, `loadConfused()`, `loadSpelling()`,
  `loadParaphrase()`, `loadMistakes()`, `loadPronunciation()`, `loadFaq()`, `loadMyths()`, `loadTips()`,
  `loadAllTask1()`, `loadAllLetters()`, `loadAllTask2()`, `loadAllBandSamples()`, `loadAllPart1()`,
  `loadAllCueCards()`, `loadAllArticles()`, `loadAllStudyPlans()`.
- `useContent(() => loadX(id), [id])` -> `{ data, loading, error }`. Always render `Skeleton` while loading and
  `ErrorState` on error; always handle an EMPTY manifest list with `EmptyState` (content arrives over time).
- Types: import from `@/content` (`ReadingSet`, `QuestionGroup`, `VocabItem`, `Exercise`, `ChartSpec`, ...).
- Runtime constants (`TOPICS`, `QUESTION_TYPES`, `ESSAY_TYPES`, `PROCESS_ICONS`, `MAP_POINT_ICONS`, ...): import
  from `@/content` or `@/content/constants`. App code must never import runtime values from `@/content/schema` or
  `@/content/validate` (that would bundle the zod schema library); `import type` from them is fine.
- Text helpers: `@/content/text` (`wordCount`, `matchesAnswer`, `normalizeAnswer`, `paragraphs`, `sentences`).
- Facts: `import facts from '@/data/facts.json'` (band tables, criteria descriptors, CEFR/CLB, requirements).

## 5. State (`@/store`): owned by core

All stores are Zustand with `persist` on a safe storage (falls back to memory when `localStorage` throws). Persist
keys: `c9.profile`, `c9.progress`, `c9.game`, `c9.srs` (version 1; `merge` must deep-merge persisted state over
defaults so partial/old data never crashes). Dates: `dayKey()` = local `YYYY-MM-DD`.

```ts
// profile.ts
type Module = 'academic' | 'general';
interface Profile { name: string; module: Module; targetBand: number; currentBand: number | null;
  testDate: string | null; dailyGoalMin: number; onboarded: boolean; createdAt: string; avatar: number }
interface Settings { theme: 'system' | 'light' | 'dark'; sound: boolean; motion: 'system' | 'full' | 'reduce';
  fontScale: 1 | 1.1 | 1.2; ttsRate: number /* 0.7..1.2 */; ttsAccent: 'auto' | Accent; hints: boolean }
useProfile: { profile; settings; updateProfile(patch); updateSettings(patch) }

// progress.ts
type ActivityKind = 'listening'|'reading'|'writing'|'speaking'|'vocabulary'|'grammar'|'mock'|'game'|'guide';
interface Attempt { id: string; kind: ActivityKind; refId: string; title: string; at: number; seconds: number;
  correct?: number; total?: number; band?: number; xp: number; mode?: string; detail?: Record<string, unknown> }
interface MistakeEntry { key: string; kind: ActivityKind; refId: string; title: string; tag?: string;
  prompt: string; given: string; expected: string; explanation: string; at: number; resolved: boolean }
useProgress: {
  attempts: Attempt[];                       // newest first, capped
  best: Record<string, { pct: number; at: number; count: number }>;   // key `${kind}/${refId}`
  done: Record<string, number>;              // key -> timestamp (lessons read, articles, cards practised)
  bookmarks: Record<string, number>;
  mistakes: MistakeEntry[];
  drafts: Record<string, { text: string; at: number }>;
  inProgress: Record<string, { answers: Record<number, string>; elapsed: number; at: number }>;
  recordAttempt(a: Omit<Attempt, 'id' | 'at' | 'xp'> & { xp?: number }): Attempt;  // awards XP, updates best/streak, fires celebrations
  markDone(key: string): void; toggleBookmark(key: string): void;
  addMistakes(list: Omit<MistakeEntry, 'at' | 'resolved'>[]): void; resolveMistake(key: string): void;
  saveDraft(key: string, text: string): void; saveInProgress(key, state): void; clearInProgress(key): void;
}
// pure selectors exported next to the store:
skillStats(attempts): Record<ActivityKind, { attempts: number; minutes: number; avgPct: number | null; lastAt: number | null }>
estimateBands(attempts, module): { listening: number|null; reading: number|null; writing: number|null; speaking: number|null; overall: number|null }

// game.ts
useGame: { xp: number; days: Record<string, { xp: number; seconds: number; activities: number }>;
  streak: { current: number; best: number; lastDay: string | null; freezes: number };
  badges: Record<string, number>; counters: Record<string, number>;
  addXp(amount: number, opts?: { seconds?: number; kind?: ActivityKind }): void;   // rolls streak, checks badges, celebrates
  bump(counter: string, by?: number): void }
// lib/gamification.ts (pure): levelFor(xp) -> { level, title, floor, next, progress }, xpFor(attempt), BADGES: BadgeDef[],
// goalToday(days, dailyGoalMin) -> { seconds, target, pct, done }, weekActivity(days), dailyQuests(dayKey, profile) ...

// srs.ts  (vocabulary spaced repetition; card key `${deckId}/${itemId}`)
interface CardState { due: number; interval: number; ease: number; reps: number; lapses: number;
  stage: 'learning' | 'review' | 'mastered'; lastAt: number }
useSrs: { cards: Record<string, CardState>; log: Record<string, { reviews: number; fresh: number }>; newPerDay: number;
  grade(key: string, rating: 'again' | 'hard' | 'good' | 'easy'): CardState; forget(key: string): void; setNewPerDay(n): void }
dueKeys(cards, now?, deckId?): string[];  deckStats(cards, deckId, itemIds): { fresh, learning, review, mastered, due }

// celebrate.ts (event bus, not persisted): celebrate({ type: 'xp'|'level'|'badge'|'streak'|'goal'|'perfect', ... }); useCelebration(listener)
// backup.ts: exportAll(): string; importAll(json: string): { ok: boolean; error?: string }; resetAll(): void
```

`lib/scoring.ts`: `rawToBand(kind: 'listening'|'readingAcademic'|'readingGeneral', correct, total = 40)` (scales
partial sets to /40), `overallBand(l, r, w, s)` (official rounding), `writingBand(task1, task2)` (task 2 double
weight), `roundHalf(x)`, `bandColor(band)`, `bandLabel(band)`.

## 6. Engines (shared interactive building blocks)

```ts
// @/engine/questions
type Answers = Record<number, string>;        // question number -> response ("B", "TRUE", "iv", typed text)
<QuestionSetView groups answers onChange={(n, value) => ...} mode="answer" | "review" result?={MarkResult}
   offset?={0} paragraphLabels?={[...]} onShowEvidence?={(quote, n) => ...} activeQuestion? onActiveQuestion? />
markSet(groups, answers): MarkResult   // { total, correct, items: Record<number, { ok, given, expected: string[], type, groupId }>, byType }
<QuestionNav groups answers result? flagged? active onSelect offset? />      // numbered palette
QUESTION_TYPE_META: Record<QuestionType, { label: string; short: string; tip: string }>
// multiple-select groups: the chosen letters are stored in the group's item slots in ascending letter order.

// @/engine/exercises
<ExerciseRunner exercises title? shuffle? onFinish={(r: { correct; total; seconds; wrong: Exercise[] }) => ...} />
markExercise(exercise, response): boolean

// @/engine/audio
<ScriptPlayer scenario speakers script mode="exam" | "practice" onEnded? onTurn?={(index) => ...} />  // TTS playback, multi-voice
<VoiceRecorder maxSeconds onRecorded={(r: { url?: string; seconds: number; transcript?: string }) => ...} />
useSpeak(): { speak(text, opts?), stop(), speaking, supported }      // one-off word / sentence playback

// @/engine/writing
<WritingEditor value onChange minWords targetMinutes storageKey? />
analyzeWriting(text, task: 'task1' | 'task2' | 'letter'): WritingAnalysis
<WritingFeedback analysis task />      <SelfAssess kind="writing-task1" | "writing-task2" | "speaking" onResult={(band) => ...} />
```

## 7. Routes (hash router). Each feature exports `routes: RouteObject[]` from `src/features/<name>/routes.tsx`

| Route | Feature folder |
|---|---|
| `/welcome` (no nav chrome) | `onboarding` |
| `/` dashboard | `home` |
| `/path` guided learning path | `path` |
| `/listening`, `/listening/:id` | `listening` |
| `/reading`, `/reading/:id` | `reading` |
| `/writing`, `/writing/task1/:id`, `/writing/letter/:id`, `/writing/task2/:id`, `/writing/samples`, `/writing/samples/:id` | `writing` |
| `/speaking`, `/speaking/part1/:id`, `/speaking/cue/:id`, `/speaking/pronunciation`, `/speaking/simulator` | `speaking` |
| `/vocabulary`, `/vocabulary/deck/:id`, `/vocabulary/learn/:id`, `/vocabulary/review`, `/vocabulary/quiz/:id`, `/vocabulary/confused`, `/vocabulary/spelling`, `/vocabulary/paraphrase` | `vocabulary` |
| `/grammar`, `/grammar/:id`, `/grammar/mistakes` | `grammar` |
| `/mock`, `/mock/:id`, `/mock/result/:attemptId` | `mock` |
| `/games`, `/games/:gameId` | `games` |
| `/guide`, `/guide/article/:id`, `/guide/faq`, `/guide/myths` | `guide` |
| `/tools`, `/tools/band-calculator`, `/tools/study-plan`, `/tools/requirements`, `/tools/test-day` | `tools` |
| `/progress` (stats, history, mistakes, achievements) | `progress` |
| `/settings` | `settings` |
| `/kit` component gallery (dev) | `ui` kit |

Route components are lazy (`lazy: () => import('./Screen').then((m) => ({ Component: m.Screen }))`) so one broken
feature never breaks the others. Every screen: sets `document.title`, has a `PageHeader` with a back affordance on
detail screens, works with an empty content bank, and never throws on missing ids (show `ErrorState` with a way back).

## 8. Recording activity (every practice screen must do this)

On finishing any activity call `useProgress.getState().recordAttempt({ kind, refId, title, seconds, correct, total,
band?, mode?, detail? })` once. It awards XP, updates the streak, daily goal, best scores and badges, and triggers
celebrations. Add wrong answers to the mistakes log with `addMistakes([...])` so the learner can review them in
`/progress`. Mark read-only items (articles, lessons, model answers studied) with `markDone(key)`.
Keys are `${kind}/${refId}` (e.g. `reading/ac-t01-p1`, `grammar/present-perfect`, `guide/overview-format`).

## 9. Quality bar

- TypeScript strict with no `any` and no `@ts-ignore`; no unused exports left behind; components under ~300 lines.
- Unit tests for pure logic (marking, scoring, SRS, analysis). UI: verify by screenshots at 390px and 1280px, light
  and dark, and fix what looks off: spacing, overflow, truncation, contrast, empty states.
- Comments explain *why*, briefly. No TODOs left in shipped code.
- Write a short `docs/handoff/<module>.md`: what you built, the public API, anything another module should know.
