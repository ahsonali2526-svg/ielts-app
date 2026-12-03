# Settings handoff (`src/features/settings/**`)

Route **`/settings`** (lazy, `routes.tsx` exports `routes`). One screen of six grouped cards. Every control writes
to its store the moment it changes and a small "Saved" toast confirms it (one toast id, updated in place; sliders
and the name field wait for a pause). There is no Save button.

| Card | What it does | Store / layer used |
|---|---|---|
| Profile | Nimbus summary chip row, name, Academic / General Training radio cards, target and current band steppers (half bands, "Not sure"), test date (with "Not booked yet"), daily goal (5/10/20/30 + any odd value from onboarding), "Redo the welcome setup" -> `/welcome` | `useProfile.updateProfile` |
| Appearance | Theme cards with live SVG miniatures (Auto split diagonally, Light dawn, Dark night), text size (Standard / Large / Larger) with a sample sentence, motion (Auto / Full / Reduced) | `updateSettings({ theme, fontScale, motion })`, applied by the shell |
| Sound and voice | Sound effects switch (plays a chime when turned on), preferred accent (select lists per-accent voice counts on this device), speech speed slider (0.7 to 1.2), "Test the voice" panel (English voice count, accent badges, plays a test-like sentence in the chosen accent and speed), microphone check (8 s live level meter, plain verdict, nothing recorded) | `@/engine/audio` `useSpeak`, `accentLabel`; `@/lib/speech` `loadVoices`, `onVoicesChanged`, `describeVoice`, `createRecorder`, `getSpeechSupport`; `@/lib/sound` `play` |
| Learning | New words per day slider (0 to 50) + quick picks, what that pace means for the whole word bank (`manifest.counts.vocabItems`), new words left today; hints switch | `useSrs.setNewPerDay`, `newLeftToday`; `updateSettings({ hints })` |
| Your data | Device totals (activities, XP, words, days) + storage used (memory-mode warning); Download backup (Blob + anchor, feature-detected; "maybe" inside frames offers Copy); Copy to clipboard (async API, then execCommand fallback); restore from a file or pasted text: checked first (friendly errors), then a confirm dialog comparing backup vs device and warning when the backup has less progress; Reset all progress behind typing RESET (offers a backup first), then `/welcome` | `exportAll`, `importAll`, `resetAll`, `backupFileName`, `storageUsage`, `formatBytes` |
| About | Logo, app name and version (from package.json), every total in `manifest.counts` (8 headline tiles, "Show all N totals"; unknown new keys appear automatically, zero/missing are hidden, empty manifest shows an EmptyState), facts last-checked date (`facts.json.lastVerified`), privacy note, independence disclaimer (not affiliated with or endorsed by the IELTS partners; all material original) | `manifest`, `@/data/facts.json` |

Navigation: a sticky jump row of chips on phones (under the top bar, the lit chip scrolls into view) and a sticky
side list on desktop, both coloured per card and tracking the card being read (the "reading line" is a third of the
way down the screen, clamped to 160..280px, so a card a deep link leaves a little low still lights up). Each card is
wrapped in its own `SectionBoundary` from `SettingsScreen`, outside the section component, so a throw in a card's
own hooks or render is caught too; the fallback keeps the card header and offers "Try again", and backup and reset
in the other cards keep working.

## Public API

```ts
import { routes } from '@/features/settings/routes';   // [{ path: '/settings', lazy }]
```

**Deep links (for other modules):** `/settings?section=<id>` opens at a card. Ids: `profile`, `appearance`,
`sound`, `learning`, `data`, `about`.

```tsx
<Button variant="soft" to="/settings?section=data" icon={Download}>Back up your progress</Button>
<Button variant="ghost" to="/settings?section=sound">Check your microphone</Button>
```

Internal modules (feature-private, but stable and tested if anyone needs them):

```ts
// logic/sections.ts
SECTIONS: readonly SectionMeta[]; parseSection(value): SectionId | null; sectionDomId(id): string
activeSectionFrom(tops: { id; top }[], line: number): SectionId | null; readingLine(viewportHeight): number
// logic/backup.ts
inspectBackup(text): { ok: true; summary: BackupSummary } | { ok: false; error: string }   // read-only check before importAll
summarise(stores, exportedAt?): BackupSummary; restoreLosesProgress(incoming, current): boolean; plural(n, one, many?)
// logic/browser.ts (never throw)
canDownload(); downloadText(text, fileName, type?): 'downloaded' | 'maybe' | 'unsupported' | 'failed'
copyText(text): Promise<boolean>; readFileText(blob): Promise<string>; isEmbedded(); scrollToElement(el, reduce)
// logic/saved.ts
notifySaved(detail?); createSaveNotifier(delayMs?, notify?): { schedule(detail?), flush(), cancel() }
// logic/format.ts
stepBand, bandGapNote, goalWord, goalWeekNote, testDateNote, rateText, rateWord, countByAccent, voiceCountText,
newWordsText, wordBankNote, RESET_WORD, matchesResetWord, countTiles, formatCount, humaniseKey, HEADLINE_COUNT
// logic/mic.ts
micVerdict(peak): 'silent' | 'quiet' | 'good'; litBars(level, bars); MIC_CHECK_SECONDS; MIC_VERDICT_TEXT
// logic/about.ts
appVersion(source?): string; factsVerifiedDay(source?): string | null; factsVerifiedText(source?): string
// parts: SettingsSection, SettingRow, ControlNote, Panel, BandStepper, ThemeSwatch, MicCheck,
//        SectionBoundary ({ meta: SectionMeta; index?: number; children })
```

