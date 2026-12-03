# UI kit handoff (`src/ui/**`)

Every shared primitive of Cloud Nine, built on the tokens in `src/styles/index.css`. Everything in ARCHITECTURE.md
section 3 is implemented with the names given there; the extras below are additions, never different names.

- **Import from `@/ui` only** (the barrel). Never deep-import `@/ui/Button` etc.: file layout may change.
- **Living reference:** the gallery at `#/kit` (`src/ui/demo/KitGallery.tsx`) shows every component in every variant
  and state, with a light/dark toggle and a skill-colour picker that recolours the whole page.
- **Tests:** 148 unit tests in `src/ui/__tests__` (hooks and timers with fake timers, Tabs keyboard, Modal focus/Esc,
  tooltip-then-dialog Esc order, FilterChips selection, toast lifecycle, BandBadge colour mapping, Prose safety, form
  controls, NaN-safe timers and progress values). Run `npx vitest run src/ui`.
- No new npm dependencies. Typecheck is clean.

## Ten rules that keep screens consistent

1. Wrap every screen in `<Page skill="reading">` (or no `skill` for brand screens). It sets the colour scope, the
   max width, responsive padding and the bottom padding that clears the phone tab bar (`pb-28 lg:pb-12`).
2. Start every screen with `<PageHeader>`; detail screens pass `back` (a route, or `true` for history back).
3. One `primary` (or `skill`) button per screen; everything else `soft`, `outline` or `ghost`.
4. Use `Card` for surfaces (`rounded-3xl`), never a hand-rolled `div` with a border and shadow.
5. Loading = `Skeleton`; failure = `ErrorState` with `onRetry` and/or `back`; empty list = `EmptyState` with one action.
6. Icon-only buttons are always `IconButton` (its `label` is required: it becomes the aria-label and tooltip).
7. Never `window.confirm/alert`: use `await askConfirm({...})` / `useConfirm()`, and `toast.*` for notices.
8. Answer feedback is always `<Feedback state="correct|wrong|info">`, bands are always `<BandBadge band={6.5} />`.
9. JS-driven motion checks `useReducedMotion()`; CSS `animate-*` is covered by the global kill switch.
10. Timed activities use `useCountdown` / `useStopwatch` (clock based, so they survive throttled tabs) with `TimerPill`.

## Public API

### Skills and helpers

```ts
type SkillKey = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'games' | 'guide';
type SkillScopeKey = SkillKey | 'brand';
interface SkillMeta { label: string; icon: LucideIcon; route: string; scope: string /* 'skill-reading' */; blurb: string }
const SKILL_META: Record<SkillKey, SkillMeta>;
const SKILLS: readonly SkillKey[];                          // display order
skillScopeClass(skill?: SkillScopeKey | null): string | undefined   // 'reading' -> 'skill-reading'
<SkillScope skill="reading" as?="section">...</SkillScope>  // colour a subtree (e.g. one card per skill)
useSkillScope(): SkillScopeKey | null                       // scope set by the nearest Page / SkillScope
cx(...classes)                                              // re-export of '@/lib/cx'
type IconProp = LucideComponent | ReactNode                 // every `icon` prop takes `Play` or `<Play />`
```

```tsx
const meta = SKILL_META.reading;
<SkillScope skill="reading"><Card to={meta.route}><meta.icon aria-hidden /> {meta.label}</Card></SkillScope>
```

Portals (Modal, Sheet) read `useSkillScope()`, so an overlay opened on a reading screen stays green.

### Hooks

```ts
useReducedMotion(): boolean          // html[data-motion="reduce"|"full"] wins, else prefers-reduced-motion
                                     // (every caller shares one observer on <html>, so it is cheap to use widely)
useMediaQuery(query: string): boolean // false where matchMedia is missing or throws
useIsMobile(): boolean               // < 1024px (the phone / tablet layout with the bottom tab bar)
useDocumentTitle(title: string | null | undefined): void   // "<title> · Cloud Nine IELTS"; '' = app name; null = leave
APP_NAME = 'Cloud Nine IELTS'
```

`<Page title="Reading">` calls `useDocumentTitle` for you.

### Buttons

