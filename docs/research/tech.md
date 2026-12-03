# Web platform & library research (tech brief)

Last researched: 2026-11-27

> **How this was researched — read first.** The session's web-search budget was already used up and the sandbox network only reaches the npm registry (fetches to `vite.dev` and `developer.mozilla.org` failed with `ENOTFOUND`), so **no live web page was read**. Every claim is tagged with where it comes from:
>
> - **[pkg]** official — first-party package contents installed from npm today into a scratch directory (READMEs, bundled docs, changelogs, `.d.ts`, source) plus npm registry release dates.
> - **[bcd]** official — `@mdn/browser-compat-data` 8.1.11 (data stamped 2026-11-26, the dataset behind MDN's compatibility tables) and `web-features` 3.48.0 (Baseline status).
> - **[measured]** — reproduced today: a scratch app on this exact stack (typecheck, build, tests) and Playwright-driven **Chrome for Testing 158.0.8127.36** (headless, Linux).
> - **[unverified]** — prior knowledge that could not be re-checked today (mostly Safari/iOS/Android/Firefox runtime behaviour). Likely right, but confirm on a real device before relying on it.
>
> No blogs or other secondary sources were used, so nothing is tagged [secondary].

---

## Key facts

### 1. The stack as it resolves today

| Package | Version (published) | Hard requirements [pkg] | The one thing to remember |
|---|---|---|---|
| Node | 22.23.5 in this repo | Effective floor **22.22.2** (jsdom 31 needs `^22.22.2 \|\| ^24.15 \|\| >=26`; react-router 8 `>=22.22.0`; vitest 5 `^22.12 \|\| ^24 \|\| >=26`; vite 8 `^20.19 \|\| >=22.12`) | Pin `engines.node` to `>=22.22.2` |
| vite | 8.4.0 (2026-11-26; 8.0.0 on 2026-03-12) | depends on `rolldown ~1.3`, `lightningcss`; esbuild is only an optional peer | Rolldown + Oxc replaced Rollup + esbuild. Use `build.rolldownOptions` |
| @vitejs/plugin-react | 6.3.0 | peer `vite ^8` | No Babel any more; `react()` with no options |
| react / react-dom | 19.3.1 (19.3.0 on 2026-09-09) | — | `<ViewTransition>`, `<Activity>`, `useEffectEvent`, `use` are stable exports |
| react-router | 8.5.3 (8.0.0 on 2026-06-17) | Node `>=22.22`, React `>=19.2.7`, ESM-only | **`react-router-dom` does not exist in v8.** Import from `"react-router"` |
| react-router-dom | 7.18.7 (2026-11-24) | React `>=18` | Last line of that package; it only re-exports `react-router@7` |
| typescript | 7.0.2 (2026-07-08) | native binary per platform; only a `tsc` bin; `"."` exports just the version | Many old tsconfig options are now hard errors; `types` defaults to `[]` |
| tailwindcss + @tailwindcss/vite | 4.3.5 | peer `vite ^5.2 \|\| ^6 \|\| ^7 \|\| ^8` | CSS-first: `@import "tailwindcss"` + `@theme`; no JS config, no PostCSS |
| motion | 14.14.0 (14.0.0 on 2026-10-02) | React 18 or 19 | Import from `"motion/react"` (not `framer-motion`) |
| lucide-react | 1.82.0 (1.0.0 on 2026-03-23) | React 16.5–19 | Brand icons are gone; old alias names still work |
| zustand | 5.1.0 (2026-11-06) | React `>=18` | Named `create`; `useShallow` for object selectors |
| zod | 4.6.7 (4.0.0 on 2025-07-09) | — | `zod` is v4; `zod/mini` is 4x smaller; `zod/v3` still shipped |
| vitest | 5.1.2 (5.0.0 on 2026-09-03) | peer `vite ^6.4 \|\| ^7 \|\| ^8` | `poolOptions`, `workspace`, `environmentMatchGlobs` no longer exist |
| jsdom | 31.0.1 | Node `^22.22.2` | No `matchMedia`, IndexedDB, speech, audio, observers — stub them |
| vite-plugin-pwa | 2.0.0 (2026-10-03) | Node `>=20.19`, vite 3.1–8, workbox 7.4.1 | Registration already fails soft; precache globs need widening |
| canvas-confetti | 1.9.4 | types in `@types/canvas-confetti` | Pass `disableForReducedMotion: true` |
| @fontsource-variable/inter | 5.3.0 | — | Family name is `"Inter Variable"`; 7 unicode-range files |
| @types/dom-speech-recognition | 0.0.12 | — | Needed: TS 7's `lib.dom` has no `SpeechRecognition` interface |

Note: the task brief listed `react-router-dom 7.18.x`, but this repo's `package.json` already depends on `react-router ^8.5.3`. Both are documented below; v8 is the recommendation.

### 2. Measured bundle cost (scratch app, minified / gzip) [measured]

| Chunk | Size | Gzip | Cheaper alternative (measured) |
|---|---|---|---|
| react + react-dom 19.3 | 218 kB | 68 kB | — |
| motion (`motion.*`, `MotionConfig`, `useReducedMotion`) | 138 kB | 46 kB | `LazyMotion` + `m` + `domAnimation`: **87 kB / 31 kB** |
| zod 4 classic API | 90 kB | 25 kB | `zod/mini`: **21 kB / 6.7 kB** |
| react-router 8 (HashRouter, Routes, Link) | 37 kB | 13 kB | — |
| canvas-confetti + small helpers | 17 kB | 5.9 kB | lazy `import()` on first celebration |
| lucide-react (3 icons) | 4 kB | 2 kB | tree-shakes per icon |
| zustand + persist | 2.6 kB | 1.3 kB | — |
| Inter Variable latin / latin-ext woff2 | 48 kB / 85 kB | — | precache latin subsets only |

Timings on this machine: `tsc --noEmit` 0.7 s, `vite build` 0.45 s, `vitest run` 1.4 s.

### 3. Browser support matrix [bcd]

Current stable browsers on 2026-11-27: Chrome/Edge 158, Firefox 161, Safari 27.2, Samsung Internet 31. "No" means unsupported.

| Capability | Chrome / Edge desktop | Chrome Android | Safari macOS | Safari iOS (all iOS browsers) | Firefox desktop | Firefox Android | Android WebView |
|---|---|---|---|---|---|---|---|
| `speechSynthesis` | 33 / 14 | 33 | 7 | 7 | 49 | 62 | **No** |
| `voiceschanged` event | 33 | 33 | 16 | 16 | 49 | 62 | No |
| TTS `boundary` event | 33 | 33, **partial** (bug 40715888) | 7 | 7 | 49 | 62 | No |
| TTS `pause()` | yes | **behaves as `cancel()`** | yes | yes | yes | behaves as `cancel()` | No |
| `SpeechRecognition` | 139 unprefixed; 33 (Edge 79) `webkit` | 139; 33 `webkit` | 14.1 `webkit` only | 14.5 `webkit` only | **160** (released 2026-11-10) | **No** | 139; 4.4.3 `webkit` |
| …`continuous` | 33 | **settable, no effect** | 17 | 17 | 160 | No | no effect |
| …on-device (`processLocally`, `available()`, `install()`) | 139 | No | No | No | 160 | No | No |
| `MediaRecorder` | 47 / 79 | 47 | 14.1 | 14 | 25 | 25 | 47 |
| `getUserMedia` | 53 / 12 | 53 | 11 | 11 | 36 | 36 | 53 |
| unprefixed `AudioContext` | 35 | 35 | 14.1 | 14.5 | 25 | 25 | 37 |
| Screen Wake Lock | 84 | 84 | 16.4 | 16.4 in Safari tabs; inside Home Screen apps only from **18.4** | 126 | 126 | 84 |
| `navigator.vibrate` | 32 (no motor) | 32 (needs gesture; not in cross-origin iframes) | **No** | **No** | **removed in 129** | no-op since 79 | 4.4.3 |
| `navigator.share` | 128 (earlier Windows/ChromeOS only) / 93 | 61 | 12.1 | 12.2 | flag only | 79 | **No** |
| share with `files` | 89 / 81 | 76 | 14 | 14 | No | No | No |
| `showSaveFilePicker` | 86 | 132 | No | No | No | No | 132 |
| `<a download>` | 14 | 18 | 10.1 | 13 | 20 | 20 | 4.4 |
| View Transitions (same document) | 111 | 111 | 18 | 18 | **144** | 144 | 111 |
| Service worker | 40 / 17 | 40 | 11.1 | 11.3 (WKWebView: only apps with the browser entitlement or App-Bound Domains) | 44 | 44 | 40 |
| Web app manifest / install | 39 | 39 | 17 (Add to Dock) | 11.3 (icons 15.4) | **No** | 79 | — |
| `storage.persist()` / `estimate()` | 55 / 61 | 55 / 61 | 15.2 / 17 | 15.2 / 17 | 57 | 57 | 55 / 61 |
| `Intl.Segmenter` | 87 | 87 | 14.1 | 14.5 | 125 | 125 | 87 |
| `QuotaExceededError` as a class | 138 | 138 | 27.3 (beta) | 27.3 | preview | No | 138 |

Baseline status [bcd]: View Transitions "newly available" since 2025-10-14; Screen Wake Lock since 2025-03-31; `light-dark()` widely available since 2026-11-13; `Intl.Segmenter` widely available since 2026-10-16; `@property` newly available since 2024-07-09. Speech recognition, vibration, Web Share, the manifest and File System Access are **not** Baseline.

Measured exception: Chrome 158 on Linux still has no `navigator.share` at all, so always feature-detect.

### 4. What breaks when the app is embedded [measured, Chrome 158]

| | Top level (https / localhost) | `<iframe sandbox="allow-scripts">` (opaque origin) | Cross-origin iframe, no `allow` | Cross-origin iframe with `allow="microphone; screen-wake-lock; clipboard-write"` |
|---|---|---|---|---|
| Default Vite build loads | yes | **only if the server sends `Access-Control-Allow-Origin: *`** | yes | yes |
| `localStorage` / `sessionStorage` | ok | **reading the property throws `SecurityError`** | ok (partitioned per embedding site) | ok |
| `indexedDB.open()` | ok | throws `SecurityError` | ok | ok |
| `navigator.serviceWorker` | registers | **getter throws `SecurityError`** although `'serviceWorker' in navigator` is `true` | registers | registers |
| `caches` / `storage.estimate()` | ok | `SecurityError` / `TypeError` | ok | ok |
| `getUserMedia({audio})` | ok | `SecurityError` | `NotAllowedError` | ok |
| `SpeechRecognition.start()` | starts | `error: not-allowed` | `error: not-allowed` | starts |
| `speechSynthesis` object | present | present | present | present |
| `wakeLock.request('screen')` | ok | `NotAllowedError` | `NotAllowedError` | ok |
| `navigator.vibrate()` | `true` | `false` | `false` | `false` |
| `clipboard.writeText()` | ok | `NotAllowedError` | `NotAllowedError` | ok when the frame has focus |
| `alert()` / `confirm()` | work | return instantly / `false` without `allow-modals` | not reliably testable headless; use in-app dialogs | same |
| `<a download>` click | no exception | no exception, but the download is blocked without `allow-downloads` [bcd] | no exception | no exception |
| `AudioContext` | running after a gesture | `suspended` until a gesture **inside the frame** | same | same |
| `new Worker(blobUrl)` | ok | ok | ok | ok |

Document-URL matters too [measured]:

| Document | `history.pushState` to a new URL | React Router `HashRouter` | Safe router |
|---|---|---|---|
| `http(s)://…` (also inside any iframe) | ok | ok | `HashRouter` |
| `file://…/index.html` | ok for hash | ok — **but a multi-file Vite build does not load at all** (module scripts are CORS-blocked from origin `null`) | single-file build + `HashRouter` |
| `blob:` iframe | ok for hash | ok | `HashRouter` or `MemoryRouter` |
| `about:srcdoc` iframe | **throws `SecurityError`** | **crashes** (`Failed to construct 'URL': Invalid URL` when sandboxed) | **`MemoryRouter`** |

### 5. Numbers worth hard-coding

| Thing | Value | Source |
|---|---|---|
| `SpeechSynthesisUtterance.rate` / `pitch` / `volume` | 0.1–10 (default 1) / 0–2 (default 1) / 0–1 | Web Speech spec [unverified today]; expose only 0.6–1.4 for rate |
| Max characters per utterance chunk | about 180 (stay well under ~15 s of speech) | [unverified] workaround |
| `localStorage` capacity | 5,242,262 UTF-16 code units in Chrome 158 (about 5 MiB of characters) | [measured] |
| Workbox precache per-file limit | 2 MiB; vite-plugin-pwa turns the warning into a **build error** | [pkg] |
| Vite asset inline limit | 4096 bytes (smaller `?url` assets become `data:` URIs) | [pkg] |
| Vite `json.stringify: 'auto'` threshold | 10 kB, and only with `json.namedExports: false` | [pkg] + [measured] |
| Vite default build target | Chrome 111, Edge 111, Firefox 114, Safari 16.4 | [pkg] |
| Tailwind 4 effective floor | Chrome 111, Safari 16.4, Firefox 128 (needs `@property`, `color-mix()`) | [bcd] |
| Speech recording size at 64 kbit/s | about 480 kB per minute | arithmetic |

---

## Detailed findings

### A. Toolchain and libraries

#### A1. Vite 8.4

Install: `npm i -D vite @vitejs/plugin-react`. Minimal config:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',                       // relative URLs: works from any sub-path
  plugins: [react(), tailwindcss()],
  json: { namedExports: false, stringify: 'auto' },
})
```

Changes versus Vite 5–7 that trip people up [pkg, from `dist/node/index.d.ts`]:

- `build.rollupOptions` and `optimizeDeps.esbuildOptions` are deprecated aliases; write `build.rolldownOptions` / `optimizeDeps.rolldownOptions`. The top-level `esbuild` option is deprecated in favour of `oxc`. `build.commonjsOptions` is a no-op.
- `build.minify` defaults to `'oxc'`; CSS is minified with Lightning CSS.
- `build.target` defaults to `'baseline-widely-available'`; lowest transform target is ES2015. Syntax only, no polyfills.
- Manual chunking: `output.manualChunks` (function form only) and `advancedChunks` are deprecated. Use `output.codeSplitting: { groups: [{ name, test, priority }] }`; `inlineDynamicImports` becomes `codeSplitting: false` [pkg, rolldown types].
- `resolve.tsconfigPaths: true` is built in (default `false`), so `vite-tsconfig-paths` is unnecessary.
- `import.meta.glob`: `as` is deprecated; use `{ query: '?url', import: 'default' }`. Other options: `eager`, `import`, `base`, `exhaustive`, `caseSensitive`.
- A future major will load the config natively; Vite already warns if a config imports another local file without its extension [measured]. See A11 for the knock-on effect.

#### A2. @vitejs/plugin-react 6.3

`react()` handles Fast Refresh and the automatic JSX runtime through Oxc. The old `babel` option is gone; Babel needs the separate `@rolldown/plugin-babel`. React Compiler is optional: `react({ compiler: true })` uses an experimental Rust port (`oxc-transform-react`), or use `reactCompilerPreset()` with Babel [pkg]. Recommendation: do not enable the compiler for v1. Keep component files exporting only components, or Fast Refresh falls back to full reloads.

#### A3. React 19.3

Verified exports in 19.3.1 [measured]: `Activity`, `ViewTransition`, `addTransitionType`, `use`, `useActionState`, `useEffectEvent`, `useOptimistic`, `cacheSignal`. From React 19.0 [unverified today, well known]: `ref` is a normal prop (no `forwardRef` needed), `<Context>` can be rendered as the provider, ref callbacks may return cleanup functions, `useRef()` requires an argument in the types, and the global `JSX` namespace is `React.JSX`.

#### A4. React Router 8.5 (and why not `react-router-dom`)

v8.0.0 major changes [pkg, CHANGELOG]: the `react-router-dom` package was removed; packages are ESM-only; minimum Node 22.22.0 and React 19.2.7; middleware always on; `json` and `defer` are not exported (use `data`).

```tsx
import { HashRouter, MemoryRouter, Routes, Route, Link, Outlet, useParams } from 'react-router'
// data mode: createHashRouter from 'react-router', RouterProvider from 'react-router/dom'
```

The bundled v8 docs deprecate the router's own `viewTransition` prop, `useViewTransitionState` and NavLink's `isTransitioning` in favour of React's `<ViewTransition>` (needs React 19.3) [pkg]. Wrapping `<Outlet />` in `<ViewTransition>` made link navigations call `document.startViewTransition` in Chrome 158 with a plain `HashRouter`; Back/Forward did not animate, as the docs warn [measured].

Internals worth knowing [pkg, `lib/router/history.js`]: on `push`, a failing `pushState` falls back to `window.location.assign(url)`. Inside an `about:srcdoc` frame that would navigate the iframe to the *parent's* URL, which is why `MemoryRouter` is required there.

If the team stays on v7: `npm i react-router-dom@7` still works and re-exports everything, but it is a dead end.

#### A5. TypeScript 7.0 (native compiler)

Measured with `tsc` 7.0.2:

| Old habit | Result in 7.0 |
|---|---|
| `"baseUrl": "."` | error TS5102 "has been removed". Use `paths` with `./`-relative targets: `"@/*": ["./src/*"]` |
| `"moduleResolution": "node"` / `"node10"` / `"classic"` | error TS5108. Allowed: `bundler` (default), `node16`, `nodenext` |
| `"target": "es5"` | removed. Allowed `es2015`…`es2025`, `esnext`; default `es2025` |
| `"module": "amd"` / `umd` / `system`, `outFile`, `downlevelIteration` | removed |
| `esModuleInterop: false`, `allowSyntheticDefaultImports: false`, `alwaysStrict: false` | removed (always on) |
| `importsNotUsedAsValues` | unknown option; use `verbatimModuleSyntax` |
| relying on auto-included `@types/*` | **`types` now defaults to `[]`**: `process`, `vite/client`, test globals must be listed |
| `import './index.css'` with no ambient types | error TS2882, because `noUncheckedSideEffectImports` defaults to `true`; fixed by `"types": ["vite/client"]` |
| `strict` unset | defaults to `true` |
| `import ts from 'typescript'` in tooling | only `version` is exported; tools needing the JS compiler API cannot use `typescript@7`. `tsx`, Vite and Vitest are unaffected (they do not call tsc) |

New flags seen in `--help`: `--checkers`, `--builders`, `--singleThreaded`, `stableTypeOrdering`. `tsc --init` now emits `module: nodenext`, `types: []`, `verbatimModuleSyntax`, `isolatedModules`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.

Recommended `tsconfig.json` (type-checks the scratch app):

```jsonc
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "noEmit": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "erasableSyntaxOnly": true,
    "noUncheckedIndexedAccess": true,
    "skipLibCheck": true,
    "types": ["vite/client", "node", "dom-speech-recognition"],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src", "scripts", "tests", "vite.config.ts"]
}
```

Add `"vite-plugin-pwa/client"` to `types` if the PWA plugin is used (`"vite-plugin-pwa/react"` alone does not declare `virtual:pwa-register`) [measured]. Two DOM typing traps [measured]: `AnalyserNode.getByteTimeDomainData` requires `Uint8Array<ArrayBuffer>` (a plain `Uint8Array` annotation fails), and `navigator.vibrate`, `navigator.wakeLock`, `document.startViewTransition` are typed as always present, so the compiler will not remind you to feature-detect.

#### A6. Tailwind CSS 4.3

```css
/* src/index.css */
@import "tailwindcss";
@import "@fontsource-variable/inter";

