# Art handoff: illustration and brand artwork (`src/graphics/art/**`, `public/**`)

Hand-authored React SVG in one "sky at dawn" style: round, chunky shapes, one outline weight (1.6 on the art
grids), cel shading (a shade-coloured base under a lit copy), soft gradients, small sparkle accents. Everything
themes itself: light = dawn, dark = night sky with stars and a moon. No raster images, no SVG filters, every
gradient and clip id is unique per instance (`useId`), every component is `memo`.

Import everything from the barrel: `import { Mascot, SkillArt, ... } from '@/graphics/art'`.
Gallery: **`/#/dev/art`** (add `?s=<section id>` to show one section: `logo mascot skills sky climb scenes empty
badges topics decor`). It has its own light/dark toggle.

## Rules that apply to every piece

- **Decorative by default** (`aria-hidden`). `Mascot` and `ClimbScene` take an optional `label` that turns them
  into `role="img"`. `StreakFlame` and `LevelEmblem` always announce themselves ("12-day streak", "Level 7").
  `Logo` names itself "Cloud Nine IELTS".
- **Sizes** are px for width and height (`size`). Scenes are fluid (`width: 100%`).
- **Animation** is CSS only. Animated pieces default as listed below. The global reduced-motion kill switch in
  `styles/index.css` (system setting or `html[data-motion="reduce"]`) stops all of it, and every animation rests on
  its normal pose, so a stopped animation still looks right. You never need to check motion yourself.
- **Colours**: skill art follows the `.skill-<name>` tokens; scenes follow `[data-theme="dark"]`. Theme-aware art
  colours live in `art.css` as `--art-*` variables (namespaced, no clash with the design tokens).

## Public API

### `Mascot` (Nimbus)

```ts
type MascotMood = 'happy' | 'cheer' | 'think' | 'sleep' | 'wow' | 'sad' | 'wave' | 'wink' | 'proud'
  | 'listen' | 'read' | 'write' | 'speak';
<Mascot mood?: MascotMood = 'happy' size?: number = 96 animated?: boolean = false className? label? />
MASCOT_MOODS: readonly MascotMood[]
```

Moods change eyes, brows and mouth and add props: headphones and notes (listen), open book (read), pencil and paper
(write), speech bubble (speak), confetti and stars (cheer), zzz (sleep), thought bubble with a question mark
(think), medal (proud), raindrops (sad), waving arm (wave). `animated` adds a gentle float, an occasional blink and
prop motion. Designed for 48 px up to 240 px. Unknown moods fall back to `happy`.

```tsx
<Mascot mood="cheer" size={160} animated label="Nimbus is cheering" />
<EmptyState art={<Mascot mood="think" size={120} />} ... />
```

`NimbusFigure({ mood, uid, animated?, shadow?, transform? })` is the bare `<g>` on the 120-unit grid, for embedding
Nimbus inside your own `<svg>` (pass a unique `uid`, e.g. from `useId`).

### `Logo`

```ts
<Logo size?: number = 40 withWordmark?: boolean = false className? />   // size = mark height in px
<LogoMark size? title? />                                               // the bare tile
```

The mark is Nimbus on a violet gradient tile with the sun rising behind. The wordmark is "Cloud **Nine**" with a
small `IELTS` pill, all on semantic tokens, so it works on both themes. Sidebar: `<Logo size={36} withWordmark />`.

### `SkillArt`

```ts
type SkillArtKey = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'games' | 'guide';
<SkillArt skill: SkillArtKey size?: number = 96 className? />
SKILL_ART_KEYS: readonly SkillArtKey[]
```

A sky disc in the skill gradient with a chunky object (headphones and equaliser; open book with bookmark; paper
and pencil; microphone with speech bubble; flash cards "Aa"; jigsaw pieces over sentence blocks; clipboard with
stopwatch; controller and die; folded map with pin and compass). It sets `skill-<name>` on its own root, so it is
coloured correctly anywhere. Works from 40 px to 200 px. Fluid: `className="h-auto w-full max-w-[180px]"`.

```tsx
<Card tone="skill" className="skill-reading"><SkillArt skill="reading" size={88} /> ...</Card>
```

### Scenes (all decorative, responsive via `viewBox`)

```ts
<SkyScene variant?: 'dawn' | 'day' | 'night' animated?: boolean = true className? />
<ClimbScene progress: number /* 0..1 */ band?: number animated?: boolean = true className? label? />
<StudyDeskScene animated?: boolean = true className? />
<TrophyScene animated?: boolean = true className? />
<EmptyArt kind: EmptyArtKind size?: number = 200 animated?: boolean = false className? />   // height = 0.8 * size
type EmptyArtKind = 'no-results' | 'no-content' | 'all-done' | 'offline' | 'first-time' | 'mistakes-clear';
EMPTY_ART_KINDS: readonly EmptyArtKind[]
bandToProgress(band: number): number          // band 3 or less -> 0 (the ground), 9 -> 1 (the summit)
climbPoint(progress: number): { x, y }        // marker position in the 480 x 320 scene
CLIMB_WAYPOINTS: readonly { x, y }[]          // ground, stones for bands 4..8, summit 9
```