```ts
<Button variant?="primary|skill|soft|outline|ghost|danger" size?="sm|md|lg" icon? iconRight? loading? full? disabled?
        to?={route} replace? state? href? target? type?="button" onClick? ...>
<IconButton label="Play audio" icon={Volume2} variant?="ghost" size? round? tooltip?="top|bottom|left|right|false" />
buttonClass({ variant, size, full, className }): string    // for the rare element that must look like a button
```

- `primary` is always the brand gradient; `skill` takes the surrounding skill colour. Both have the tactile edge.
- `to` renders a router `Link` (a plain `#` link outside a router, so tests never throw). A disabled or loading link
  renders as inert text with `aria-disabled`. Any link with `target="_blank"` (`href` or `to`) gets
  `rel="noopener noreferrer"` unless you pass your own `rel`.
- `danger` is deepened from `--bad` (more so in dark theme, whose coral `--bad` is lighter) so its white label keeps
  at least 4.5:1 contrast.
- `sm` is 36px tall but its hit area is stretched to 44px.

```tsx
<Button size="lg" full iconRight={ArrowRight} loading={saving} onClick={submit}>Check my answers</Button>
<Button variant="outline" to="/reading" icon={BookOpen}>All passages</Button>
<IconButton label="Bookmark" icon={Bookmark} variant="soft" aria-pressed={saved} onClick={toggle} />
```

### Card

```ts
<Card tone?="surface|soft|skill|gradient" padding?="none|sm|md|lg" interactive? selected? as?="li" to?={route} onClick?>
```

`to` makes the whole card a link; `onClick` (without `as`) makes it a keyboard-operable `role="button"`. Both turn on
the hover lift and focus ring automatically (`interactive` forces it on or off). `selected` adds a skill ring.

```tsx
<Card to={`/reading/${id}`} className="flex flex-col gap-3">...</Card>
<Card tone="gradient" padding="lg">Hero</Card>
```

### Badges, chips, bands

```ts
<Badge tone?="neutral|brand|skill|good|bad|warn|info|gold" variant?="soft|solid|outline" size?="sm|md" icon? dot? />
<Chip selected? icon? count? onClick? onRemove? removeLabel? disabled? size?="sm|md" />  // onClick = toggle (aria-pressed)
<FilterChips options value onChange label? size? wrap? bleed? />                // single: value T | null, onChange(T)
<FilterChips multiple options value onChange />                                  // multiple: value T[], onChange(T[])
<BandBadge band={6.5} size?="sm|md|lg" showLabel? />
bandTone(band): 'none' | 'low' | 'modest' | 'competent' | 'good' | 'expert'
formatBand(band): string             // 7 -> "7.0", null -> "–"
```

- Options (FilterChips, Tabs, Segmented, Select) are strings or `{ value | id, label?, icon?, count?, disabled? }`.
- FilterChips is one scrolling row on phones (no scrollbar) and wraps from `sm`. Pass `bleed` when the parent has the
  page's 16px padding so the row scrolls edge to edge. The scrolling row keeps 10px of room above and below (cancelled
  by a negative margin) so the selected chip's glow is never cut off by the scroll box.
- Band colours: below 5 red, 5 to 5.5 amber, 6 to 6.5 blue, 7 to 7.5 green, 8+ gold. The number is always printed and
  "Band" is announced, so colour is never the only signal.

```tsx
<FilterChips<QuestionType> multiple label="Question type" options={types} value={picked} onChange={setPicked} />
<BandBadge band={estimate.overall} size="lg" showLabel />
```

### Progress

```ts
<ProgressBar value max?=100 label? showValue?={true | '12 of 40'} size?="sm|md|lg" tone?="skill|brand|good|warn|bad|gold"
             striped? glow? aria-label? />
<ProgressRing value max?=100 size?=96 thickness? tone? skill?="reading" label?="Daily goal">{centre}</ProgressRing>
```

Both are `role="progressbar"` with values. Fills grow from zero on mount and animate between values.

```tsx
<ProgressRing value={goal.pct * 100} label="Daily goal"><span className="font-display text-2xl">{mins}</span></ProgressRing>
```

### Navigation