@custom-variant dark (&:where(.dark, .dark *));   /* class-driven dark mode */

@theme {
  --font-sans: "Inter Variable", ui-sans-serif, system-ui, sans-serif;
  --color-brand-500: oklch(62% 0.19 255);
  --animate-pop: pop 0.3s ease-out;
  @keyframes pop { from { transform: scale(.9); opacity: 0 } to { transform: scale(1); opacity: 1 } }
}

@utility card { border-radius: var(--radius-2xl); padding: --spacing(4); }
```

No `tailwind.config.js`, no `postcss.config.js`, no `@tailwind base` directives. Theme tokens become CSS variables (`var(--color-brand-500)`). Verified by compiling with 4.3.5 [measured]:

| v3 habit | v4.3 reality |
|---|---|
| `bg-opacity-50`, `text-opacity-50` | **removed**; use `bg-black/50` |
| `ring` | now **1px**; the old look is `ring-3` |
| `shadow-sm` / `shadow` | shifted one step: old `shadow-sm` is `shadow-xs`, old `shadow` is `shadow-sm` |
| `rounded-sm` | old `rounded-sm` is `rounded-xs` |
| `outline-none` | now literally `outline-style: none`; the accessible version is `outline-hidden` |
| `hover:` | wrapped in `@media (hover: hover)`: **never applies on touch-only devices**; pair with `active:` |
| `dark:` | defaults to `prefers-color-scheme`; class mode needs the `@custom-variant` line above |
| bare `border` | no default grey; colour is `currentColor` |
| `flex-shrink-0`, `bg-gradient-to-r`, `!flex`, `bg-[--x]` | still compile but are deprecated; prefer `shrink-0`, `bg-linear-to-r`, `flex!`, `bg-(--x)` |
| safe-area utilities | none built in; use `pb-[env(safe-area-inset-bottom)]` |

Built in and useful here: `motion-safe:` / `motion-reduce:`, container queries (`@container`, `@md:`), `starting:`, `not-*`, `pointer-coarse:`, `h-dvh`, `text-balance`, `scheme-light-dark`, `field-sizing-content`.

#### A7. motion 14

`npm i motion`; `import { motion, AnimatePresence, MotionConfig, useReducedMotion } from "motion/react"`. `motion` depends on `framer-motion@14.14.0`, which is still published, but new code should not import it [pkg]. Entry points: `motion/react`, `motion/react-m`, `motion/react-mini`, `motion/react-client`, and `motion/react-animate-view` (`AnimateView`, needs React 19.3) [pkg]. `MotionConfig` accepts `reducedMotion: "user" | "always" | "never"` and `skipAnimations` (handy in E2E tests) [pkg]. No changelog ships in the package, so the 12→13→14 breaking changes were **not** verified; the classic API compiled and ran in the smoke test.

#### A8. lucide-react 1.82

Verified by importing the package [measured]: `Github`, `Twitter`, `Facebook`, `Instagram`, `Linkedin`, `Youtube`, `Chrome`, `Slack`, `Figma` are **not exported** (brand icons removed in 1.x). Old names remain as aliases of the same component, checked by identity: `CheckCircle` = `CircleCheckBig`, `CheckCircle2` = `CircleCheck`, `AlertTriangle` = `TriangleAlert`, `AlertCircle` = `CircleAlert`, `Loader2` = `LoaderCircle`, `HelpCircle` = `CircleHelp` = `CircleQuestionMark`, `Home` = `House`, `Edit` = `SquarePen`, `BarChart3` = `ChartColumn`, `MoreHorizontal` = `Ellipsis`, `Filter` = `Funnel`, `Unlock` = `LockOpen`. Note the non-obvious pairs: `CheckCircle` is the *big* variant and `BarChart` is `ChartNoAxesColumnIncreasing`. Every icon is also exported with an `Icon` suffix and a `Lucide` prefix (`House` = `HouseIcon` = `LucideHouse`). `DynamicIcon` lives in `lucide-react/dynamic` (it lazy-loads; avoid for an offline app). New: `LucideProvider` for default size/stroke; `absoluteStrokeWidth` is deprecated in favour of `nonScalingStroke`. Icons are marked decorative unless given an accessibility prop or children, so icon-only buttons need `aria-label` on the button [pkg source].

#### A9. zustand 5.1

```ts
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'
```

Read from the 5.1.0 source [pkg]: `createJSONStorage(() => localStorage)` returns `undefined` when *accessing* storage throws, and `persist` then runs in memory with a console warning on every `set`. But **`setItem` is not wrapped in try/catch**: a `QuotaExceededError` propagates out of `set()` into the component. Always pass a storage object that swallows errors (snippet G2). Corrupt JSON surfaces through `onRehydrateStorage(_, error)`. Use `version` + `migrate` from day one. From v5 [unverified today]: selectors that return a fresh object/array each call cause an infinite render loop unless wrapped in `useShallow`.

#### A10. zod 4.6

Verified by running 4.6.7 [measured]:

- `import * as z from 'zod'` and `import { z } from 'zod'` both give v4.
- Error customisation is `{ error: '…' }`. `message` still works; `required_error` / `invalid_type_error` are silently ignored.
- `error.errors` is gone (use `.issues`). Prefer `z.prettifyError(err)`, `z.treeifyError(err)`, `z.flattenError(err)`.
- String formats are top-level: `z.email()`, `z.uuid()`, `z.url()`, `z.iso.datetime()`.
- `z.record(z.enum(['a','b']), …)` is now **exhaustive**; `z.partialRecord` gives the old behaviour.
- `z.number()` rejects `Infinity`; `z.int()` accepts safe integers only.
- `.default()` applies even inside `.optional()`.
- `z.object({ a: z.unknown() })` rejects `{}`: the key is required.
- `z.toJSONSchema()` is built in.
- `zod/mini` uses functions: `z.optional(z.string())`, `z.int().check(z.nonnegative())`.

#### A11. Vitest 5.1 with jsdom 31

```ts
// vite.config.ts — one file for build and tests (what this repo already does)
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['src/**/*.test.{ts,tsx}'], restoreMocks: true },
})
```

A separate `vitest.config.ts` that does `mergeConfig(viteConfig, …)` also works, but it is a two-sided trap [measured]: Vite warns unless the import is written `'./vite.config.ts'` with the extension, and TypeScript then raises TS5097 unless `"allowImportingTsExtensions": true` is set. The single-file form avoids both.

From the 5.1.2 types [pkg]: default `pool` is `'forks'`, default `environment` is `'node'`, `globals` is `false`; `projects` replaces workspaces; worker options are top-level (`maxWorkers`, `isolate`, `execArgv`, `vmMemoryLimit`). `poolOptions`, `workspace`, `defineWorkspace`, `minWorkers`, `environmentMatchGlobs` do not appear anywhere in the types. jsdom 31 lacks `matchMedia`, `indexedDB`, `speechSynthesis`, `ResizeObserver`, `IntersectionObserver`, `AudioContext`, `MediaRecorder`, `URL.createObjectURL`, `Element.animate`, `HTMLDialogElement.showModal`, `navigator.clipboard` and `mediaDevices` [measured]. Wrap platform APIs in small modules and mock those.

#### A12. vite-plugin-pwa 2.0

The virtual `registerSW` checks `'serviceWorker' in navigator`, constructs Workbox inside a promise and routes every failure to `onRegisterError` [pkg source]. In a sandboxed iframe this logged one info line and the app kept working [measured]. Defaults [pkg source]: `registerType: 'prompt'`, `injectRegister: 'auto'`, `strategies: 'generateSW'`, `navigateFallback: 'index.html'`, `cleanupOutdatedCaches: true`, manifest `theme_color: '#42b883'` (override it). `registerType: 'autoUpdate'` turns on `skipWaiting` + `clientsClaim` and **reloads open tabs** when a new version activates, which would wipe a timed mock test. `VitePWA({ disable: true })` keeps the virtual module resolvable. With `base: './'` the worker registers as `./sw.js` with scope `./`; offline reload and an offline lazy-loaded JSON chunk both worked [measured].

#### A13. Fonts

`import "@fontsource-variable/inter"` gives the `wght` axis (100–900), `font-display: swap`, family `"Inter Variable"`, seven unicode-range subsets [pkg]. Browsers fetch only the subsets a page needs, but a naive `**/*.woff2` precache stores all seven (about 218 kB per family). The package ships type stubs, so the side-effect import passes TS 7's check. There are no per-subset CSS files; ignore unwanted subsets in the precache instead (G4).

### B. Browser capabilities

#### B1. Text-to-speech (`speechSynthesis`)

- Support is universal in real browsers but **absent in Android WebView** (many in-app browsers) [bcd]. A present API can still have **zero voices**: headless Chrome returned `[]`, fired `voiceschanged` with 0 voices, and `speak()` ended with `synthesis-failed` [measured]. Treat "no voices" as a normal state.
- Voice loading: Chrome returns `[]` first and fires `voiceschanged` later [unverified]; Firefox only starts loading voices after the first `getVoices()` call [bcd note]; Safari had no `voiceschanged` before 16 [bcd]. Call `getVoices()` immediately, listen for the event, poll, and time out (G5).
- **Chrome ~15 s cut-off** [unverified today; long-standing Chromium issue 679437]: desktop Chrome stops long utterances that use Google's network voices (`localService: false`) and may never fire `end`. Split text into sentence-sized utterances and chain them from `onend`. The pause/resume keep-alive trick must not be used on Android, where `pause()` cancels [bcd].
- `boundary` events are flagged partial on Chrome Android [bcd] and do not fire for Chrome's network voices [unverified]. Word highlighting must be optional; highlight per sentence chunk instead.
- Keep a reference to each utterance, or Chrome may garbage-collect it and drop `onend`; call `cancel()` before a new sequence and on route change/`pagehide`; the first `speak()` must come from a user gesture [unverified].
- Voices and accents [unverified, device dependent]:

| Platform | Typical English voices |
|---|---|
| Chrome desktop | OS voices plus network voices "Google UK English Female/Male" (en-GB) and "Google US English" |
| Edge desktop | "Microsoft … Online (Natural)" network voices covering en-GB, en-US, en-AU, en-CA, en-NZ, en-IN, en-IE, en-ZA |
| Windows (any browser) | Installed language packs: en-US, en-GB, optionally en-AU, en-CA, en-IN |
| macOS / iOS | Samantha (en-US), Daniel (en-GB), Karen (en-AU), Moira (en-IE), Rishi (en-IN), Tessa (en-ZA); premium/Siri voices are not exposed |
| Android | Whatever the system TTS engine provides (usually en-GB, en-US, en-AU, en-IN). `lang` may be reported as `en_GB`; `.voice` can be ignored, so always set `.lang` |
| Firefox | OS voices only |

  en-GB and en-US are nearly always available, en-AU often, **en-CA and en-NZ rarely**. Fall back en-NZ → en-AU → en-GB and en-CA → en-US, and show the learner which accent is actually playing.

#### B2. Speech recognition

- Chromium exposes both names since 139; Safari only `webkitSpeechRecognition`; Firefox desktop gained it in 160, seventeen days before this brief; Firefox Android has none [bcd].
- Chrome sends audio to a Google service, so it needs a network connection; Safari uses Apple's dictation service [unverified]. On-device recognition (`processLocally = true` after `SpeechRecognition.install()`) exists on desktop Chromium 139+ and Firefox 160+ only [bcd]. In Chrome 158, `available({ langs: ['en-GB'], processLocally: true })` returned `"downloadable"` at top level and `"unavailable"` in every iframe [measured]; do not gate on `available()`.
- `continuous` has no effect on Chrome Android, Samsung Internet or WebView [bcd]: recognition ends at the first pause. Restart from `onend` while the learner is still speaking and concatenate final results.
- Error codes [pkg types]: `aborted`, `audio-capture`, `bad-grammar`, `language-not-supported`, `network`, `no-speech`, `not-allowed`, `service-not-allowed`.
- In an iframe it needs `allow="microphone"`; otherwise `error: not-allowed` [measured].
- Passing a `MediaStreamTrack` to `start()` (to share one microphone with `MediaRecorder`) is Chromium desktop 135+ and Firefox 160+ only [bcd]. On phones, do not run the recogniser and recorder together [unverified].
- Product stance: a transcript is a convenience, not evidence. Engines are trained mostly on native speech and silently "correct" grammar and pronunciation; never derive a band score from it.

#### B3. MediaRecorder and `getUserMedia`

- Needs a secure context (HTTPS or localhost) and, in iframes, `allow="microphone"` [measured].
- MIME types are browser-specific. Chrome 158 (Linux) [measured]: default `audio/webm;codecs=opus`; also `audio/webm`, `audio/webm;codecs=pcm`, `audio/mp4`, `audio/mp4;codecs=opus`. **Not** `audio/ogg`, `audio/mp4;codecs=mp4a.40.2`, `audio/wav`, `audio/mpeg`, `audio/aac`. Firefox defaults to `audio/ogg;codecs=opus`; Safari to `audio/mp4` (AAC), with WebM/Opus in recent versions [unverified]. Probe with `MediaRecorder.isTypeSupported()`, omit `mimeType` if nothing matches, and label the Blob with `recorder.mimeType`.
- Recordings are played back on the same device, so cross-browser playback is a non-issue unless exported.
- **WebM recordings report `audio.duration === Infinity`** in Chrome [measured]. Store your own `durationMs`.
- Stop every track when finished (clears the recording indicator; on iOS it also restores normal playback volume [unverified]).

#### B4. Level meter (Web Audio)

`AudioContext` → `createMediaStreamSource(stream)` → `AnalyserNode`; read `getByteTimeDomainData` each animation frame and compute RMS. Never connect the source to `destination` (feedback). Create and `resume()` the context inside the click handler; in iframes it stays `suspended` until a gesture inside the frame [measured]. The helper in G6 produced a live level against Chrome's fake microphone [measured]. Treat the meter as optional.

#### B5. Storage

- `localStorage`: synchronous, strings only, about 5 MiB of characters [measured]. Failure modes: property access throws in opaque-origin iframes [measured] and when the user blocks all site data [unverified]; `setItem` throws `QuotaExceededError` (`code === 22`, now a real class in Chrome 138+ [measured + bcd]; Firefox's legacy name is `NS_ERROR_DOM_QUOTA_REACHED`); private windows work but are erased on close [unverified]; storage in a cross-site iframe is partitioned per embedding site [measured: works; partitioning itself unverified].
- **Safari deletes script-writable storage after 7 days without a visit** unless the site is installed to the Home Screen [unverified, WebKit ITP policy]. This is the biggest data-loss risk for a progress tracker.
- `navigator.storage.persist()` returned `false` in headless Chrome [measured]; Chrome grants it heuristically (installed or highly engaged sites) [unverified]. Call it after meaningful progress and never depend on it.
- IndexedDB: asynchronous, structured data and Blobs, large quota. `open()` throws synchronously in opaque-origin frames [measured]. Wrap with `idb-keyval` 6.3.0 or `idb` 8.0.4.
- Split: progress and settings (well under 1 MB) in `localStorage` via zustand `persist`; recordings and essay drafts in IndexedDB; content ships in the bundle.

#### B6. Wake lock and vibration

- Wake lock: request on entering a timed test; the browser releases it whenever the tab is hidden, so re-request on `visibilitychange` (G7). It rejects under battery saver [unverified] or a blocking permissions policy [measured].
- Vibration: Android Chromium only in practice. Never on iOS or Safari; removed from Firefox desktop, a no-op on Firefox Android [bcd]. A tiny optional extra, behind a setting.

#### B7. Exporting and importing progress

- Export ladder (G8): Web Share with a file on touch devices where `navigator.canShare({ files })` is true → `<a download>` with a Blob URL → clipboard → a read-only text box.
- Chrome's Web Share file allow-list reportedly excludes `.json` [unverified]; share the backup as `.txt` (`text/plain`) and let `canShare()` decide.
- `<a download>` does nothing in sandboxed iframes without `allow-downloads` and in some in-app browsers, without throwing [measured for the sandbox]. The function cannot know it worked; always show the manual-copy fallback when embedded.
- Import: `<input type="file" accept=".json,.txt,application/json,text/plain">` plus a paste box; `await file.text()`; `JSON.parse` in try/catch; validate with zod; show `z.prettifyError`; confirm before overwriting.

#### B8. PWA

- Installability [bcd]: Chromium needs `name`, `icons` (192 and 512 PNG, plus a maskable one), `display`, a service worker and HTTPS. `beforeinstallprompt` is Chromium-only. Safari ignores manifest icons when an `apple-touch-icon` link exists and ignores `background_color` and `orientation`. Firefox desktop cannot install web apps.
- iOS: the user must choose Share → Add to Home Screen; there is no prompt API. An installed app has storage separate from the Safari tab, so progress does not carry over [unverified] — offer export/import in the install hint.
- Service workers are unavailable on plain HTTP, `file://`, opaque-origin iframes [measured], Android WebView in-app browsers and iOS WKWebView apps without the entitlement [bcd]. Offline support must be an enhancement.

#### B9. Code-splitting JSON content [measured on Vite 8.4.0]

- `import.meta.glob('./content/**/*.json', { import: 'default' })` produces **one hashed JS chunk per file**, loaded on demand. `import(\`./content/reading/${id}.json\`)` behaves the same.
- JSON becomes a JS module. With the default `json.namedExports: true` it is an object literal and `json.stringify` has **no effect**. With `namedExports: false`, files above 10 kB are emitted as `JSON.parse("…")`, which engines parse faster than a large literal [unverified performance claim]. All imports must then use the default export.
- Importing a file both statically and dynamically triggers `[INEFFECTIVE_DYNAMIC_IMPORT]` and the file stays in the main bundle. Keep a small eager index separate from lazy bodies.
- `?url` emits a real `.json` asset to `fetch()`; files under 4 kB become `data:` URIs. `?raw` gives a string.
- The minifier may rewrite long string arrays as `"a,b,c".split(",")`; harmless.
- TypeScript infers a literal type from each statically imported JSON file. Type the glob (`import.meta.glob<ReadingTest>(…)`) and validate with zod in a build script.

