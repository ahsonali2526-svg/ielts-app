# Shell handoff: app frame, navigation, theme, search, celebrations (`src/shell/**`, `src/App.tsx`, `src/main.tsx`, `index.html`)

The frame every screen lives in. Features keep exporting `routes` from `src/features/<name>/routes.tsx`; the router
composes them exactly as before, plus the dev galleries (`/kit`, `/dev/*`), inside one shell.

## What you get without doing anything

| Thing | Behaviour |
|---|---|
| **Desktop (>= 1024px)** | Fixed left sidebar: Logo, search, then the nav in four groups (`NAV_SECTIONS` in `nav.ts`): Home and Learning path; "Practise" (Listening, Reading, Writing, Speaking, Mock tests); "Learn" (Learn, the hub, then Vocabulary, Grammar, Guide, Games); and, after a divider with no heading, Progress, Tools and Settings. The active item is lit in its section's skill colour (gradient icon tile + soft background that slides between items). A status card at the bottom: StreakFlame, LevelEmblem, level title, XP bar, "12 days · 60 XP to go"; it links to `/progress`. Collapsible to icons (remembered per browser). On laptop-height screens (<= 900px) rows get denser and search moves into the logo row, so the whole nav fits without scrolling at 1280 x 800. |
| **Phone and tablet** | Sticky top bar (Logo, streak chip, XP chip, search) and a bottom tab bar (Home, Practise, Learn, Progress, More) that respects the home-indicator inset and has a sliding pill on the active tab. Home, Learn and Progress open their screens directly (Learn opens the `/learn` hub). Practise opens a sheet of the four skills plus Mock tests (`PRACTISE_IDS`), with SkillArt and live content counts ("35 passages"); More opens a sheet of Learning path, Tools and Settings (`MORE_IDS`); the learning path is also one tap away on Home. Which tab is lit comes from `activeTab()`: the Learn tab stays lit inside Vocabulary, Grammar, Guide and Games (`LEARN_IDS`), Practise inside the skills and mock tests, More inside the path, tools and settings. The Practise, Learn and More tabs take the colour of the section you are in. |
| **Backdrop** | `.sky` gradient with a faint layer of slow clouds (stars at night) in the top band only, kept off the heading area, behind everything. |
| **First run** | `profile.onboarded === false` redirects every route to `/welcome` (except `/welcome`, `/kit`, `/dev/*`), with `state.from` set to where the learner was going. |
| **No chrome** | `/welcome` never shows navigation. Any screen can hide it while mounted with `useChrome({ hidden: true })` (see below). |
| **Theme** | `settings.theme` -> `<html data-theme>` (system follows `prefers-color-scheme` live), `settings.motion` -> `<html data-motion>` (`full` / `reduce`, absent for system), `settings.fontScale` -> `--font-scale`, and every `<meta name="theme-color">` is kept in sync. An inline script in `index.html` does the same before first paint (reads `c9.profile` defensively), so there is no flash of the wrong theme. |
| **Route changes** | Scroll to top on a new page (only when the path changes, so query-string filters and tabs keep their place); back/forward restore the old position. Focus moves to the new screen's `<h1>` (made `tabindex="-1"`) unless the screen already focused one of its own fields. A quick fade and rise transition (off under reduced motion; the wrapper ends with `transform: none`, so screens' `position: fixed` bars are not trapped). A fallback tab title from the nav ("Reading · Cloud Nine IELTS") until the screen sets its own. |
| **Loading** | First load of a lazy route shows a skeleton page inside the chrome (`hydrateFallbackElement`); later lazy loads show a slim progress bar at the top after 140ms; `<Suspense>` around the outlet shows the same skeleton for `React.lazy` inside screens. Never a blank page. |
| **Errors** | One route-level boundary inside the chrome: Nimbus (sad), `ErrorState` with the error in small print, "Try again" and "Back to home". A stale chunk after an update says "A newer version is ready" and offers Reload. A 404 response or unknown path shows the friendly "This page has floated away" screen with Home and Search. |
| **Search** | Cmd/Ctrl+K anywhere, `/` outside text fields, or any search button opens the command palette (see below). |
| **Celebrations** | The shell listens to the celebrate bus and shows every event (see below). |
| **Toasts** | `<Toaster />` is mounted once. Use `toast.*` from `@/ui`. |
| **Storage** | After onboarding the shell asks once for `navigator.storage.persist()` (feature-detected, silent). If `storageStatus()` is `'memory'` (private mode, blocked storage) it shows one info toast explaining progress will not survive closing the tab. |
| **index.html** | Links `manifest.webmanifest`, `apple-touch-icon`, favicon, light/dark `theme-color` pair, `color-scheme`, and a small branded preboot (logo + "Loading Cloud Nine…") in the right theme. `<html>` has scroll padding for the sticky bars (WCAG 2.4.11: focused controls are not hidden under them). |