```ts
<Tabs tabs value onChange variant?="pill|underline" size?="sm|md" full? label? id? />
<TabPanel tabsId value active keepMounted?>...</TabPanel>     // optional: wires role="tabpanel" + ids to <Tabs id>
<Segmented options value onChange size? full? label? disabled? />   // role="radiogroup"
<Dots count current onSelect? noun?="Card" />
<Stepper steps={['Listening', { label: 'Reading', description: '60 min' }]} current onSelect? compact? />
<Accordion items={[{ id, title, content, icon?, trailing?, disabled? }]} type?="single|multiple" defaultOpen? open?
           onOpenChange? variant?="separate|joined" headingLevel? />
```

Tabs and Segmented use a roving tabindex (one tab stop; arrows, Home and End move and select; disabled items are
skipped) and a sliding `layoutId` indicator. Full-width tabs never squash labels: on a narrow phone the row scrolls.

```tsx
<Tabs id="results" variant="underline" value={tab} onChange={setTab}
      tabs={[{ value: 'review', label: 'Review' }, { value: 'mistakes', label: 'Mistakes', count: wrong.length }]} />
<TabPanel tabsId="results" value="review" active={tab === 'review'}>...</TabPanel>
```

### Overlays

```ts
<Modal open onClose title? description? icon? iconTone?="skill|good|warn|bad" footer? size?="sm|md|lg|xl"
       dismissable?=true hideClose? initialFocus?={ref} skill? role?="dialog|alertdialog">{body}</Modal>
<Sheet open onClose title? description? footer? side?="auto|bottom|right" size?="sm|md|lg" dismissable? skill?>
<ConfirmDialog open title message? confirmLabel? cancelLabel? tone?="brand|skill|danger" icon? busy? onConfirm onCancel />
askConfirm(options: ConfirmOptions): Promise<boolean>       // also as a hook: const confirm = useConfirm()
<Tooltip content side?="top" delay?=350 describe?>{oneFocusableChild}</Tooltip>
```

- Modal and Sheet: portalled, focus moved in (to `initialFocus`, else the first `[data-autofocus]`, else the panel) and
  restored on close, Tab trapped, Esc and backdrop close (unless `dismissable={false}`), page scroll locked, stacked
  dialogs handled (only the top one reacts). Footer buttons stack full width on phones.
- Sheet `side="auto"` is a bottom sheet (drag the handle down to close) below 1024px and a right panel above.
- `tone: 'danger'` focuses Cancel first. `askConfirm` resolves `false` on Esc or backdrop.
- Tooltip adds no wrapper box (`display: contents`), shows on hover and keyboard focus, hides on Esc and scroll.
  Inside a Modal or Sheet the first Esc only closes the tooltip (WAI-ARIA tooltip pattern); the next Esc closes the
  dialog. Any control can claim an Esc the same way: call `event.preventDefault()` and dialogs leave it alone.

```tsx
const confirm = useConfirm();
if (await confirm({ title: 'Leave the test?', message: 'Your answers are saved.', confirmLabel: 'Leave', tone: 'danger' })) navigate('/mock');

<Modal open={open} onClose={close} title="Your result" footer={<><Button variant="outline" onClick={close}>Close</Button><Button data-autofocus onClick={next}>Next</Button></>}>...</Modal>
```

### Toasts

```ts
toast(title, options?)            // same as toast.info
toast.success(title, { description?, duration?, icon?, action?: { label, onClick }, id? }): string
toast.info(...) / toast.error(...)   // error stays longer and is role="alert"
toast.custom((api: { id, dismiss }) => <YourCard />, { duration?, id? }): string
toast.dismiss(id?)                // one, or all
<Toaster />                       // mount once in the app shell
```

Stacked (max four, oldest dropped), auto-dismiss (success 4s, info 4.5s, error 7s; `duration: 0` keeps it), paused on
hover/focus, swipe sideways or press the x to close, polite `aria-live` region. Reusing an `id` updates a toast in place.
**Shell team:** mount `<Toaster />` once in `AppShell`. If nobody mounts one, the kit mounts a fallback on first use,
and extra copies are harmless (exactly one draws). The Toaster also hosts `askConfirm` dialogs.

### Form controls