#### B10. Reduced motion and colour scheme

- `prefers-reduced-motion` and `prefers-color-scheme` are supported everywhere relevant [bcd].
- Motion has four independent layers, each needing its own switch: Tailwind (`motion-safe:`), motion (`<MotionConfig reducedMotion="user">`), confetti (`disableForReducedMotion: true`) and view transitions (CSS below). React still called `startViewTransition` with reduced motion emulated [measured]:

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
}
```

- Offer an in-app "Reduce motion" setting (maps to `reducedMotion="always"` plus a root class) because exam-anxious learners may want calm without changing an OS setting.
- Theme: three states (system/light/dark) stored in settings, applied as a `.dark` class plus `color-scheme` on `<html>` (G9), with `<meta name="color-scheme" content="light dark">`. A pre-paint inline script must wrap its storage read in try/catch.

#### B11. View Transitions

Same-document transitions are in Chrome 111, Safari 18 and Firefox 144 [bcd]; older browsers simply navigate without animation. Use React's `<ViewTransition>` around the route outlet. Keep them short (under 250 ms) and never run them during a timed section.

---

## Recommended stack

| Concern | Choice | Why |
|---|---|---|
| Build | Vite 8.4, `base: './'`, `json: { namedExports: false, stringify: 'auto' }`, default target | Sub-path hosting; fast JSON parsing |
| Second build target | `vite-plugin-singlefile` 2.3.4 (peer `vite ^8`) producing one self-contained `index.html` | The only form that ran from `file://`, `srcdoc` and `blob:` frames [measured]; 868 kB for the scratch app |
| UI | React 19.3 + react-router 8 (`HashRouter`, `MemoryRouter` fallback) | No server rewrites; survives embedding |
| Types | TypeScript 7.0, tsconfig from A5, `tsc --noEmit` in `build` | 0.7 s typecheck |
| Styling | Tailwind 4.3 via `@tailwindcss/vite`, class-based dark variant | — |
| Animation | motion 14 through `LazyMotion`/`m`; React `<ViewTransition>`; confetti lazy-loaded | Saves about 15 kB gzip |
| State | zustand 5.1 `persist` with a non-throwing storage adapter, `version` + `migrate` | — |
| Validation | `zod/mini` at runtime (backup import); full `zod` only in build scripts | Saves about 19 kB gzip |
| Large data | IndexedDB via `idb-keyval` for recordings | — |
| Offline | vite-plugin-pwa 2, `registerType: 'prompt'`, `injectRegister: false`, guarded dynamic import | Fails soft; no surprise reloads |
| Fonts | `@fontsource-variable/*`, latin + latin-ext precached | — |
| Tests | Vitest 5.1 + jsdom 31 + Testing Library; Playwright against real Chrome for platform features | jsdom has none of the platform APIs |