Example (copying a backup from anywhere, e.g. a "before you clear your browser" nudge):

```ts
import { exportAll } from '@/store';
import { copyText } from '@/features/settings/logic/browser';
if (await copyText(exportAll())) toast.success('Backup copied');
```

## Tests

30 tests in 2 files: `npx vitest run src/features/settings`.
- `logic.test.ts`: band steps and gap words, goal and date notes, rate words, voice counting, word-bank pace,
  reset word, content tiles (including the real manifest and unknown keys), mic verdict and meter, section parsing
  and active-section rule, the debounced "Saved" notifier (fake timers), version / facts date readers, and backups
  (a real `exportAll` round trip, every refusal reason, odd values, "loses progress" warning).
- `screen.test.tsx` (jsdom, real stores): all six cards and the jump list render, theme and hints apply at once,
  About carries the disclaimer / privacy / facts date, reset is disabled until RESET is typed and then clears
  everything and lands on `/welcome`, pasted backup text is refused when broken and only restored after confirming,
  `?section=data` scrolls to and lights the Data card, and a card that throws in its own render is contained in a
  friendly card with its header.

Typecheck: no errors in `src/features/settings`.

## Screenshots

`/tmp/c9-shots/settings/`: review pass (latest): `r-d.png`, `r-dd.png`, `r-m.png`, `r-md.png`, `r-d-full.png`,
`r-md-full.png`, `r-d-deeplink-data.png`, `r-m-deeplink-data.png`. Build pass: `d-full.png` / `dd-full.png` (desktop light / dark, full page), `m-full.png` /
`md-full.png` (390px light / dark, full page), `d-reset.png` (typed-confirmation dialog), `dd-sound.png`,
`probe.png` (data card, dark). The shared app currently fails to boot while some features' `routes.tsx` point at
files not written yet (mock, speaking); the shots were taken with `/tmp/c9-work/settings/stub.cjs`, which serves an
empty `routes` module for any failing route file and removes the Vite error overlay. Phone viewport shots taken
right after a scripted `scrollTo` can show a blank band at the top: that is a capture artefact (a real wheel scroll
paints correctly).

## Review pass (staff review)

- Deep link fixed: `?section=` used to set a 60ms scroll timer that the effect's own cleanup cancelled on the
  re-render caused by lighting the chip (and under StrictMode), so the page never scrolled. The section is now
  read once into state and the effect has stable deps; covered by a test.
- Error boundary moved outside each section component (it was inside `SettingsSection`, so a throw in a card's
  hooks escaped it and took down the whole screen). Covered by a test.
- `<Page skill="brand">`; desktop "On this device" tiles now span the card (labels were wrapping); Profile hero no
  longer sits on a divider line; phone jump row fades at its right edge to show it scrolls; mic countdown is
  announced once to screen readers instead of every second; download toast uses the same file name as the file.

## Notes for other modules

- **Shell**: nothing new needed; theme, motion and font scale are applied by `ThemeController` from the store.
- **Speaking / Listening**: the accent select and speed slider write `settings.ttsAccent` / `settings.ttsRate`,
  which `useSpeak` and `ScriptPlayer` already read. Link learners with mic trouble to `/settings?section=sound`.
- **Hints**: the switch writes `settings.hints`; practice engines should hide hint buttons when it is false (mock
  tests never show hints; the copy says so).
- **Onboarding**: "Redo the welcome setup" is a plain link to `/welcome` and does not reset `onboarded`, so the
  onboarding screen should work for an already-onboarded learner (prefilled values, finish returns to where they
  came from). A reset sets `onboarded: false`, so the shell redirect also catches it.
- No npm dependencies were added.

## Known gaps

- The microphone check and voice test can only be verified by hand on real devices (headless Chromium has no
  voices and no microphone; the fallback copy is what the screenshots show).
- Clipboard and download inside a sandboxed iframe depend on the host's `allow` attributes; both fall back
  gracefully (Copy, then paste-restore), but a host that blocks both leaves no export route except a new tab.
- The date input uses the browser's native picker, so its format follows the device locale (mm/dd/yyyy in the
  US-locale headless browser).