```ts
<Input label? hint? error? icon? trailing? size?="md|lg" onValueChange?={(text) => ...} inputClassName? {...inputProps} />
<Textarea label? hint? error? autoGrow? maxRows? showCount? maxLength? onValueChange? rows? />
<Select options? value? placeholder? onValueChange?={(v: T) => ...} label? hint? error? size? />   // styled native select
<SearchInput value? defaultValue? onChange?={(text) => ...} onSearch?={(settled) => ...} debounce?=250 label?="Search" size? />
<Switch checked onChange={(checked) => ...} label? description? size?="sm|md" />   // without label pass aria-label
<Checkbox checked? defaultChecked? onChange?={(checked, event) => ...} label? description? indeterminate? />
<RadioCardGroup value onChange label? columns?={1|2|3}><RadioCard value title description? icon? trailing? /></RadioCardGroup>
<Slider value onChange={(n) => ...} min? max? step? label? format?={(v) => `${v} min`} bubble?="auto|always|never"
        minLabel? maxLabel? showValue? />
```

Every text-like control is 48px tall with 16px text (no iOS zoom), labels are linked, `error` sets `aria-invalid` and is
announced via `aria-describedby`. `SearchInput.onSearch` fires after the debounce, at once on Enter, and on clear; Esc
clears the box without closing a surrounding modal.

```tsx
<SearchInput label="Search words" placeholder="Search 3,000 words" onSearch={setQuery} />
<RadioCardGroup label="Which test?" value={module} onChange={setModule} columns={2}>
  <RadioCard value="academic" icon={GraduationCap} title="Academic" description="University entry" />
  <RadioCard value="general" icon={Briefcase} title="General Training" description="Work and migration" />
</RadioCardGroup>
```

### Feedback and states

```ts
<Skeleton variant?="block|text|circle|card" lines? width? height? className? />
<Spinner size?="xs|sm|md|lg" label?="Loading" | null />
<EmptyState art?={<Illustration />} icon? title body? action? compact? outlined?=true />
<ErrorState title? message? error?={caught} onRetry? retryLabel? back?={route | true} backLabel? action? compact? />
<Feedback state="correct|wrong|info" title? icon? action?>{explanation}</Feedback>
```

`Feedback` pops in (`animate-pop`), uses the good/bad/info tokens with an icon and a word, and is `role="status"`.

```tsx
const { data, loading, error } = useContent(() => loadReading(id), [id]);
if (loading) return <Skeleton variant="card" />;
if (error || !data) return <ErrorState error={error} back="/reading" backLabel="All passages" />;

<Feedback state={ok ? 'correct' : 'wrong'} action={<Button size="sm" onClick={next}>Continue</Button>}>
  The answer is <strong>{expected}</strong>.
</Feedback>
```

### Layout

```ts
<Page skill? width?="narrow|default|wide" title? as?>        // 768 / 1120 / 1440px
<PageHeader title subtitle? eyebrow? eyebrowIcon? back?={route | true | () => void} backLabel?="Back" actions? art? />
<SectionTitle title subtitle? icon? count? action?={{ label: 'See all', to: '/reading' } | node} as?="h2|h3" />
<Stat icon? label value unit? delta?={3 | '+18%'} deltaTone? hint? tone? layout?="stack|row" bare? />
<Divider label?="or" vertical? />   <Kbd>Space</Kbd>
<Prose md={markdown} size?="sm|md|lg" />
```

- `Prose` renders markdown (markdown-to-jsx 9, `markdown-to-jsx/react`) inside `.prose-c9`. Links starting with `/` or
  `#/` stay in the app, `#heading` scrolls in place, `http(s)` opens in a new tab with safe `rel`, anything else is
  plain text. Raw HTML is never rendered. Tables scroll inside their own frame; remote images show their alt text.
- `Stat` deltas: positive is good, negative is bad, unless `deltaTone` says otherwise (e.g. fewer mistakes is good).
  A `unit` starting with `%` hugs the number ("74%"); word units keep a small gap ("20 min").
- `PageHeader` with `art`: on phones the art floats top-right, so the title wraps beside it and the subtitle and
  actions get the full width below; from `sm` up the art is its own column on the right. Keep art roughly 4:3.
- `Card tone="gradient"` adds a faint text shadow to its white copy for legibility on the lighter skill gradients
  (see the contrast note below before putting small body text on one).