Validated PWA block (built successfully; precached only latin fonts):

```ts
VitePWA({
  registerType: 'prompt',
  injectRegister: false,
  manifest: {
    id: './', name: 'IELTS Prep', short_name: 'IELTS Prep', start_url: './', scope: './',
    display: 'standalone', theme_color: '#6D5EF5', background_color: '#f4f6ff',
    icons: [
      { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,json,webmanifest}'],
    globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
    maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
  },
})
```

---

## Gotchas with code

Every code block in this brief was extracted and type-checked with TypeScript 7.0.2 (`strict`, `noUncheckedIndexedAccess`). The logic of G1–G3 and G6–G9 also ran in Chrome 158; G5 could only be exercised down its "no voices" path there. `showUpdateToast` and `showToast` in G3 are placeholders for app UI.

**G1. Choose the router by document type.**

```tsx
import { HashRouter, MemoryRouter } from 'react-router'

const urlRoutingOk = (() => {
  try {
    const p = window.location.protocol
    if (p !== 'http:' && p !== 'https:' && p !== 'file:' && p !== 'blob:') return false // about:srcdoc, data:
    window.history.replaceState(window.history.state, '', window.location.href)
    return true
  } catch { return false }
})()
export const Router = urlRoutingOk ? HashRouter : MemoryRouter
```

