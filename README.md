# Cloud Nine IELTS

A free, offline IELTS preparation app for Academic and General Training. It has no login and no backend, and makes no network calls once loaded. Progress stays in the learner's browser and can be exported as a backup file.

## What is inside

| Area | Content |
|---|---|
| Listening | 32 recordings in 8 tests (about 200 minutes), 320 questions, practice and exam modes, transcripts with evidence highlighting |
| Reading | 36 passages (Academic and General Training), 480 questions, timed and relaxed modes, "show in text" review |
| Writing | 48 Task 1 visuals (charts, tables, processes, maps), 30 letters, 120 Task 2 essays, 12 band-sample sets (5.5 / 6.5 / 8 with examiner notes), instant writing checks |
| Speaking | 96 Part 1 topics, 96 cue cards with Part 3, a full test simulator, a pronunciation lab (minimal pairs, word stress, twisters, shadowing) |
| Vocabulary | 47 decks, about 2,900 words, spaced-repetition flashcards, quizzes, confused words, spelling bee, paraphrase practice |
| Grammar | 40 lessons, 560 exercises, 200 common mistakes with a quick-fire mode |
| Mock tests | 12 full tests with official timings, band scoring and answer review |
| Also | Learning path (10 stages), 9 word games with a daily challenge, a guide (60 articles, 90 FAQs, 40 myths), band calculator, study plans, requirements explorer, test-day planner, typing check, progress and achievements |

All practice material is original. Facts about the test (timings, band tables, requirements) come from official sources and are listed with their last-checked date in `src/data/facts.json` and `docs/RESEARCH.md`.

## Running it

```bash
npm install
npm run dev        # development server on http://127.0.0.1:5188
npm run build      # content index, typecheck, production build into dist/
npm run preview    # serve the production build
```

The build uses relative paths and hash routing, so `dist/` runs from any folder or static host. On a secure origin a service worker precaches the whole app, so it keeps working offline after the first visit.

## Android app (APK)

The same web app is packed as an Android app with Capacitor (`android/`, `capacitor.config.json`).

- **Build on GitHub (no Android SDK needed locally):** every push to `main` runs `.github/workflows/android-apk.yml`, which runs the unit tests and content checks, builds the web app, and builds a debug APK. Download it from the workflow run's **Artifacts** (`cloud-nine-ielts-apk`) and install it on the phone (allow "install unknown apps" for the browser or file manager).
- **Build locally (needs Android Studio or the Android SDK):** `npm run android:sync`, then `cd android && ./gradlew assembleDebug`.
- **Speech inside the app:** Android's WebView has no Web Speech API, so `src/lib/speech/native-tts.ts` speaks through the phone's own text-to-speech engine. Listening uses the voices installed on the phone (Settings > System > Languages > Text-to-speech); English (UK, US, Australia, India) voices can be downloaded there for free.
- The debug APK is signed with a debug key. A Play Store release needs a release signing key, which stays outside the repo.

## Checks

```bash
npm test                    # unit tests (vitest)
npm run typecheck
npm run content:validate    # schema and cross-field checks for every content file
npm run e2e -- --all-modes  # smoke test of every route on desktop and phone, light and dark
```

## Docs

- `docs/ARCHITECTURE.md`: stores, engines, routes and design system
- `docs/CONTENT_GUIDE.md`: how to write and validate content
- `docs/RESEARCH.md`: research summary behind the facts and advice
- `docs/handoff/*.md`: one note per module with its API and known gaps