## Public API (`@/shell`)

```ts
import { useChrome, openSearch, closeSearch, Placeholder, NAV_ITEMS, activeNavId, navItem } from '@/shell';
import type { ChromeOptions, ChromeState, NavId, NavItem } from '@/shell';
```

### `useChrome(options?: { hidden?: boolean }): { hidden: boolean }`

Hide the sidebar, top bar and tab bar while the calling component is mounted (and `hidden` is true). Requests are
counted: the chrome returns when the last one is released. It uses a layout effect, so the navigation is gone before
the screen's first paint. Outside the shell (unit tests, galleries) it is a no-op. The search shortcut is off while
the chrome is hidden. Celebrations and toasts still work.

```tsx
// src/features/mock/MockTest.tsx: full screen only while the test is running; results keep the navigation.
function MockTest() {
  const [phase, setPhase] = useState<'intro' | 'running' | 'done'>('intro');
  useChrome({ hidden: phase === 'running' });
  ...
}
```

`/welcome` hides the chrome by route already; the onboarding screens do not need to call it.

### `openSearch(query?: string): void` / `closeSearch(): void`

Open the global palette from any screen, optionally pre-filled.

```tsx
<Button variant="outline" icon={Search} onClick={() => openSearch()}>Search everything</Button>
<Button variant="ghost" onClick={() => openSearch('present perfect')}>Find lessons on this</Button>
```

### `<Placeholder name="Reading set" />`

The stand-in every feature stub uses. It now looks finished: the section's skill colour, SkillArt, the real size of
the section's content bank from the manifest ("35 passages · 466 questions · 31,294 words to read"), a "Nimbus is
building this screen" card with Home and Search, and a back link on detail routes. Replace it with your screen.

### Nav model (read-only)

```ts
NAV_ITEMS: readonly NavItem[]   // { id, label, to, icon, scope, group, blurb, art? } in sidebar order
activeNavId(pathname): NavId | null   // '/reading/ac-t01-p1' -> 'reading'; '/pathway' -> null (segment aware)
navItem(id): NavItem
```

Inside the shell, `nav.ts` also holds the grouping (not in the public barrel):

```ts
NAV_SECTIONS                      // sidebar groups: main (no heading), practise ('Practise'), learn ('Learn'), account (no heading)
PRACTISE_IDS                      // phone Practise sheet: listening, reading, writing, speaking, mock
LEARN_IDS                         // light the phone Learn tab: learn, vocabulary, grammar, guide, games
MORE_IDS                          // phone More sheet: path, tools, settings
activeTab(pathname): TabId | null // 'home' | 'practise' | 'learn' | 'progress' | 'more'
```

Use these if a screen wants the same labels, icons or blurbs as the navigation (a home grid, a "where next" card).

## Search palette

- Indexes every app section and sub-page (flashcard review, confusing words, model answers by band, pronunciation,
  speaking simulator, FAQ, myths), the four tools, and the whole content manifest: reading and listening sets,
  Task 1 visuals, essay questions, letters, band samples, Part 1 topics, cue cards, vocabulary decks, grammar
  lessons, mock tests, guide articles and study plans. Titles plus keywords (topic, blurb, question types, accents,
  essay type...), so "true false not given", "map", "dark mode" or "visa" all find something.