**G2. Storage that never throws** (pass to zustand as `createJSONStorage(() => safeStorage)`).

```ts
const mem = new Map<string, string>()
function probe(): Storage | null {
  try {
    const s = window.localStorage            // the getter itself throws in opaque-origin iframes
    s.setItem('__probe__', '1'); s.removeItem('__probe__')
    return s
  } catch { return null }
}
const ls = probe()
export const storageKind: 'local' | 'memory' = ls ? 'local' : 'memory'
export const isQuotaError = (e: unknown) =>
  e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014)

export const safeStorage = {
  getItem: (k: string): string | null => { try { return ls ? ls.getItem(k) : (mem.get(k) ?? null) } catch { return mem.get(k) ?? null } },
  setItem: (k: string, v: string): void => {
    mem.set(k, v)
    try { ls?.setItem(k, v) } catch (e) { if (isQuotaError(e)) window.dispatchEvent(new CustomEvent('app:storage-full')) }
  },
  removeItem: (k: string): void => { mem.delete(k); try { ls?.removeItem(k) } catch { /* ignore */ } },
}
```

Show a persistent "Progress is not being saved on this device" banner when `storageKind === 'memory'`.

**G3. Service worker registration that cannot break the app.**

```ts
if (import.meta.env.PROD) {
  void (async () => {
    try {
      if (!('serviceWorker' in navigator) || !window.isSecureContext) return
      const { registerSW } = await import('virtual:pwa-register')
      const update = registerSW({
        onNeedRefresh: () => showUpdateToast(() => update()),   // never reload during a timed test
        onOfflineReady: () => showToast('Ready to use offline'),
        onRegisterError: (e) => console.info('[sw] unavailable', e),
      })
    } catch (e) { console.info('[sw] skipped', e) }
  })()
}
```