- **SkyScene** fills its box (`preserveAspectRatio="xMidYMax slice"`): size it with the parent, put content on top.
  Without `variant` it follows the theme (dawn in light, night in dark). The sun, moon and balloons sit right of
  centre, so the top-left stays calm for a heading. The whole composition stays in frame from about **1.5:1 to
  4.5:1**; a wider banner crops the top of the sky (clouds bleed off the top edge, which is fine), so give very wide
  heroes a little more height rather than less.

  ```tsx
  <div className="relative h-56 overflow-hidden rounded-3xl sm:h-72">
    <SkyScene className="absolute inset-0" />
    <div className="relative p-6"><h1 className="font-display text-2xl font-extrabold text-ink">Good morning, Sam</h1></div>
  </div>
  ```

- **ClimbScene** draws stepping-stone clouds for bands 4 to 8 up to a glowing "9" cloud with a flag. Nimbus stands
  at `progress`; stones he has reached light up and the trail turns gold. `band` shows a pill with the band
  (formatted "6.5", "7"); the pill moves beside Nimbus when there is no room above, so it never covers the summit.
  Use `progress={bandToProgress(estimate)}` to stand exactly on the band's stone. Has its own rounded frame.

  ```tsx
  <ClimbScene progress={bandToProgress(6.5)} band={6.5} label="Your estimated band is 6.5. Target: 7." />
  ```

- **StudyDeskScene** (study plan, onboarding) and **TrophyScene** (celebrations, results) are 400 x 260 and fluid.
  TrophyScene has a transparent background: place it on `bg-surface-2` or a soft gradient.
- **EmptyArt** is made for the UI kit's `EmptyState art` slot: `<EmptyArt kind="no-results" size={180} />`.

### `BadgeArt`

```ts
<BadgeArt glyph: string tier: BadgeTier locked?: boolean = false size?: number = 72 className? />
type BadgeTier = 'bronze' | 'silver' | 'gold' | 'diamond';
BADGE_GLYPHS  // 'flame' 'star' 'book' 'headphones' 'pen' 'mic' 'cards' 'puzzle' 'trophy' 'rocket' 'sun' 'moon'
              // 'target' 'crown' 'bolt' 'medal' 'compass' 'mountain' 'heart' 'clock' 'gamepad' 'shield'
              // 'sparkles' 'calendar' 'graduation'   (unknown names draw the star)
BADGE_TIERS
```

Scalloped metal medal with ribbon tails, metallic gradient per tier (diamond also gets facets), a custom pictogram
on the inner disc, and a soft shine sweep when earned. Locked = theme-aware greys plus a small padlock, no shine.
Every glyph and tier in `lib/gamification.ts` BADGES is supported.

```tsx
<BadgeArt glyph={badge.glyph} tier={badge.tier} locked={!earned} size={64} />
```

### `TopicArt`

```ts
<TopicArt topic: string size?: number = 44 className? />
TOPIC_STYLES: Record<TopicKey, { icon, from, to }>    topicStyle(topic: string)    type TopicKey
```

Rounded gradient tile with a lucide pictogram, one hue per topic for all 30 `TOPICS`; unknown topics get a
neutral slate tile with a book. Use `topicStyle(topic).from` if you want the topic hue elsewhere (chips, bars).

### Decorations and rewards

```ts
<Sparkles size?: number = 32 color?: string animated?: boolean = true className? />  // any CSS colour
<CloudDivider height?: number = 40 flip?: boolean className? />   // full width; colour = currentColor
<StarField count?: number = 60 seed?: number = 7 animated?: boolean = true className? />  // fills its box
<Flame size?: number = 28 animated?: boolean = true className? />
<StreakFlame days: number active: boolean size?: number = 56 animated?: boolean = true className? />
<XpGem size?: number = 24 className? />
<LevelEmblem level: number size?: number = 64 className? />
LEVEL_TIERS, levelTier(level): LevelTier   // Meadow 1-3, Hills 4-6, Peaks 7-10, Clouds 11-14, Sunrise 15-19, Stars 20+
```

```tsx
// end a hero: the divider takes the colour of the page below it
<CloudDivider className="text-bg" height={36} />
// dark hero background
<div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-skill-from to-skill-to">
  <StarField className="absolute inset-0 opacity-70" count={50} />
  ...
</div>
<StreakFlame days={streak.current} active={practisedToday} size={48} />   // grey flame when not active today
<span className="inline-flex items-center gap-1"><XpGem size={18} /> 1,240 XP</span>
<LevelEmblem level={levelFor(xp).level} size={72} />    // shield, colours and ornaments change by tier
```