- Ranking: every typed word must match; exact and prefix title matches first, word starts beat substrings, small
  typos are forgiven ("lisening", "gramar"), app sections get a nudge, shorter titles win ties. Groups are ordered by
  their best hit, at most six hits each; the typed words are highlighted.
- Keyboard: arrows move (wrapping), Enter opens, first Esc clears, second Esc closes. ARIA combobox + listbox with
  `aria-activedescendant`. Empty query shows "Jump to" (sections and tools) and a few suggested searches.
- Routes come from the route table. Study plans open `/tools/study-plan?plan=<id>`: **tools team**, read the `plan`
  search param to preselect it (it is harmless if ignored).

## Celebrations

Call `recordAttempt` / `addXp` / `markDone` as the core handoff says; the shell shows what the game store announces.
**Do not build your own level-up, badge or streak pop-ups.**

| Event | Shown as |
|---|---|
| `xp` (activity) | Floating "+46 XP" chip with the XpGem: top of the content area on desktop, above the tab bar on phones. XP arriving together merges ("+25" and "+10" read "+35"). |
| `level` | Modal: LevelEmblem on a glow, "Level 7", title, altitude, the next stop; big confetti burst; `levelup` sound. |
| `badge` | Modal: BadgeArt (tier), "Badge unlocked", title and how it was earned, "See all badges" (to `/progress`); confetti; `complete` sound. |
| `goal` | Modal: Nimbus cheering, "Daily goal reached", minutes, current streak; small confetti. |
| `streak`, `perfect`, `xp` from a quest | Toasts (StreakFlame / sparkles / XpGem with "+20 XP"). |

Order and pacing: chip first, then the modals one at a time (each waits for the learner, with a short gap between),
then the toasts together; toasts never sit on top of a modal. Duplicates are dropped; more than four modals at once
(an imported backup) shows the first four and "Plus N more on your Progress page". Everything is dismissible
(button, Esc, backdrop). Reduced motion: no confetti, no movement, the same content. Sounds follow the sound setting
(through `@/lib/sound`). Confetti uses its own canvas without a worker and is skipped where canvas is blocked.

## Notes for other modules