Do not write `navigator.serviceWorker?.register(...)`: in a sandboxed frame the property read itself throws.

**G4. Sandboxed iframes need CORS headers or a single file.** Vite emits `<script type="module" crossorigin>` and `<link rel="stylesheet" crossorigin>`. From an opaque origin (`sandbox` without `allow-same-origin`, or `file://`) these are CORS requests with `Origin: null` and are blocked unless the host answers `Access-Control-Allow-Origin: *`. Either configure the host, ask the embedder for `sandbox="allow-scripts allow-same-origin allow-downloads allow-modals"`, or ship the single-file build. The embedder's ideal tag:

```html
<iframe src="https://app.example/" allow="microphone; screen-wake-lock; clipboard-write; web-share; autoplay"></iframe>
```

**G5. Voices and long text.**

```ts
const norm = (lang: string) => lang.replace('_', '-').toLowerCase()   // some Android builds report en_GB

export function loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return Promise.resolve([])
  const synth = window.speechSynthesis
  const now = synth.getVoices()                    // also starts loading in Firefox
  if (now.length) return Promise.resolve(now)
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true; clearInterval(poll); clearTimeout(timer)
      synth.removeEventListener?.('voiceschanged', finish)
      resolve(synth.getVoices())                   // may still be [] — a valid result
    }
    const poll = setInterval(() => { if (synth.getVoices().length) finish() }, 250)
    const timer = setTimeout(finish, timeoutMs)
    synth.addEventListener?.('voiceschanged', finish)
  })
}

export function chunkForSpeech(text: string, maxChars = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const sentences = 'Segmenter' in Intl
    ? Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(clean), (s) => s.segment.trim()).filter(Boolean)
    : (clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [clean])
  const out: string[] = []
  let buf = ''
  const flush = () => { if (buf) { out.push(buf); buf = '' } }
  const add = (p: string) => { if ((buf + ' ' + p).trim().length <= maxChars) buf = (buf + ' ' + p).trim(); else { flush(); buf = p } }
  for (const s of sentences) {
    if (s.length <= maxChars) { add(s); continue }
    for (const part of s.split(/(?<=[,;:])\s+/)) {
      if (part.length <= maxChars) add(part); else for (const w of part.split(' ')) add(w)
    }
  }
  flush()
  return out
}

const live = new Set<SpeechSynthesisUtterance>()    // hold references so onend always fires

export function speak(chunks: string[], voice: SpeechSynthesisVoice | null, lang: string, rate = 1) {
  const synth = window.speechSynthesis
  let cancelled = false
  synth.cancel()                                    // clear any stuck queue
  const done = new Promise<'ended' | 'cancelled' | 'error'>((resolve) => {
    const next = (i: number) => {
      if (cancelled) return resolve('cancelled')
      const chunk = chunks[i]
      if (chunk === undefined) return resolve('ended')
      const u = new SpeechSynthesisUtterance(chunk)
      if (voice) u.voice = voice
      u.lang = voice ? norm(voice.lang) : lang      // Android may ignore .voice
      u.rate = Math.min(2, Math.max(0.5, rate))
      live.add(u)
      u.onend = () => { live.delete(u); next(i + 1) }
      u.onerror = (e) => { live.delete(u); resolve(e.error === 'interrupted' || e.error === 'canceled' ? 'cancelled' : 'error') }
      synth.speak(u)
    }
    setTimeout(() => next(0), 60)                   // speak() right after cancel() can be dropped
  })
  return { done, cancel: () => { cancelled = true; synth.cancel() } }
}
```