```tsx
<Page skill="reading" title={set.title}>
  <PageHeader back="/reading" eyebrow="Academic · Passage 2" title={set.title} subtitle="13 questions, about 20 minutes"
              actions={<Button icon={Play}>Start</Button>} art={<ReadingArt />} />
  <SectionTitle title="Your attempts" action={{ label: 'See all', to: '/progress' }} />
</Page>
```

### Timers

```ts
useCountdown(totalSeconds, { autoStart?, onDone? }): { seconds, running, done, start, pause, reset(next?), add(seconds) }
useStopwatch({ autoStart?, initialSeconds? }?): { seconds, running, start, pause, reset(to?) }
<TimerPill seconds total? warnAt? label? icon? size?="sm|md" />
formatClock(75) === '1:15'; timerLevel(seconds, warnAt): 'ok' | 'warn' | 'bad'
```

Both hooks store timestamps and read the clock on each tick (and on `visibilitychange`), so they stay exact in
throttled background tabs. `onDone` fires once. A new `totalSeconds` restarts the countdown. Invalid input (NaN from a
bad lookup, negative numbers) is treated as zero rather than showing "NaN". `TimerPill` turns amber
at `warnAt` (default a fifth of `total`, max 5 min) and red for the final fifth (at least 10s), with a mini ring when
`total` is given.

```tsx
const timer = useCountdown(60 * 60, { autoStart: true, onDone: submit });
<TimerPill seconds={timer.seconds} total={3600} />
```

## Notes for other modules

- **Shell:** set the theme with `document.documentElement.dataset.theme = 'light' | 'dark'` and the motion switch with
  `dataset.motion = 'reduce' | 'full'` (or remove it for system). `useReducedMotion` and every kit animation follow it.
  The `/kit` gallery writes `data-theme` itself when you press its toggle.
- **Charts and art:** `EmptyState art`, `PageHeader art` and `ProgressRing` children accept any node; art should be
  decorative (`aria-hidden`) since the kit already supplies the text.
- **Engines:** use `Feedback` for per-question results, `Dots` for flashcard position, `Stepper` for mock sections,
  `TimerPill` + `useCountdown` for exam timing, `Sheet` for the question palette on phones.
- **Colour contrast, request to the lead (tokens are frozen, so the kit cannot fix this itself).** White text on the
  `from-skill-from to-skill-to` gradient (the `primary` and `skill` buttons, `Card tone="gradient"`) measures, at the
  middle of the gradient where a centred label sits: mock 8.4:1, brand 4.5, grammar 4.3, listening 4.0, games 4.0,
  speaking 3.7, vocabulary 3.3, guide 3.0, reading 2.6, writing 2.2. WCAG AA needs 4.5:1 for our 15px bold labels, so
  only mock and brand pass; reading and writing fail even the 3:1 large-text bar. The kit adds a soft text shadow,
  which helps legibility but does not change the measured ratio. Two token-level fixes, either works:
  1. Deeper gradient ends per scope (same hues). Measured values that bring the middle to 4.5:1: reading
     `#249c70 -> #076d63`, guide `#22aa99 -> #095c73`, vocabulary `#2d9dce -> #1d51c3`, speaking `#de6375 -> #c6183e`,
     listening `#9a80e6 -> #7235da`, games `#d66fe5 -> #9519a1`, grammar `#7d88f1 -> #4d44df`.
  2. A new `--on-skill` token (white for dark scopes, `--ink` for the light ones, e.g. writing), used by the kit for
     text on skill fills.
  Until then, prefer `soft` or `outline` buttons for small labels on reading, writing and guide screens.

## Known gaps

- Toast swipe-to-dismiss and Sheet drag-to-close are verified by hand in the browser, not in jsdom (no pointer physics).
- Select is a styled native `<select>`: option rows use the platform's own menu (by design, for touch and a11y).
- `askConfirm` needs a mounted Toaster to draw; in unit tests (`MODE === 'test'`) no fallback host is mounted, so
  render `<Toaster />` in tests that await a confirm.
- Screenshots of the gallery (desktop and phone, light and dark, plus the overlays) are in `/tmp/c9-shots/ui-kit/v5`
  and `/tmp/c9-shots/ui-kit/v6`. Take full-page phone shots one at a time: running several 50,000px captures in
  parallel can leave blank tiles in Chromium (a capture artefact, not a page bug).
