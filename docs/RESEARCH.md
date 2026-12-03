# IELTS Prep: master research summary

Last verified: 2026-11-27. Canonical machine-readable facts: [research/facts.json](research/facts.json), copied to `src/data/facts.json`, which the app imports.

This page condenses nine research briefs; numbers the app uses are in `facts.json` with a confidence level. A brief's closing verification section overrides its earlier text; between briefs, the more official source wins (section 9).

## 0. The briefs and how far to trust them

| Brief | Scope | Verification |
|---|---|---|
| [research/format.md](research/format.md) | Sections, delivery modes, end of paper, Writing on Paper, One Skill Retake (OSR), IELTS Online, UKVI, Life Skills, results, test day | Three passes; about 230 official pages fetched. Strongest for logistics. |
| [research/scoring.md](research/scoring.md) | Bands, raw-to-band, rounding, criteria, CEFR, CLB | Three passes; ielts.org, IDP and canada.ca read directly. Strongest for scoring and Canada. |
| [research/listening-reading.md](research/listening-reading.md) | Question types, marking rules, distractors, strategy | One pass against ielts.org, IDP, Cambridge. |
| [research/writing.md](research/writing.md) | Tasks, penalties, structures, topics, myths | One pass against the May 2023 descriptors and format pages. |
| [research/speaking.md](research/speaking.md) | Format, criteria, topics, strategy, fluency metrics | **Weakest:** its fact-check reached no live source. Where it disagrees with format.md or scoring.md, those win. |
| [research/vocab-grammar-learning.md](research/vocab-grammar-learning.md) | Word lists, grammar, spaced repetition, learning science | IELTS descriptors and FSRS/Anki read at source; word-list and psychology figures still recalled. |
| [research/competitors-ux.md](research/competitors-ux.md) | Competitors, engagement evidence, accessibility, mobile UX | **No verification log.** Eight searches, extracts only. Product decisions only; never print competitor names or numbers in the app. |
| [research/tech.md](research/tech.md) | Stack, browser support, embedding, speech, storage, PWA | **No verification log**, but measured (npm, MDN compat data, Chrome 158). Safari, Firefox and mobile are prior knowledge. |
| [research/study-plans-requirements.md](research/study-plans-requirements.md) | Requirements, improvement time, plans, test day, FAQ, myths | Two passes; Australia and UK read at source; universities recalled; canada.ca unreachable (scoring.md covered it). |

No brief is missing. No British Council page was readable in any pass.

## 1. What IELTS is in late 2026

IELTS has two test types. **Academic** is for university entry and professional registration; **General Training (GT)** is for migration, work and study below degree level. Listening and Speaking are shared; Reading and Writing differ. Each section and the overall result use a 0-9 scale in half bands. There is no pass or fail. IELTS recommends treating results as valid for two years, but each organisation sets its own window. Human examiners mark Writing and Speaking in every mode.

**The test content has not changed.** No official change was made in 2024-2026 to parts, timings, question types, word counts or criteria; the Writing descriptors are still the May 2023 version. **Delivery changed:**

- **Paper is gone.** On 5 March 2026 the partners announced the end of paper from mid-2026, by market. Official dates run from Mauritius (after 15 January 2025) through Canada (7 May 2026) to Australia, New Zealand and Singapore (computer-only from 28 June 2026) and Indonesia (July 2026). India and mainland China dates are blog-only. IELTS USA keeps paper for some access-arrangement candidates, and Life Skills stays face to face.
- **On computer**, Listening has no 10-minute transfer, just 2 minutes to review at the end. Writing has a word counter and no spell-check or autocorrect. Results arrive in 1-5 days, about 80% within 2.
- **Writing on Paper** (selected countries; IDP says from 1 July 2026) keeps Listening and Reading on screen and has Writing handwritten in pen. It is confirmed in Canada, Australia, Thailand and some US centres, and is not offered for UKVI.
- **IELTS Online** (at home, Academic only, 18+) has results in 6-8 days. It is not accepted for visas or registration and is not eligible for OSR.
- **One Skill Retake**: one section, once per test, **booked and sat within 60 days** of an original computer test. Australia (eligible visas), New Zealand and UKVI (selected locations) accept it. **Canada's Express Entry does not.**
- **IELTS for UKVI** is computer only and in person; UKVI extended IELTS as an approved SELT on 26 March 2026. **Life Skills** (A1/A2/B1, pass or fail, speaking and listening) serves UK family and settlement routes.

Other dated changes:

- **8 January 2026:** UK work routes need **B2 (5.5 in each skill)** for new applicants.
- **24 August 2023 to 4 September 2025:** a results error changed under 1% of results; IELTS published a statement on 11 June 2026 after Ofqual action.
- **15 July 2026:** Test Report Forms carry the Ofqual logo.
- **7 August 2025:** Australia revised its test instruments without changing IELTS thresholds.
- **From 26 March 2027:** UK Skilled Worker and 10-year-route family settlement need **B2 in speaking and listening**. No Life Skills test exists at B2.

## 2. Format at a glance

| Section | Time | Items | Structure | Key rules |
|---|---|---|---|---|
| Listening | ~30 min (30-34 on computer) | 40 | P1 everyday dialogue; P2 everyday monologue; P3 education conversation (two main speakers); P4 lecture | Heard once; UK, AU, NZ, North American accents; questions in recording order |
| Reading | 60 min | 40 | Academic: 3 long passages, 2,150-2,750 words. GT: everyday texts, workplace texts, one long text, 2,150-2,375 words | No transfer time; GT needs more correct answers per band |
| Writing | 60 min | 2 tasks | Task 1: 150+ words, ~20 min, visual or letter. Task 2: 250+ words, ~40 min, essay | Task 2 counts double; prose only; no maximum |
| Speaking | 11-14 min | 3 parts | P1 interview 4-5 min; P2 long turn 3-4 min (60 s prep, talk up to 2 min); P3 discussion 4-5 min | One human examiner, recorded; same day or up to a week either side |

Listening, Reading and Writing run in one sitting with no break: 2 h 40 min per ielts.org, about 2 h 32 min on computer. The whole test is 2 h 45 min.

## 3. Scoring essentials

**Listening and Reading.** One mark per answer, no negative marking. ielts.org publishes only averages:

- Listening: 16/23/30/35 correct for bands 5/6/7/8.
- Academic Reading: 15/23/30/35 for bands 5/6/7/8.
- GT Reading: 15/23/30/**35** for bands 4/5/6/7.

The app uses IDP's full tables (`rawToBand`; IDP co-owns IELTS). Two corrections are now in the data:

- **Listening band 4 starts at 11.** So 10 correct is band 3.5. Rows below band 4 are secondary.
- **GT band 7 is 34-35.** The ielts.org anchor is 35, but some IDP pages print 34.

Label every conversion approximate. Error budgets:

| Wrong answers allowed | Band 6 | Band 7 | Band 8 |
|---|---|---|---|
| Listening, Academic Reading | about 17 | about 10 | about 5 |
| GT Reading | about 10 | 5-6 | about 2 |

**Overall band.** Average the four sections, then round to the nearest half band. A mean ending in .25 rounds up to the half (6.25 → 6.5); one ending in .75 rounds up to the next whole band. Official examples: 6.25 → 6.5, 3.875 → 4.0, 6.125 → 6.0. An overall of X needs a section sum of at least 4X - 1.

**Writing.** Each task is scored on four equal criteria: Task Achievement or Task Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy. **Task 2 counts twice Task 1.** The rounding of the combined figure or of criterion means is **not published**; coaching says it rounds down. Show Writing and Speaking estimates as ranges. Hard rules from the descriptors:

- 20 words or fewer = band 1.
- A wholly memorised answer can be band 0; copied prompt words are discounted.
- Notes and bullets are penalised.
- No fixed under-length deduction exists, despite coaching claims.
- No Task 1 overview means band 5 wording.
- A missing GT bullet point is band 4.

**Speaking.** Four equal criteria: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. The rating covers the whole test, not part by part. Accent is never assessed; intelligibility is.

**CEFR** (overall band only, approximate): B1 4.0-5.0, B2 5.5-6.5, C1 7.0-8.0, C2 8.5-9.0. Bands 5, 6.5 and 8 are borderline. UK visas use per-skill cut-offs instead: 4.0 for B1, 5.5 for B2, 7.0 for C1.

**Canada CLB** (GT; confirmed cell by cell on canada.ca):

- CLB 7 = 6.0 in every skill.
- CLB 9 = Listening 8.0, other skills 7.0.
- CLB 10 = Listening 8.5, Reading 8.0, Writing and Speaking 7.5.
- CLB 4 Reading is **3.5**, not the 3.0 printed on ielts.org's comparison page.

**Noise.** The standard error is 0.36-0.47 of a band for Listening and Reading, so a half-band swing between sittings can be chance. The overall band is steadier (about 0.17-0.19).

## 4. What moves a learner's band

**Listening.**
- 5→6: secure Parts 1-2 (spelling, dictation of names, numbers and dates; word limits; no blanks).
- 6→7: paraphrase and distractors (self-corrections, rejected options, Part 3 opinion shifts, choose-two items).
- 7→8: near-zero careless errors and Part 4 stamina.
- Top mark losses: misspelling, breaking the word limit, plural mismatches, taking the first thing heard, losing your place.

**Reading.**
- 5→6: scanning and a fast passage 1.
- 6→7: TRUE/FALSE/NOT GIVEN logic, matching headings, paraphrase recognition, about 20 minutes per passage.
- 7→8: inference and stance.
- The classic trap: FALSE needs contradicting evidence; "the text does not say" means NOT GIVEN.
- GT's stricter table makes careless errors in Sections 1-2 costly.

**Writing.** Essays stall at 6-6.5 when they:
- answer the topic, not the exact question
- have an unclear or shifting position
- under-answer one part
- list ideas without developing them
- miss the Task 1 overview
- open every sentence with a connector
- use imprecise "big" words
- attempt error-prone complex sentences
- contain comma splices
- overspend time on Task 1

The levers to band 7: a clear, developed position; a clear overview; precise collocations; **frequent error-free sentences**; accurate complex structures.

**Speaking.**
- 5→6: longer default answers and paraphrasing instead of stopping.
- 6→7: hesitation that no longer harms coherence, varied spoken discourse markers, natural collocations, many error-free sentences.
- 7→8: hesitation only for ideas, and sustained rhythm.
- Memorised answers backfire; faster is not more fluent.

**Time.** Intensive study averages about half a band in 10-12 weeks, and Writing moves slowest. Half a band in 4-8 weeks is plausible when format was the problem; a full band takes 3-6 months. Short plans remove avoidable losses only. With per-skill minimums, the weakest skill sets the timeline.

## 5. Content map

**Listening (6 types).** Multiple choice, matching, plan/map/diagram labelling, form/note/table/flow-chart/summary completion, sentence completion, short answer.
- Tag items by distractor: self-correction, partner correction, rejected option, paraphrase gap, -teen/-ty, number conventions, spelled names, dates, plurals, tense shift, qualifiers, opinion shift.
- Part 1 scripts include two corrections and a spelled name.
- Part 3 has two main speakers (an optional tutor, never more than four voices).

**Reading (11 types).** Multiple choice; TRUE/FALSE/NOT GIVEN; YES/NO/NOT GIVEN; matching information, headings, features and sentence endings; sentence completion; summary/note/table/flow-chart completion; diagram labels; short answer.
- Encode whether each type follows text order.
- Build GT tests mainly from the 8 types ielts.org lists for GT.
- Academic passages run 700-950 words, 13/13/14 questions, with one argumentative text per test.

**Writing.**
- Academic Task 1, 11 visual types: line, bar (time and category), pie, table, mixed, man-made process (passive), natural process (active), map over time, map proposal, object diagram.
- GT letters: 12 purposes × 3 registers, marked on consistency and fit to the recipient.
- Task 2, 9 types: opinion, discussion, advantages/disadvantages, advantages-outweigh, problem/solution, cause/effect, two-part, positive/negative development, hybrid.
- 28 topic areas in three tiers. Tier 1: education, technology, environment, health, work, family, society, government spending.
- No official frequency data exists, so tiers only order content.

**Speaking.**
- Part 1: 115 topic areas in 11 clusters, delivered as three frames (an opening work, study or home frame plus two topics).
- Part 2: 111 cue-card themes in 10 categories, each card with three "say" bullets and one "explain" bullet.
- Part 3: tag every question by function (opinion, compare, speculate, hypothesise, evaluate, cause/effect, solution, concede).
- Pronunciation paths by first language lead with endings, word stress and rhythm.
- Never market "real" or "predicted" questions; live questions are unpublished and rotate.

**Vocabulary.**
- Bundle NGSL, NAWL and CEFR-J; their licences allow commercial use with attribution, and the CC BY-SA terms need a legal read. Add AWL tags only with written permission.
- 16 topic packs, plus Listening transaction and campus words and GT workplace words.
- Collocation patterns, phrasal verb ↔ formal pairs, Task 1 trend, process and map language with prepositions, linkers by grammatical class.
- Word formation, common misspellings, confusables, British/American spelling.
- Writing descriptors credit idiomatic items at bands 7-8, so teach register-appropriate idiom; never say idioms are banned in Writing.

**Grammar.**
- Range structures: subordinate and relative clauses, conditionals, passives, hedging, clefts, inversion, participle clauses, comparatives.
- Tense by task, articles, prepositions, agreement.
- Punctuation, assessed at bands 3-9.
- First-language error patterns as an optional drill order, never inferred from nationality.

## 6. Learning-science decisions

**Spaced repetition.** The app ships the SM-2 family with Anki's parameters (`src/lib/srs.ts`):

| Setting | Value |
|---|---|
| Starting ease (floor) | 2.5 (1.3) |
| Again | ease -0.20 |
| Hard | ease -0.15, interval ×1.2 |
| Easy | ease +0.15, interval ×1.3 |
| Learning steps | 1 min, then 10 min |
| Mature | 21 days |
| Leech | 8 lapses |
| Due-date fuzz | 5% from 3 days |

Rules:
- **Cap intervals when an exam date is set** (about a quarter of the days left, 2-60 days) and add a final-week sweep. Otherwise intervals pass 46 days after three good reviews and cards vanish until after the test.
- New cards: 10 a day by default (5/10/15/20). Expect about 10 reviews per new card, and pause new cards when the backlog exceeds a day.
- Target 80-90% session accuracy. Default to two buttons, because misusing Hard is the commonest error.
- Upgrade path: FSRS-6 at 0.90 retention (range 0.80-0.95). Weights and test vectors are in `facts.json`. Pin the version, because `ts-fsrs` v6 defaults to FSRS-7.
- Error log: review on days 1, 3, 7, 14 and 30.

**Practice.**
- Retrieval beats re-reading, and typing beats recognition. Give feedback after every error, so every item ships with an explanation.
- Introduce a point in a short block (5-8 items), then interleave it with confusable items. Spacing matters more than the exact schedule.
- Only use pictures that carry meaning.

**Sessions.**
- Two modes: daily sets of 3-10 minutes (goals 5/10/15/20/30), and exam mode with full timed sections and a stamina ladder (passage, then paper, then mock). Nudge some mocks onto a laptop.
- Plans: 1, 2, 4, 8 or 12 weeks × 30/60/120 minutes a day.
  - Start with a diagnostic and shift 10-15% of time to the furthest-below skill.
  - Review for as long as you practise.
  - Taper: no full mock in the last 48 hours.

**Gamification: do.**
- A kind streak: any one activity counts, two automatic freezes, 48-hour repair, an equal weekly-goal option, and an off switch.
- Mastery and band-readiness progress.
- XP as an effort counter, tied to learning actions.
- Personal bests.
- Celebrations under 2 seconds, skippable, honouring reduced motion.
- An encouraging mascot.
- An if-then habit plan, and at most one routine-anchored reminder a day.

**Gamification: don't.**
- Hearts, lives or energy.
- XP loss for mistakes.
- Fake leaderboards (impossible honestly without a server).
- Paid or random rewards.
- Guilt copy.
- Fake urgency.
- Animation inside a timed test.

## 7. Competitor gaps we exploit

- **Everything good is gated** behind a booking, subscription, trial, login or connection. A free, offline, no-login, fully unlocked app has no close equivalent.
- **Content or motivation, never both.** Official products have tests but little daily motivation; gamified apps have motivation but no IELTS content.
- **AI feedback is the paid upsell, and it is distrusted** (swinging, inflated bands). We answer with transparent self-assessment, annotated models at several levels, and deterministic diagnostics: length, paragraphing, sentence variety, repeated openers, linker density, clichés, contractions. Never show a single precise Writing or Speaking band.
- **Complaints we design out:** ads, paywalls, login failures, unexplained or wrong keys, recycled past papers, boredom, cramped mobile reading, lost progress.
- **Distinctive ideas:**
  - Band Slider: one answer at four levels.
  - Mistake Museum and Trap Radar.
  - Paraphrase Gym.
  - Speaking Time Capsule: re-record the same prompt weeks later.
  - Test-Day Rehearsal with a typing-speed check.
  - Chart Lab for Task 1.
  - A planner that "graduates" the learner after the test.
  - Study Passport: file or QR transfer.
- **Launch volume targets:** 6 mocks, 800 practice questions, 2,000 vocabulary items, 300 Speaking prompts, 120 Writing prompts with 60 models, 60 grammar lessons, 80 guide pages. Show live counts from the content index.

## 8. Technical decisions and gotchas

**Stack.**
- Vite 8.4 (Rolldown/Oxc, `base: './'`) and React 19.3.
- react-router 8: import from `"react-router"`; `react-router-dom` does not exist in v8.
- TypeScript 7: `baseUrl` removed, `types` defaults to `[]`.
- Tailwind 4.3 (CSS-first), motion 14 (`motion/react`), zustand 5.1, zod 4.6 (`zod/mini` at runtime).
- Vitest 5 + jsdom 31, vite-plugin-pwa 2, Node 22.22.2 or later.

**Gotchas.**

1. **Routing.** Use `HashRouter`, falling back to `MemoryRouter` in `about:srcdoc`, where `pushState` throws. Multi-file builds fail from `file://` and sandboxed iframes, so also ship a single-file build.
2. **Storage.**
   - `localStorage` throws in opaque-origin frames.
   - zustand `persist` does not catch quota errors on `setItem`; use a never-throwing adapter and show a memory-mode banner.
   - Use `version` + `migrate` from day one.
   - Safari may wipe storage after 7 idle days unless installed, so nudge backups and installation.
3. **PWA.** Use `registerType: 'prompt'`; `autoUpdate` reloads tabs mid-mock. Guard registration, because the service-worker getter throws when sandboxed. Workbox's 2 MiB file limit fails the build; raise it and precache Latin fonts only.
4. **Text-to-speech.**
   - Absent in Android WebView, and zero voices is a normal state.
   - Chunk text to about 180 characters to avoid Chrome's ~15 s cut-off; `pause()` cancels on Android.
   - en-NZ and en-CA voices are rare: fall back NZ → AU → GB and CA → US, and show the accent playing.
   - Pre-recorded audio is the dependable path.
5. **Speech recognition** is mostly cloud-based; `continuous` is ignored on Android. Transcripts are a convenience, never evidence for a band.
6. **Recording.**
   - Probe MIME types before recording.
   - WebM duration reads `Infinity`, so store your own `durationMs`.
   - Stop tracks afterwards.
   - `MediaRecorder` plus a Web Audio level meter works offline.
7. **Exam fidelity.**
   - Writing textarea: `spellcheck="false"`, `autocorrect="off"`, `autocapitalize="off"`, live word count, copy and paste allowed.
   - Mock Listening: no pause, seek or replay.
   - Timer derived from timestamps, flashing at 10 and 5 minutes, with +25/50/100% options.
   - Wake lock re-acquired on `visibilitychange`.
8. **Misc.**
   - Tailwind 4 `hover:` never fires on touch screens; pair it with `active:`.
   - Importing a JSON file both statically and dynamically defeats code-splitting.
   - jsdom lacks `matchMedia`, IndexedDB, audio and speech, so wrap and mock them.
   - Share backups as `.txt`, with a copy fallback.
9. **WCAG 2.2 AA.**
   - 24 px minimum targets (design to 44-48).
   - A tap alternative to every drag.
   - Focus never hidden by sticky bars.
   - Never signal right or wrong by colour alone.
   - Reflow at 320 px.
   - A comfortable-reading toggle rather than a special font.
   - Reduced motion honoured in Tailwind, motion, confetti and view transitions.

## 9. Conflicts resolved

| Topic | Conflict | Resolution |
|---|---|---|
| Listening band 4 | 10-12 vs 11-12 | **11-12**: every IDP full table (scoring.md pass 3) |
| GT Reading band 7 | 34 vs 35 | ielts.org anchor **35**; IDP range 34-35 kept |
| CLB 4 Reading | 3.0 (ielts.org compare page, one IDP chart) vs 3.5 | **3.5**: canada.ca, read directly in scoring.md |
| CEFR ranges | "Unverified" (study-plans-requirements.md) | **Confirmed** on ielts.org's CEFR page (scoring.md) |
| OSR and Express Entry | IDP statement only (format.md) | **Not accepted**, confirmed on canada.ca; only the Economic Mobility Pathways Pilot accepts OSR |
| OSR window | "Booked within 60 days" (speaking.md) | **Booked and sat** within 60 days (ielts.org) |
| OSR in Australia | "All subclasses" vs "eligible visas" | **Eligible visas** (Home Affairs page updated 21 September 2026) |
| Video-call Speaking at centres | Official (format.md) vs unverified (study-plans-requirements.md) | **At some centres**: format.md read the IDP Australia page stating it |
| Timer flash, no spell-check, copy-paste | Unverified (study-plans-requirements.md) | **Confirmed** on IDP interface articles (format.md V32, V43, V54) |
| All-capital answers | Unverified (scoring.md) | **Accepted in Listening and Reading** (IDP test-day FAQ) |
| UK/US spelling | Unconfirmed (listening-reading.md) | **Both accepted**; be consistent (IDP) |
| Listening Part 3 speakers | "Two main" vs "up to four" | **Both official**; write for two plus an occasional tutor |
| Speaking scheduling | Same day vs ±7 days | **Both official**; tell learners to check their confirmation |
| GT question types | 8 (ielts.org) vs 11 (IDP) | Support 11; build GT mainly from **8** |
| Computer section order | L-R-W vs one IDP Canada page | **L-R-W** (ielts.org, IDP 2026); full-mock order configurable |
| Writing on Paper results | 13 days (British Council, unread) vs 5 | **Within 5 days** (ielts.org and 2026 guide) |
| Life Skills A2 | 16-18 vs 20 min | **20 min max** (official sample test) |
| GDC | 7.0/6.5 (recalled) vs 7.5/7.0 (ielts.org listing) | ielts.org listing, **low confidence** |
| SRS | FSRS-6 recommended vs SM-2 shipped | **SM-2/Anki ships** (card contract); FSRS-6 is the upgrade |

## 10. Prioritised feature list

**P0: launch**

1. Zero friction: no login, ads, purchases or locks; installable and fully precached; independent-and-unaffiliated notice.
2. Safe local data: a never-throwing storage adapter, migrations, backup export and import, a memory-mode banner.
3. Onboarding in under 60 seconds: test type, target, test date, daily minutes, optional diagnostic.
4. A "Today" plan, skill paths, and an always-open library with "recommended next" markers, never locks.
5. A question engine for all 6 Listening and 11 Reading types.
   - Every item has an explanation, evidence location and distractor tags.
   - The checker enforces word limits, accepts number and spelling variants, and does no fuzzy spelling match.
6. A computer-faithful exam mode: navigator, flag, highlight, notes, split Reading view, flashing timer, single-play Listening with a 2-minute check, extra-time options, results as approximate bands.
7. A Writing studio.
   - Prompts for every Task 1 visual, letter and Task 2 type.
   - A no-spell-check editor with a word count; scaffolds; criterion checklists.
   - Annotated models at two or more levels, deterministic diagnostics, and an estimate shown as a range.
8. A Speaking studio.
   - Real timings, on-device recording, a self-check and two-level models.
   - TTS prompts with fallbacks.
   - An optional fluency dashboard labelled "practice indicator".
9. SRS vocabulary and grammar trainers with exam-date caps.
10. Calculators.
    - Bands: raw-to-band (GT band 7 shown as 34-35), overall band, Writing estimate.
    - Conversions: CEFR, and CLB using the weakest-skill rule.
    - Dates: OSR (+60 days, sat), re-mark (+6 weeks), expiry (+2 years from the original test).
11. Progress: each skill against its own target, accuracy by question type, a heat map, a mistake log.
12. The kind motivation layer from section 6.
13. A guide: format, "what changed in 2026", criteria in our own words, one-idea strategy pages, test-day checklist, FAQ, myth cards. Each page shows a "last reviewed" date.
14. WCAG 2.2 AA, light and dark themes, text size, comfortable reading, reduced motion.

**P1: soon after**

15. Mistake Museum with spaced resurfacing and a Trap Radar.
16. Plan generator: automatic mocks and a taper, blame-free re-planning, `.ics` reminders.
17. A "Which IELTS do I need?" wizard and a goal picker from `requirements`, each with confidence, source link and a staleness warning.
18. Listening extras: dictation drills, accent variety, slow practice playback, synced transcript.
19. Chart Lab, a letter-tone switcher, Paraphrase Gym, Band Slider.
20. Writing on Paper practice: a printable sheet and a words-per-line estimator, labelled "selected centres; not for UKVI".
21. OSR advisor, badges, offline search.

**P2: later**

22. FSRS-6 once review logs exist.
23. On-device speech recognition.
24. Speaking Time Capsule, Study Passport and teacher export.
25. Interface hints in learners' first languages.

## 11. Before release

1. Re-check every `confidence: "low"` field at its source: universities, GDC, Ahpra Writing 6.5, AITSL, CGFNS, NZ partner 5.0, the Life Skills resit rule, India and China paper dates, OSR in the US, and Anki's ease steps.
2. Re-check volatile items (fees, OSR and Writing on Paper availability, acceptance) just before shipping.
3. Open the British Council pages by hand.
4. Ship `facts.json` in the bundle and fetch a versioned copy online, so corrections need no release.