`StreakFlame` draws the count on a wide glowing core: up to 999, then "1k+", "2k+" ... (never more than three
characters, so it always fits); the aria-label keeps the exact number. `LevelEmblem` tiers follow the 20 levels in
`lib/gamification.ts`: the top level, Cloud Nine (20), is the only crowned "Stars" shield, and a unit test fails if
core's level table and the tiers drift apart. Any level renders; three digits get a smaller font.

## `public/`

- `favicon.svg`: the mark simplified for 16 to 32 px (bigger Nimbus, bolder face, plain sun).
- `icon.svg`: 512 x 512 app icon, full-bleed gradient, all artwork inside the central 80 % circle (maskable safe).
- `manifest.webmanifest`: name "Cloud Nine IELTS", short_name "Cloud Nine", `start_url "./"`, `scope "./"`,
  `display standalone`, `theme_color #6d5ef5`, `background_color #f4f6ff`, icons `icon.svg` (`sizes "any"`,
  purposes `any` and `maskable`).

**Shell / lead: `index.html` needs these tags** (I did not edit it). It already has the favicon and one
`theme-color`; replace that single meta with the light/dark pair below and add the manifest and touch icon:

```html
<link rel="manifest" href="./manifest.webmanifest" />
<link rel="apple-touch-icon" href="./icon.svg" />
<meta name="theme-color" content="#6d5ef5" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0b1020" media="(prefers-color-scheme: dark)" />
```

Some iOS versions ignore SVG touch icons; if a PNG is ever wanted, rasterise `icon.svg` to 180 x 180 at build time
(no dependency needed now).

## Notes for other modules

- Put art inside your layout, never stretch it with CSS width and height that change the aspect ratio. For fluid
  sizes use `className="h-auto w-full max-w-[...]"` (all art keeps its `viewBox`).
- The UI kit `EmptyState`/`PageHeader` `art` slots: pass `<EmptyArt kind=... />`, `<Mascot ... />` or
  `<SkillArt ... />` at 96 to 180 px.
- Celebrations overlay: `<TrophyScene />` for big wins, `<Mascot mood="cheer" animated />` for small ones,
  `<BadgeArt ... size={120} />` for a new badge, `<LevelEmblem level={n} size={120} />` for a level up.
- Do not put a CSS animation class on an SVG element that also has a `transform` attribute (the animation replaces
  it); wrap it in a `<g>`. A unit test guards this for the art module.
- Names that arrive as runtime strings (a skill from a route, a topic or badge glyph from content) are safe to pass
  straight in: `SkillArt` falls back to the guide emblem, `EmptyArt` to `no-content`, `TopicArt` to a neutral tile,
  `BadgeArt` to the star and `Mascot` to `happy`, including for prototype names such as `constructor`.
- All art ids come from React `useId`, so they are unique within one React root. If a module ever mounts a second
  root (for example a separate overlay root), give it an `identifierPrefix` so gradient ids cannot collide.

## Files

```
index.ts            barrel (the only import path other modules should use)
shared.tsx  geom.ts art.css    palette, ids, path helpers, theme variables, keyframes
Mascot.tsx  mascot/{moods,parts,props}.tsx
Logo.tsx  SkillArt.tsx  skill/{emblemsA,emblemsB,tones}
BadgeArt.tsx  badge/{glyphs.tsx,tiers.ts}
TopicArt.tsx  EmptyArt.tsx  Decor.tsx  Flames.tsx  LevelEmblem.tsx
scenes/{SkyScene,ClimbScene,StudyDeskScene,TrophyScene,parts}.tsx  scenes/climb.ts (pure path and tag maths)
demo/ArtGallery.tsx  logic.test.ts  render.test.tsx
```

Tests: `npx vitest run src/graphics/art` (47 tests: path and tag placement maths, star and confetti scatter,
palettes, scallops, level tiers checked against core's level table, streak text, unique ids and valid `url(#...)`
references in every component, runtime-name fallbacks, accessibility, animation classes). No npm dependencies were
added.

## Review pass (staff review, after the first build)

- Level tiers re-mapped to the real 20-level game (the crowned tier used to start at level 30, so nobody could
  reach it); the meadow sprout that read as a stray "Y" is now three small daisies.
- StreakFlame: wider core so 2 and 3 digit streaks sit inside it, compact "1k+" instead of an unreadable "999+",
  hyphenated label ("12-day streak").
- Sleep z's use theme-aware violets (`--art-accent-1..3`), so the biggest z is the brightest on dark surfaces too.
- `SkillArt` and `EmptyArt` no longer crash on prototype-key names; the climb band tag and stone numbers are larger
  (about 12 px on a phone); the IELTS tag in the logo never drops below 9 px; the sky balloon sits a little lower so
  wide banners keep it whole.
- Gallery: decor tiles wrap on phones, the theme toggle gives the app its own theme back when you leave the page,
  and the toggle no longer mixes `aria-pressed` with a changing label.