`Intl.Segmenter` split "Dr. Smith arrived at 9 a.m. to give the lecture." as one sentence in Node 22 [measured]; the regex fallback would not. When picking a voice, prefer `localService: true` (works offline, no cut-off).

**G6. Recording with a level meter.**

```ts
const CANDIDATES = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']
export const pickMimeType = () =>
  typeof MediaRecorder === 'undefined' ? undefined : CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t))

export async function startRecording() {            // call from a click handler
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  const mimeType = pickMimeType()
  const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const started = performance.now()

  let ctx: AudioContext | null = null
  let analyser: AnalyserNode | null = null
  let buf: Uint8Array<ArrayBuffer> | null = null    // plain `Uint8Array` fails to type-check
  try {
    ctx = new AudioContext(); void ctx.resume()
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024
    ctx.createMediaStreamSource(stream).connect(analyser)   // not to ctx.destination
    buf = new Uint8Array(analyser.fftSize)
  } catch { ctx = null; analyser = null }

  const cleanup = () => { stream.getTracks().forEach((t) => t.stop()); void ctx?.close().catch(() => {}) }
  rec.start(1000)                                   // timeslice: a crash loses at most ~1 s
  return {
    getLevel(): number {                            // 0..1, call in requestAnimationFrame
      if (!analyser || !buf) return 0
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (const v of buf) { const x = (v - 128) / 128; sum += x * x }
      return Math.min(1, Math.sqrt(sum / buf.length) * 2.5)
    },
    stop: () => new Promise<{ blob: Blob; mimeType: string; durationMs: number }>((resolve) => {
      rec.onstop = () => {
        cleanup()
        const type = rec.mimeType || mimeType || 'audio/webm'
        resolve({ blob: new Blob(chunks, { type }), mimeType: type, durationMs: performance.now() - started }) // keep durationMs
      }
      rec.stop()
    }),
  }
}
```

Map errors to plain language: `NotAllowedError` → permission denied, or blocked by the embedding page when `document.featurePolicy?.allowsFeature('microphone')` is `false` (Chromium-only API); `SecurityError` → embedded without microphone access; `NotFoundError` → no microphone; `NotReadableError` → in use by another app; `!isSecureContext` → needs HTTPS.

**G7. Wake lock.**

```ts
export function keepAwake(): () => void {
  let sentinel: WakeLockSentinel | null = null
  let active = true
  const acquire = async () => {
    if (!active || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    try { sentinel = await navigator.wakeLock.request('screen') } catch { /* battery saver, policy, hidden */ }
  }
  const onVis = () => { if (document.visibilityState === 'visible') void acquire() }
  document.addEventListener('visibilitychange', onVis)
  void acquire()
  return () => { active = false; document.removeEventListener('visibilitychange', onVis); void sentinel?.release().catch(() => {}) }
}
export const buzz = (ms = 12) => { try { return 'vibrate' in navigator ? navigator.vibrate(ms) : false } catch { return false } }
```

**G8. Backup export ladder.**

```ts
export async function exportBackup(json: string, stamp: string): Promise<'shared' | 'downloaded' | 'copied' | 'manual'> {
  try {
    const file = new File([json], `ielts-prep-backup-${stamp}.txt`, { type: 'text/plain' })
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file], title: 'IELTS Prep backup' })
      return 'shared'
    }
  } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return 'manual' }
  try {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `ielts-prep-backup-${stamp}.json` })
    document.body.append(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    if (window.self === window.top) return 'downloaded'   // when embedded the click may be ignored silently
  } catch { /* fall through */ }
  try { await navigator.clipboard.writeText(json); return 'copied' } catch { return 'manual' }
}
```

**G9. Theme.**

```ts
export type ThemePref = 'system' | 'light' | 'dark'
export function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}
// re-apply on matchMedia('(prefers-color-scheme: dark)') 'change' while pref === 'system'
```

**G10. Smaller traps.**

- `import('virtual:pwa-register')` fails the build if the plugin is absent from a config; use `VitePWA({ disable: true })` there.
- Tailwind `hover:` never fires on phones; every tappable element needs `active:` or `focus-visible:` feedback.
- `registerType: 'autoUpdate'` reloads tabs mid-session. Use `'prompt'`.
- A zustand selector returning a new object needs `useShallow`.
- jsdom tests need a `matchMedia` stub before anything from motion or theme code renders.
- `document.startViewTransition`, `navigator.wakeLock` and `navigator.vibrate` type-check without guards but are missing in some browsers; guard with `'x' in obj`.
- Importing the same JSON file statically and lazily silently defeats code-splitting.

---

## Implications for the app

**Features**