- **Every screen**: render one `<h1>` (the kit's `PageHeader` does): it is where focus lands after navigation. Wrap
  in `<Page>`: its bottom padding already clears the phone tab bar.
- **Sticky elements in screens**: on phones the top bar is sticky at `3.5rem + env(safe-area-inset-top)`. Put your
  own sticky bar below it (`top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-0`) or hide the chrome.
- **Layers** (z-index): sidebar / top bar / tab bar 40, modals and sheets 60 (kit), navigation progress 70, XP chip
  75, toasts 80 (kit), confetti 90.
- **Keyboard**: the shell owns Cmd/Ctrl+K and `/` (outside inputs). A screen that needs `/` for itself should handle
  it on its own element and call `event.preventDefault()`; the shell ignores prevented events.
- **Onboarding**: finish with `updateProfile({ onboarded: true, ... })` then `navigate(location.state?.from ?? '/',
  { replace: true })`. The persistent-storage request runs by itself afterwards.
- **Settings**: write `updateSettings({ theme, motion, fontScale })`; the shell applies it at once (no reload).
- **Query-string state** (filters, tabs) does not scroll the page to the top; a new path does.
- **Route transitions** remount the screen when the path changes (`/reading/a` -> `/reading/b` starts fresh).
- **Lead / art**: the browser `theme-color` is now the top of the sky (`#e3e8ff` light, `#121a3b` dark) so the
  status bar melts into the page; `public/manifest.webmanifest` still says `#6d5ef5` for the installed app's splash.
  Either is fine; change the manifest only if you want them to match.

## Files

```
router.tsx            composes every feature's routes + dev galleries inside AppShell and one error/loading boundary
AppShell.tsx          layout, first-run redirect, search shortcut, storage care, route transition
Sidebar.tsx           desktop nav + status block            MobileNav.tsx   top bar, tab bar (Home, Practise, Learn, Progress, More), Practise and More sheets
nav.ts                nav model and pure route rules         chrome.tsx      ChromeProvider + useChrome
theme.ts              pure appearance rules                  ThemeController.tsx  applies them (mounted in App.tsx)
useRouteEffects.ts    title, scroll, focus                   RouteStates.tsx PageSkeleton, NavProgress, NotFound, RouteError, ShellError
SkyDecor.tsx          decorative cloud and star layer        Placeholder.tsx stand-in screen for unbuilt features
contentStats.ts       "what's inside" numbers per section    status.ts       streak / level / XP for the chrome
persist.ts            navigator.storage.persist once         prefs.ts        sidebar collapsed preference
search/               searchIndex.ts (pure index + ranking), searchStore.ts (open state), SearchPalette.tsx
celebrations/         queue.ts (pure reducer), CelebrationLayer.tsx, CelebrationModal.tsx, confetti.ts
index.ts              public barrel
```

## Tests

93 tests in 9 files: `npx vitest run src/shell`.

- `nav.test.ts`: segment-aware active matching for every section and look-alike paths, phone tab grouping, sheet
  coverage, fallback titles, first-run redirect and its exemptions, chrome-hidden routes.
- `theme.test.ts`: theme resolution, motion attribute, text-scale snapping, `applyAppearance` on the DOM, and the
  **inline script in `index.html` run against the same cases** (plus broken JSON and throwing storage).
- `search.test.ts`: the index covers every manifest section with route-table routes, ranking (sections first for
  their own name, real titles, keyword hits, typos, every-word rule, exact > prefix > shorter), grouping,
  highlighting.
- `queue.test.ts`: classification, chip merging and stale timers, a real `recordAttempt` burst played in calm order,
  toasts held behind modals, dedupe, the modal cap and overflow note.
- `persist.test.ts`: asks once, skips when already persistent, silent when missing or throwing.
- `contentStats.test.ts`: headline numbers, fallbacks, zero filtering, formatting.
- `shell.test.tsx` (components): `useChrome` counting, first-run redirect with no chrome, dev routes exempt,
  current-section marking and title, the error boundary (Nimbus, error text, Back to home) and 404, the celebration
  layer (level card opens and closes, XP chip merges, a streak toast waits for the badge card), and the palette
  (finds a reading set whose title is read from the manifest at test time, so renamed content never breaks it; Enter navigates, arrow keys move `aria-activedescendant`, no-results state).

Also run: `node tests/e2e/run.cjs` visits all 110 route variants on desktop and phone: clean (no console errors, no
horizontal overflow). Screenshots of every state (desktop and phone, light and dark, sheets, palette, each
celebration, 404, collapsed sidebar, first run): `/tmp/c9-shots/shell/` (final set in `/tmp/c9-shots/shell/final/`).

Latest review screenshots (Home, Reading, /kit, 404, palette, More sheet; desktop and phone, light and dark):
`/tmp/c9-shots/shell/r2/`. While a feature's `routes.tsx` imports a screen file that does not exist yet, Vite's
import analysis fails for the whole app (the static route imports in `router.tsx` are part of the contract). The
shell cannot guard against that; screenshots of the shell in that state can be taken with a private Vite instance
that stubs missing feature imports: `/tmp/c9-work/shell/vite.stub.config.mts` (port 5237) and
`C9_PORT=5237 NODE_PATH=/opt/node-tools/node_modules node /tmp/c9-work/shell/shot.cjs ...`.

Search icons: content rows use their kind's icon; app pages use their nav icon, and a sub-page such as
`/writing/samples` borrows its section's icon (never a generic magnifier).

No npm dependencies were added.

## Known gaps

- Swipe gestures between tabs are not implemented (the tab bar and sheets cover navigation).
- The focus-to-heading step skips when a dialog is open at the moment of navigation; the dialog returns focus itself.
- Back/forward scroll restoration is kept in memory for the session only (not across reloads).