1. **Capability check screen** (Settings → "Device check") that runs the probes from Key facts §4 and reports in plain language: saving progress, offline, listening voices found (count and accents), microphone, recording format, screen-awake. It doubles as a support tool.
2. **Listening practice audio**: synthetic voices cannot be guaranteed (none on Android WebView, sometimes zero voices) and accents vary by device. Always show the transcript option after an attempt, show the accent in use, let the learner choose a voice, default rate 1.0 with a 0.6–1.4 slider, and offer "read the script yourself" when no voice exists. Do not promise NZ or Canadian accents.
3. **Speaking practice**: recording plus playback plus a self-assessment checklist is the dependable core. Live transcription is an optional helper labelled "approximate; needs internet in most browsers; your audio is processed by your browser's speech service". Hide it where unsupported.
4. **Progress safety**: versioned backup export/import; a "Back up your progress" nudge after milestones and before the 7-day Safari window can bite; a clear banner when storage is unavailable; `storage.persist()` requested quietly after the first completed activity.
5. **Timed tests**: wake lock while the timer runs; no view transitions or confetti inside the test; update prompts deferred until the test ends; timer derived from timestamps (not tick counts) so a backgrounded tab stays accurate.
6. **Offline**: precache app shell and content chunks; show "Ready to use offline" once; label speech recognition as online-only.
7. **Install hints**: Chromium uses `beforeinstallprompt`; iOS gets a static Share → Add to Home Screen hint; Firefox desktop gets none. Mention that an installed copy on iOS starts with empty progress (import the backup).
8. **Two build outputs**: the normal PWA build for hosting, and a single-file build for sandboxed previews, `file://` use and sharing as one HTML file.
9. **Accessibility**: an in-app "Reduce motion" toggle in addition to the OS setting; icon-only buttons need labels; touch feedback through `active:` states.

**Suggested learner-facing wording (own words, safe to reuse)**

- "Your progress is saved only in this browser on this device. Export a backup regularly."
- "The practice voice is a computer voice from your device, so it may sound different from the recordings in the real test."
- "The transcript is produced automatically and can contain mistakes. It is not a score."
- "Recordings stay on your device and are never uploaded."

**Engineering notes for this repo**

- `tsconfig.json` should add `dom-speech-recognition` to `types` (and install `@types/dom-speech-recognition`) before any speech-recognition code is written.
- The claim that the relative-base build runs from any folder or sandboxed iframe holds only with CORS headers or the single-file build (G4).
- `engines.node` should be `>=22.22.2`.
- Consider `json: { namedExports: false, stringify: 'auto' }` once content files grow.

---

## Open questions / uncertainty

1. **Chrome's ~15 s speech cut-off**: not re-verified against Chrome 158 (headless Chrome has no voices). Chunking is harmless if it has been fixed.
2. **Safari and iOS behaviour** (voices, the silent switch and TTS, MediaRecorder containers, storage eviction after 7 days, speech recognition inside Home Screen apps, separate storage for installed apps): all from prior knowledge. Needs a pass on a real iPhone and Mac.
3. **Android specifics** (underscore language tags, ignored `.voice`, recogniser and recorder competing for the microphone): prior knowledge only.
4. **Firefox 160 speech recognition**: BCD lists it as shipped on desktop on 2026-11-10; quality, privacy model and service dependency unknown. Edge's recogniser is listed as supported, but whether it returns results was not tested.
5. **Web Share file-type allow-list** (whether `.json` is accepted): unverified; the code relies on `canShare()`.
6. **Storage quotas** beyond the measured Chrome `localStorage` figure, and `persist()` grant heuristics: not re-checked.
7. **motion 13/14 and Vitest 4/5 migration notes**: no changelog in the packages and the docs sites were unreachable; only the APIs used in the smoke test are confirmed.
8. **Which embedding host is intended**: sandbox flags decide whether storage, downloads, microphone and offline work at all.
9. All browser measurements are Chrome 158 headless on Linux. Firefox, Safari and mobile were not run.
10. To lift these limits, allow `developer.mozilla.org`, `vite.dev`, `tailwindcss.com`, `motion.dev`, `vitest.dev`, `webkit.org`, `developer.chrome.com` and `issues.chromium.org` in the session's network settings, or raise the web-search budget.

---

## Sources

Read or executed today (official):

- npm registry package contents and release dates: https://www.npmjs.com/package/vite/v/8.4.0 · https://www.npmjs.com/package/@vitejs/plugin-react/v/6.3.0 · https://www.npmjs.com/package/rolldown/v/1.3.4 · https://www.npmjs.com/package/react/v/19.3.1 · https://www.npmjs.com/package/react-router/v/8.5.3 (bundled `CHANGELOG.md` and `docs/`) · https://www.npmjs.com/package/react-router-dom/v/7.18.7 · https://www.npmjs.com/package/typescript/v/7.0.2 · https://www.npmjs.com/package/tailwindcss/v/4.3.5 · https://www.npmjs.com/package/@tailwindcss/vite/v/4.3.5 · https://www.npmjs.com/package/motion/v/14.14.0 · https://www.npmjs.com/package/lucide-react/v/1.82.0 · https://www.npmjs.com/package/zustand/v/5.1.0 · https://www.npmjs.com/package/zod/v/4.6.7 · https://www.npmjs.com/package/vitest/v/5.1.2 · https://www.npmjs.com/package/jsdom/v/31.0.1 · https://www.npmjs.com/package/vite-plugin-pwa/v/2.0.0 · https://www.npmjs.com/package/workbox-window/v/7.4.1 · https://www.npmjs.com/package/vite-plugin-singlefile/v/2.3.4 · https://www.npmjs.com/package/canvas-confetti/v/1.9.4 · https://www.npmjs.com/package/@fontsource-variable/inter/v/5.3.0 · https://www.npmjs.com/package/@types/dom-speech-recognition/v/0.0.12
- MDN browser-compat-data 8.1.11: https://www.npmjs.com/package/@mdn/browser-compat-data/v/8.1.11 (repository https://github.com/mdn/browser-compat-data)
- web-features 3.48.0 (Baseline): https://www.npmjs.com/package/web-features/v/3.48.0 (repository https://github.com/web-platform-dx/web-features)
- Local measurements: Chrome for Testing 158.0.8127.36 driven by Playwright 1.63.0; Node 22.23.5.

Referenced by the above but **not fetched** (network blocked) — canonical pages for the same facts:

- https://developer.mozilla.org/docs/Web/API/SpeechSynthesis
- https://developer.mozilla.org/docs/Web/API/SpeechRecognition
- https://developer.mozilla.org/docs/Web/API/MediaRecorder
- https://developer.mozilla.org/docs/Web/API/Screen_Wake_Lock_API
- https://developer.mozilla.org/docs/Web/API/Navigator/vibrate
- https://developer.mozilla.org/docs/Web/API/Navigator/share
- https://developer.mozilla.org/docs/Web/API/Document/startViewTransition
- https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/iframe
- https://webaudio.github.io/web-speech-api/
- https://w3c.github.io/mediacapture-record/
- https://w3c.github.io/screen-wake-lock/
- https://w3c.github.io/web-share/
- https://storage.spec.whatwg.org/
- https://drafts.csswg.org/css-view-transitions-1/
- https://react.dev/reference/react/ViewTransition
- https://rolldown.rs/reference/OutputOptions.codeSplitting
- https://oxc.rs/docs/guide/usage/transformer/lowering#target
- https://aka.ms/tsconfig
- https://vite.dev/guide/migration
- https://tailwindcss.com/docs/upgrade-guide
- https://vite-pwa-org.netlify.app/guide/
- https://lucide.dev/guide/packages/lucide-react
- https://motion.dev/docs/react
- https://fontsource.org/docs/getting-started/introduction
- Chromium issues cited in BCD notes: 40715888 (TTS boundary events on Android), 40542648 and 40729163 (desktop Web Share); legacy Chromium issue 679437 (speech stops after ~15 s, unverified); WebKit bug 254545 (wake lock in Home Screen apps).
