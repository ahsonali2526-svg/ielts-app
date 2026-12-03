# Competitor apps, UX and engagement design: research brief for the IELTS Prep web app

Last researched: 2026-11-27

> **Read this first: research limitations.** The shared web-search budget for this workflow ran out after eight successful searches, and direct page fetches were blocked by the session's network allow-list (takeielts.britishcouncil.org, ielts.magoosh.com, blog.duolingo.com and apps.apple.com did not resolve). So only part of this brief was re-verified today, and even the verified items were read through search extracts rather than the full pages. Every fact carries one of these tags:
>
> | Tag | Meaning |
> |---|---|
> | **[official]** | Seen today in a search extract of a first-party page: an IELTS partner, the vendor's own site or store listing, or Duolingo's own blog reporting its own experiments. Vendor figures are still marketing claims. |
> | **[secondary]** | Seen today in a search extract of a third-party page. |
> | **[unverified†]** | Researcher's prior knowledge (to mid-2026) of a stable standard, platform documentation or peer-reviewed paper (for example W3C WCAG text). High confidence, but **not re-checked today**. |
> | **[unverified]** | Researcher's prior knowledge, not re-checked today, and the kind of fact that changes (prices, counts, review themes, feature availability). Treat as a lead, not a fact. |
>
> **Rule for content writers:** do not print any competitor name, number or price inside the app. Use this brief for product decisions only. The only competitor-related content that belongs in the app is a short "free official resources" link list, and each link must be re-checked by a human first.

---

## 1. Key facts

### 1.1 Competitor snapshot

| Product | Owner and type | Price model | Content-volume claims | Idea worth learning from | Complaints / weaknesses |
|---|---|---|---|---|---|
| **IELTS Ready (Member, Premium)** | British Council, official partner, web | Member tier free without booking. Premium free once you book a test with the British Council, and lasts until 7 days after the written test date. AI feedback is a paid add-on on several regional pages (from US$3.99, US$4.99 or US$9.99 depending on page) [official] | Member: pages disagree. One lists a 50-minute mini mock with AI feedback and an estimated band plus 2 full mocks; another lists 6 practice tests plus a familiarisation test. Premium: 40 full scored practice tests with model answers, a 25-minute Express Mock, live and on-demand classes [official] | A short mini mock used as a placement test that returns an estimated band. Access tied to the test date. | Best content sits behind a test booking; regional pages contradict each other; AI feedback costs extra [official]. Store-review themes not sampled. |
| **Road to IELTS** | British Council with Clarity, web | Test Drive free (10 hours). Last Minute version (30 hours in total) for British Council registrants. Full version (120 hours, as 12 blocks of 10 hours) paid or via libraries [official] | Last Minute: 6 practice tests, 2 Speaking Part 2 tests, 75 interactive activities, 9 videos [secondary: ielts.ca]. About a quarter of the full version [official] | Framing content as "hours of study" in 10-hour blocks. | Dated interface [unverified]. Counts differ between sources [secondary]. |
| **IELTS by IDP** | IDP, official partner, native app | Free [official] | Sample Listening and Reading tests with raw scores, a free 7-day preparation challenge, 400+ videos, a free Macquarie University course. AI instant feedback is India-only [official] | The 7-day challenge. Booking, preparation and results in one place. | Booking not appearing, result not shown, session restarting after inactivity. Canadian App Store rating 3.3 of 5 from only 43 ratings [official: store listing] |
| **E2 Test Prep** | Third party; free 14-day trial offered through IDP [official] | Paid packages (Express, Bronze, Silver, Gold); Express about US$59 to US$75.90 depending on page; access 90 to 365 days; money-back guarantee [official] | "Hundreds" of practice questions across "22" topics and question types. A Bronze listing shows 1 mock test, 6 Writing Task 1 and 6 Writing Task 2 items and 3 "Part 2" feedbacks [official; exact meaning of the item counts not confirmed] | A named step-by-step method per question type, then practice, then human feedback. | Not sampled. Human feedback is rationed by price tier [official]. |
| **Magoosh IELTS** | Third party, web and apps | Paid subscription with 7-day money-back and a score guarantee [official]. Prices of US$79 to US$129 for six months appear only on a third-party blog [secondary, unconfirmed] | 850+ questions and up to 10 full-length mock tests (plans page); 1,000 questions and 120+ video lessons (schools page) [official; the two pages disagree] | An explanation attached to every question; study schedules. | Mobile app thinner than web; little human feedback; needs a connection [unverified] |
| **IELTS Liz** | Individual former examiner, website, no app | Free articles and videos; paid advanced writing lessons and e-books [unverified] | Hundreds of free pages [unverified] | Plain-English explanations and examiner credibility. | Blog-style navigation, ads, no interactive practice [unverified] |
| **IELTS Advantage** | Coaching brand | Free blog, podcast and video; premium course with human essay correction, price not consistently published [unverified] | Not stated | Human correction as the premium product. | Expensive; waiting list [unverified] |
| **Duolingo** | General English, not IELTS | Freemium: ads and an energy (formerly hearts) limit, plus paid tiers [unverified] | Not IELTS content | Path, streak, leagues, bite-size lessons, mascot, celebration. | Energy or heart limits, ads, repetition, guilt-style notifications, loss of choice after the 2022 path redesign [unverified] |
| **ELSA Speak** | Pronunciation coach | Freemium with subscription and lifetime options [unverified] | Thousands of lessons claimed; exact figure varies by listing [unverified] | Phoneme-level feedback on your own recording. | Hard paywall, billing complaints, accent bias, repetition [unverified] |
| **AI writing and speaking graders** (many sites) | Third party; Cambridge also runs free CEFR-level tools [unverified] | Freemium with daily caps or credits [unverified] | Varies | Instant feedback loop on productive skills. | Inconsistent or inflated band estimates, generic comments, login and connection required [unverified] |
| **Generic store "IELTS practice" apps** | Many small publishers | Ads plus in-app purchase [unverified] | Often large but unverifiable counts | Volume. | Interstitial ads mid-test, wrong answer keys, recycled past-paper material, no explanations, lost progress [unverified] |

### 1.2 Engagement numbers worth designing around

| Finding | Number | Tag |
|---|---|---|
| Learners who reach a 7-day streak versus no streak: likelihood of returning the next day | 2.4 times (a correlation, not a causal effect) | [official] Duolingo blog |
| Learners who reach a 7-day streak: likelihood of completing their course | 3.6 times | [official] Duolingo blog |
| Streak separated from the daily XP goal, so one lesson keeps it alive | +3.3% day-14 retention, +1% daily active learners | [official] |
| Allowing two streak freezes instead of one | +0.38% daily active learners | [official] |
| Seven-day commitment reward ("Streak Wager") | day-7 retention +14%, with day-1 and day-14 also up | [official]; one search extract attributed this to a different streak feature, see section 9 |
| Habit-framed wording on the streak-goal screen | 5% more learners opted in | [official] |
| Streak-milestone animation | about +1.7% day-7 retention for new learners | [official], Japanese-language post, figure machine-translated |
| Experiments run on the streak alone | 600+ | [secondary] |
| Leagues (weekly leaderboards) | +17% learning time; three times as many highly engaged learners | [unverified], Mazal in Lenny's Newsletter 2023 |
| Notification-selection algorithm | about +0.5% daily active users, about +2% new-user retention | [unverified], Yancey and Settles, KDD 2020 |
| Meta-analysis of gamification in learning | small to medium positive effects (g about 0.49 cognitive, 0.36 motivational, 0.25 behavioural) | [unverified], Sailer and Homner 2020 |
| "Slack" in goals (emergency reserves) increases persistence | qualitative finding | [official] Duolingo cites the Penn and UCLA study; paper is Sharif and Shu 2017 [unverified†] |

### 1.3 Design constants for engineers

| Constant | Value | Source |
|---|---|---|
| Touch target | 24 by 24 CSS px is the WCAG 2.2 AA floor (SC 2.5.8). Design to 48 by 48 (Material) or 44 by 44 (Apple; WCAG 2.5.5 AAA). | [unverified†] |
| Text contrast | At least 4.5:1; large text (24px and up, or 18.66px bold and up) at least 3:1 (SC 1.4.3) | [unverified†] |
| Non-text contrast | At least 3:1 for control borders, focus rings, icons and chart marks (SC 1.4.11) | [unverified†] |
| Reflow | Usable at 320 CSS px width with no horizontal page scroll (SC 1.4.10) | [unverified†] |
| Text resize and spacing | Usable at 200% zoom (SC 1.4.4). Must not break when users force line height 1.5, paragraph spacing 2 times font size, letter spacing 0.12em, word spacing 0.16em (SC 1.4.12) | [unverified†] |
| Body type | 16px minimum (also stops iOS zooming on input focus); reading passages default 18px with size controls; line height 1.5; 60 to 70 characters per line; left-aligned, never justified | [unverified†] British Dyslexia Association style guide |
| Drag and drop | Every drag interaction needs a tap-only alternative (SC 2.5.7) | [unverified†] |
| Sticky bars | A focused control must not be fully hidden by the sticky timer or bottom nav (SC 2.4.11) | [unverified†] |
| Timers | Offer untimed, extended and strict modes (SC 2.2.1). Announce time politely to screen readers (SC 4.1.3). | [unverified†] |
| Audio | Nothing auto-plays for more than 3 seconds without a control (SC 1.4.2). Show the transcript after the attempt (SC 1.2.1; the SC 1.1.1 test exception allows withholding it during the attempt). | [unverified†] |
| Motion | Honour `prefers-reduced-motion`; no more than three flashes per second (SC 2.3.1); anything that moves for more than 5 seconds needs a pause (SC 2.2.2) | [unverified†] |
| Colour | Never signal right or wrong by colour alone; add an icon and a word (SC 1.4.1) | [unverified†] |
| Bottom navigation | 3 to 5 destinations, each with icon and text label | [unverified†] Material 3 and Apple guidance |
| Dark theme | Dark grey base (about #121212), lighter surfaces for elevation, off-white text (about 87% opacity), desaturated accents | [unverified†] Material dark-theme guidance |
| Session length | Default session 5 to 10 minutes; daily-goal choices 5, 10, 15, 20 minutes | Recommendation; the Duolingo goal ladder is [unverified] |
| Streak rule | Any one completed activity keeps the streak; up to 2 freezes; weekly-goal alternative | Recommendation built on [official] Duolingo results |

### 1.4 The gap this app can fill

- Every strong product found today is either gated (booking, subscription, trial clock) or needs a login and a connection. A **free, offline, no-login app with everything unlocked** has no close equivalent among them [official for the gating; the "no equivalent" judgement is the researcher's].
- Official products are strong on authentic tests but thin on daily motivation. Gamified apps are strong on motivation but carry no IELTS content.
- AI feedback on Writing and Speaking is where vendors charge. An offline app cannot grade with AI, so it must win with **transparent self-assessment, annotated model answers and deterministic text diagnostics**.

---

## 2. Official products in detail

### 2.1 British Council: IELTS Ready, Road to IELTS, older native apps

The numbers are in table 1.1. Points not covered there:

- IELTS Ready is the British Council's current platform, and Road to IELTS still has live British Council pages alongside it [official].
- The stated value of Premium varies by page (US$60 a month on one, US$170 on another), and AI-feedback prices are sometimes described as limited-time offers [official].
- The British Council's LearnEnglish site also sells IELTS preparation courses and an "IELTS Coach" programme [official that the pages exist; contents not read].
- The older native "IELTS Prep App" and "IELTS Word Power" offered vocabulary and grammar quizzes plus Listening and Reading practice [unverified]. Whether they are still maintained in 2026 could not be checked.

**Lessons.** A short placement mock that gives an estimated band is a strong hook. Tying access to the test date creates urgency, but it also means learners lose their material a week after the test, which is painful for anyone who needs a retake. Regional inconsistency damages trust: our app must show the same counts everywhere, computed from the content files.

### 2.2 IDP: IELTS by IDP app

- The app combines preparation (sample tests, a 7-day challenge, videos, a university course) with booking and results [official].
- Visible review complaints concern account and booking sync, missing results and the session restarting [official: store listing]. The sample is tiny, so treat it as indicative only.

**Lessons.** A named, time-boxed challenge ("7 days") is easier to start than an open-ended course. Most complaints are about login, sync and server state, none of which exist in a no-login offline app. The equivalent risk for us is **lost local data**, covered in sections 11.1 and 11.3.

### 2.3 IELTS.org and Cambridge: sample questions and computer-test familiarisation

- The official IELTS site and the partners publish free sample questions and a free practice version of the computer-delivered test, so candidates can try the real interface [unverified].
- The real computer interface includes a countdown timer, a question navigator along the bottom, a flag-for-review control, text highlighting and notes, text-size and colour options, a split view for Reading, drag-and-drop for matching tasks and a live word count in Writing [unverified; cross-check with the test-format brief].
- The sibling brief `listening-reading.md` reports, as [official] there, that paper-based IELTS is being withdrawn from mid-2026 with a "Writing on Paper" option in selected markets. This researcher did not verify it, but if correct it makes computer-interface fluency and typing more important than before.
- Cambridge runs free writing and speaking practice tools that return CEFR-level feedback rather than IELTS bands [unverified; confirm they are still live].

**Lessons.** Mock mode should copy the interaction model of the real test (navigator, flag, highlight, notes, word count) without copying its visual design or any official content. The real test is taken on a desktop screen with a physical keyboard, so the app should say plainly that phone practice is not test conditions and should nudge learners to do some full mocks on a laptop.

---

## 3. Third-party products in detail

### 3.1 Subscription courses (Magoosh, E2)

- Magoosh's score guarantee is advertised, but its terms were not found today [official].
- E2's tiers differ mainly in how much human feedback you get [official].
- Shared pattern: **method lesson, then drills, then mock, then human feedback**. Feedback is the scarce, monetised resource.

### 3.2 Teacher-led free sites (IELTS Liz, IELTS Advantage and similar)

- Large libraries of free articles and videos by former examiners, funded by ads, e-books or premium correction services [unverified].
- Strengths: trust, plain language, up-to-date topic lists. Weaknesses: blog navigation, no interactive practice, no progress tracking, no offline use [unverified].
- Lesson: learners value a named, credible voice and short "do this, avoid that" advice. Our guide should be written the same way, in short pages with one idea each.

### 3.3 General English and pronunciation apps (Duolingo, ELSA Speak)

- Duolingo is not an IELTS product, but learners know its patterns, so it sets expectations for what "easy and interesting" feels like. Its published experiment results are in section 5.
- Duolingo replaced hearts with an energy system during 2025, and users pushed back because practice volume itself became rationed [unverified]. An exam-prep app should never ration practice.
- ELSA's core idea is immediate, specific feedback on your own voice at the level of individual sounds [unverified]. Offline we cannot score pronunciation, but we can make recording and replaying effortless and give a structured self-check.

### 3.4 AI graders

- Many sites now return an estimated band for an essay or a recorded answer within seconds, usually with a daily cap or credit system [unverified].
- Official providers also monetise AI feedback (British Council add-on pricing; IDP's India-only feature) [official].
- Typical complaints: scores that swing between attempts, inflated bands, generic comments, and distrust because the real test is marked by human examiners [unverified].
- Lesson: an estimated band shown with false precision is a liability. If the app ever shows a band for productive skills it must be a self-assessed range, labelled as such.

---

## 4. Recurring complaint themes

Only the IDP items were seen today. The rest are a synthesis of the researcher's prior reading of store reviews [unverified] and should be re-sampled before anyone quotes them.

| Theme | What users say | Our answer |
|---|---|---|
| Ads | Interstitials in the middle of a timed section, especially during Listening audio | No ads, ever |
| Paywalls and trial clocks | A few free tests, then a subscription; auto-renew surprises | Everything unlocked; no purchase flow |
| Login and sync | Codes that never arrive, bookings or results not showing (IDP, [official]) | No account; local data with export and import |
| Wrong keys, no explanations | An answer marked wrong with no reason, or a key that is simply incorrect | Every item ships with an explanation and evidence location; content validation in CI; an in-app "report this question" that copies a reference code |
| Recycled or outdated content | Past-paper material copied from books; formats that no longer match the test | 100% original content; a single dated facts file drives all format statements |
| Untrustworthy band estimates | Inflated or erratic AI bands | Raw score to band conversions shown as ranges; productive skills self-assessed against plain-language criteria |
| Boring | Walls of text; nothing but test after test | Short sessions, varied activity types, visible progress, celebration |
| Poor mobile reading | Tiny passage text, sideways scrolling, losing your place | Passage and questions in a switchable or split view; text-size control; tap-to-highlight |
| Lost progress and crashes | Progress gone after an update or reinstall | Versioned local storage with migrations; persistent-storage request; backup file |
| Needs a connection | Audio fails to load | All assets precached; clear "available offline" indicator |
| Dated interface | Looks like a 2015 app | Modern design system with light and dark themes |

---

## 5. Evidence on engagement mechanics

### 5.1 Streaks

The figures are in table 1.2. What they mean:

- A streak predicts return, but the 2.4 and 3.6 multiples are correlations: committed learners both keep streaks and come back.
- The causal results all point the same way. Making the streak **easier to keep** (one lesson is enough, two freezes) and adding an early reward and a stated commitment each improved retention [official]. Duolingo links this to research showing that goals with some slack are pursued for longer [official].
- Duolingo's posts also observe that learners who binge are more likely to quit than those who pace themselves [official; which experiment this belongs to was unclear in today's extracts].
- A practitioner critique argues that streaks can turn into anxiety and proposes more flexible framings [secondary].

**For this app.** Keep a streak, but make it kind: one activity of any size counts, two freezes are granted automatically, and a missed day shows a neutral "welcome back" rather than a loss screen. Offer a weekly-goal view ("4 of 7 days") as an equal alternative, and let learners switch streaks off.

### 5.2 XP, daily goals, leagues

- Leagues raised learning time and the number of very heavy users at Duolingo [unverified]. A classroom study found badges and leaderboards lowered intrinsic motivation over a semester (Hanus and Fox 2015) [unverified†].
- An offline, no-login app cannot run honest leaderboards. Simulated rivals would be a dark pattern.

**For this app.** Use XP only as a simple effort counter that feeds the daily goal ring. Replace leagues with personal bests and "beat your earlier self" comparisons. Tie rewards to learning actions (reviewing mistakes, finishing an explanation), not to raw speed.

### 5.3 Notifications

- Duolingo treats the notification channel as fragile: too many messages cause permanent opt-outs. It times reminders to roughly the same hour the learner studied the day before, and stops sending after repeated silence [unverified].
- Technical constraint: a web app with no server cannot schedule reliable push reminders. Web push needs a push service; on iOS it also needs the app to be installed to the home screen; and the browser API for locally scheduled notifications never shipped [unverified†].

**For this app.** No push in version 1. Offer a downloadable calendar reminder (an `.ics` file with a recurring study slot) and an in-app "welcome back" card.

### 5.4 Onboarding: goal and placement

- Duolingo asks for a reason and a daily goal, offers a placement test, and lets people try a lesson before any account screen; moving sign-up later was one of its largest early wins [unverified].
- The British Council offers a 25 or 50-minute mini mock that returns an estimated band, which works as a placement step [official for the product; the "placement" reading is the researcher's].

**For this app.** Target under 60 seconds to the first question. Ask five things, all skippable and editable later: module (Academic or General Training), target band, test date or "not booked yet", daily minutes, and current level. Level comes from either a self-estimate or an optional 10 to 12-minute diagnostic that returns a band range for Listening and Reading only. End on a commitment screen with habit wording.

### 5.5 Session length

- Spaced, repeated retrieval beats massed study (Cepeda et al. 2006; Roediger and Karpicke 2006) [unverified†].
- The real test is long: Listening about 30 minutes, Reading 60, Writing 60, Speaking 11 to 14 [unverified†; see the test-format briefs]. So short sessions alone do not prepare anyone for test day.

**For this app.** Two clearly separate modes. Daily practice in 3, 5 or 10-minute sets (5 to 10 questions, or one cue card, or 10 vocabulary reviews). Exam mode with full-length timed sections and a "stamina ladder" that grows from one passage to a full Reading paper to a full mock.

### 5.6 Path versus free menu

- Duolingo replaced its skill tree with a single linear path in 2022 to remove the "what next?" decision and to build review into the sequence; power users objected to losing choice [unverified].
- Exam candidates differ from casual learners: they have a deadline, a known weak skill, and often only weeks.

**For this app.** A hybrid. The home screen shows a "Today" plan of about three cards chosen from the learner's goal, weak areas and due reviews. Each skill has a visible path of units for those who want guidance. The whole library stays open at all times: use a "recommended next" marker, never a lock.

### 5.7 Celebration, micro-animation and mascot

- A streak-milestone animation produced a measurable retention gain for new learners [official].
- Meta-analysis suggests on-screen learning characters give a small positive effect on learning (Schroeder, Adesope and Gilbert 2013) [unverified].
- Duolingo builds its character animation with an interactive vector animation tool rather than video [unverified].

**For this app.** Celebrate at the end of a set, at streak milestones (3, 7, 14, 30, 50, 100 days) and at band-estimate improvements. Keep each celebration under about two seconds, skippable, and replaced by a static badge when reduced motion is on. The repository already includes `motion` and `canvas-confetti`; use `MotionConfig reducedMotion="user"` and the confetti option `disableForReducedMotion`. A mascot should encourage, never guilt, and never block the screen. Avoid an owl (taken, and it carries negative meanings in some cultures); a culturally neutral object character such as a paper plane or compass fits the "journey to your band" theme. This naming advice is the researcher's opinion.

---

## 6. Accessibility essentials (WCAG 2.2 AA)

WCAG 2.2 became a W3C Recommendation in October 2023 and is the current reference [unverified†]. Three of its new AA criteria bear directly on a test-practice app: target size (2.5.8), a non-drag alternative for dragging (2.5.7) and focus not obscured by sticky bars (2.4.11). Table 1.3 holds those and the numeric thresholds. The remaining essentials:

| Area | What to do | Criterion |
|---|---|---|
| Keyboard | Every question type works with keyboard only; visible focus ring; no traps in modals | 2.1.1, 2.1.2, 2.4.7 |
| Timing | Untimed, +25%, +50%, +100% and strict modes; warn before time expires in practice mode | 2.2.1 |
| Status | Timer milestones, "saved", "correct" and score changes announced through live regions, politely and not every second | 4.1.3 |
| Wide content | Passages wrap; wide tables and charts scroll inside their own container, not the page | 1.4.10 |
| Language | `lang="en"` on the page; mark any non-English hint text | 3.1.1, 3.1.2 |
| Forms | Labels on every gap-fill input; errors described in text | 1.3.1, 3.3.1, 3.3.2 |
| Charts | Task 1 visuals need a text description or data table for screen-reader users | 1.1.1 |

**Dyslexia-friendly reading.** The British Dyslexia Association style guide recommends a plain sans-serif face, generous letter and word spacing, 1.5 line spacing, no italics or underlining for emphasis, no block capitals, left alignment, and a soft off-white background rather than pure white [unverified†]. Controlled studies have generally found no reliable benefit from special "dyslexia fonts" beyond the effect of wider spacing [unverified]. So ship a "comfortable reading" toggle (larger size, wider spacing, cream or dark-grey background, optional line focus) rather than relying on a special font. The fonts already in the repository (Inter, Plus Jakarta Sans, Source Serif 4, self-hosted) are suitable; keep them self-hosted so they work offline.

**Plain language.** The users are English learners. Write interface text at roughly B1 level, keep sentences short and avoid idioms in instructions.

---

## 7. Mobile-first patterns

- Observation of real phone use found about half of people using one hand, and most touches made by the thumb (Hoober 2013) [unverified†]. Put primary actions (Check, Next, Play) in the lower third.
- Visible navigation is used far more than navigation hidden behind a menu icon (Nielsen Norman Group testing, 2016) [unverified]. Use a bottom bar with 4 or 5 labelled destinations, for example Home, Practice, Mock tests, Progress, Guide.
- Respect device safe areas (`env(safe-area-inset-bottom)`), and hide the bottom bar inside an active test so it cannot be tapped by accident.
- Reading on a phone: a split screen is too cramped. Use a passage view with a pull-up question sheet or a two-tab switch that keeps scroll position, and let a tap on a question jump to its paragraph only after the answer is checked.
- Inputs need 16px text to stop iOS zooming on focus [unverified†].
- On tablet and desktop, switch to the real-test layout: passage left, questions right, navigator along the bottom.

---

## 8. Dark mode and visual quality

- Follow the system setting by default (`prefers-color-scheme`) and offer System, Light and Dark choices.
- Dark text on a light background reads slightly better for most people in normal light, while dark themes help in low light and for some low-vision users [unverified]. So neither theme should be second-class.
- In dark mode: avoid pure black with pure white, show elevation with lighter surfaces instead of shadows, desaturate accent colours, and re-check every contrast pair including chart colours and illustrations.
- Recent platform design languages (Google's Material 3 Expressive and Apple's Liquid Glass, both 2025) favour larger controls, bolder shape and springy motion [unverified]. "High quality graphics" for this app should mean: one consistent illustration style in SVG, real data charts for Task 1 drawn in SVG, meaningful progress visuals (skill radar, activity heat map, band trend), smooth 150 to 300 ms transitions, and skeleton states instead of spinners. Avoid heavy animation files that inflate the offline bundle.

---

## 9. Conflicts between sources and how they were resolved

| Topic | Conflict | Position taken |
|---|---|---|
| IELTS Ready free tier | 2 full mocks plus a mini mock, versus 6 practice tests | Both are on British Council pages. Likely regional or dated variants. Do not quote either. |
| IELTS Ready AI feedback | Described as included on some pages and as a paid add-on on others; three different "from" prices | Trust the paid add-on reading, because several regional pages give explicit prices. |
| Mini mock length | 50 minutes versus 25 minutes | Two different products (Member mini mock, Premium Express Mock). |
| Road to IELTS Last Minute contents | 6 practice tests (ielts.ca) versus two per skill (third-party blog) | Unresolved; both secondary. |
| Road to IELTS full-version length | 120 hours (British Council extract) versus about 100 hours (third-party blog) | Trust the British Council figure. |
| Magoosh volume | 850+ versus 1,000 questions | Trust the consumer plans page (850+) as more current; the schools page may describe a different bundle. |
| E2 Express price | US$75.90 versus US$64.90 (US$59 outside Australia) | Unresolved; probably a price change. |
| Which Duolingo feature gave +14% day-7 retention | One extract said Weekend Amulet, another said Streak Wager | Streak Wager, because the quoted rationale (reward arrives on day 7) only fits it and matches the researcher's memory of the original post. |

---

## 10. What changed 2024 to 2026 (for this topic)

| Change | Tag |
|---|---|
| The British Council's main offer is now IELTS Ready with a free Member tier and a booking-linked Premium tier of 40 scored tests; AI feedback is sold as a low-priced add-on | [official]; page dates unknown |
| IDP's app includes instant AI feedback, but only in India | [official] |
| Magoosh currently advertises 850+ questions and up to 10 full mocks including Writing and Speaking | [official] |
| AI band estimators for Writing and Speaking have multiplied and are now the standard paid upsell | [unverified] |
| Duolingo moved from hearts to an energy system (2025), which drew criticism for rationing practice | [unverified] |
| Duolingo's streak now needs only one lesson and allows two freezes | [official]; these changes pre-date 2024 but remain current guidance |
| WCAG 2.2 (target size, dragging alternative, focus not obscured) is now the baseline to cite, not 2.1 | [unverified†] |
| Platform design languages shifted in 2025 toward more expressive shape and motion | [unverified] |
| Some browsers began offering on-device speech recognition in 2025, which may later allow offline fluency metrics | [unverified]; needs an engineering spike |
| Paper-based IELTS withdrawal from mid-2026, with a "Writing on Paper" option in some markets | Reported as [official] in the sibling brief `listening-reading.md`; not verified by this researcher |

---

## 11. Implications for the app

### 11.1 Prioritised feature list

**P0: needed at launch**

1. **Zero friction.** No login, no ads, no purchases, nothing locked. Installable, fully precached, with a visible "works offline" state.
2. **Safe local data.** Versioned storage with migrations, a persistent-storage request, and one-tap export and import of a backup file.
3. **Sixty-second onboarding** with module, target band, test date, daily minutes and an optional short diagnostic (section 5.4).
4. **Home "Today" plan** plus per-skill paths plus an always-open library (section 5.6).
5. **Practice engine for every Listening and Reading question type**, with an explanation for every item: why the answer is right, why each distractor is wrong, and where the evidence sits in the passage or transcript.
6. **Exam mode** that mirrors the computer-test interaction model: countdown, question navigator, flag for review, highlight, notes, live word count, and a raw-score-to-band result shown as a range.
7. **Writing studio:** original prompts, timer, word count, planning scaffold, a four-criterion self-check in plain language, model answers at several band levels with commentary, and deterministic diagnostics (length, paragraphing, sentence-length variety, repeated words, overused linkers).
8. **Speaking studio:** Parts 1 to 3 with correct timings (including one minute of preparation for Part 2 [unverified†]), on-device recording and playback, a self-check, sample answers, and optional text-to-speech for the examiner's questions.
9. **Vocabulary and grammar trainers** with spaced repetition and topic grouping.
10. **Progress screen:** per-skill band range, accuracy by question type, activity heat map, mistakes log.
11. **Motivation layer:** kind streak, daily goal ring, XP as effort counter, milestone celebrations, optional mascot.
12. **Accessibility and theming:** WCAG 2.2 AA, light and dark themes, text-size control, comfortable-reading toggle, reduced motion.
13. **Guide:** test format, criteria explained in our own words, strategy pages of one idea each, test-day checklist, band calculator. Every factual page shows a "last reviewed" date.
14. **Trademark hygiene:** a clear "independent, not affiliated with or endorsed by the IELTS partners" notice, and no official logos [unverified† that IELTS is a registered trademark of its three owners].

**P1: soon after launch**

15. Mistake review with spaced resurfacing and trap-type tags.
16. Countdown study planner that re-plans without blame when days are missed, with `.ics` calendar reminders.
17. Listening extras: dictation drills for names, numbers, dates and addresses; accent variety; slower playback in practice mode only; transcript that highlights in sync.
18. Interactive chart practice for Academic Task 1 and letter-tone practice for General Training Task 1.
19. Badges and personal bests.
20. Offline full-text search across lessons, vocabulary and the guide.
21. Printable worksheets and shareable progress cards generated on the device.

**P2: later**

22. Interface hints in major first languages.
23. On-device speech recognition for words-per-minute and pause metrics where the browser supports it without sending audio away.
24. "Send to a teacher" export of an essay or recording as a file.

### 11.2 "Maximum data": honest volume targets

Benchmarks seen today: 850 to 1,000 questions and up to 10 mocks (Magoosh), 40 scored tests (British Council Premium, booking required), 400+ videos (IDP) [official]. One full test contains 80 Listening and Reading questions.

| Content type | Launch target | Stretch target |
|---|---|---|
| Full mock tests (Listening, Reading, Writing, Speaking) | 6 (with Academic and General Training variants for Reading and Writing) | 15 to 20 |
| Practice questions outside mocks | 800 | 2,000+ |
| Vocabulary items with example sentence and collocations | 2,000 | 4,000+ |
| Speaking prompts (Parts 1 to 3) | 300 | 600 |
| Writing prompts, with model answers | 120 prompts, 60 model answers | 250 prompts, 150 model answers |
| Grammar micro-lessons | 60 | 120 |
| Guide and strategy pages | 80 | 150 |

These targets are recommendations, not competitor facts. Show live counts in the app, computed from the content index at build time, so marketing numbers can never drift from reality. Quality gates matter more than volume: one wrong key costs more trust than fifty extra questions earn.

Audio dominates bundle size. A 30-minute Listening test is about 7 MB at 32 kbps and about 14 MB at 64 kbps (arithmetic). Offer per-test download management, and consider device text-to-speech as a zero-size fallback after testing voice quality on real phones.

### 11.3 Pitfalls to avoid

1. Showing a single precise band for Writing or Speaking without a human or validated model behind it.
2. Reusing or closely paraphrasing real test material. All content must be original.
3. Shipping items without explanations, or with unreviewed keys.
4. Any lock, paywall, timer on access, or "watch an ad" mechanic.
5. Punishing practice: hearts, energy, lives, or losing XP for mistakes.
6. Guilt copy, sad-mascot loss screens, or fake urgency.
7. Fake leaderboards or invented "other learners".
8. Long onboarding before the first question, or forcing the diagnostic.
9. Silent data loss. Safari can clear a site's local storage after about seven days without visits unless the app is installed to the home screen [unverified†], so prompt for installation and backups.
10. Assuming reminders will work. Without a server they will not; do not promise notifications.
11. Assuming speech recognition is offline. In most browsers it sends audio to a server or is unavailable [unverified†]; recording and playback are safe, recognition is not.
12. Phone-only thinking. The real test uses a desktop screen and keyboard; exam mode must be excellent on laptop, and Writing practice should encourage a physical keyboard.
13. Mixing Academic and General Training content in one feed.
14. Hard-coding test-format facts in many places. Keep one dated facts source.
15. Colour-only feedback, tiny tap targets, drag-only matching, or timers with no untimed option.
16. Treating dark mode as a colour inversion. Charts and illustrations need their own dark palette.
17. Over-animation that slows low-end phones or ignores reduced-motion settings.
18. Inconsistent numbers across screens (the British Council's regional pages show how quickly this erodes trust).
19. Using official logos or implying endorsement.
20. Speed controls or pause in exam mode, which would misrepresent test conditions. Keep them to practice mode and label the difference.

### 11.4 Eight distinctive, delightful ideas

To the researcher's knowledge none of the products reviewed offers these in a free offline form; that claim is [unverified] and should not be used in marketing.

1. **Band Slider.** One original answer shown at four levels. Drag the slider (or tap the steps) and the text morphs, with changed phrases highlighted and a one-line reason tied to a criterion. It makes "what does a higher band look like?" visible in seconds.
2. **Mistake Museum and Trap Radar.** Every wrong answer becomes an exhibit tagged with its trap type (synonym trap, distractor heard first, "not given" versus "false", word-limit slip, spelling). A radar chart shows which traps catch the learner most, and exhibits return on a spaced schedule until they are "retired".
3. **Paraphrase Gym.** Quick matching games that pair question wording with passage or transcript wording. This is the core skill behind most Listening and Reading items and is rarely trained directly.
4. **Speaking Time Capsule.** Record an answer on day one, seal it, and get invited to re-record the same prompt weeks later. Play both side by side. Everything stays on the device.
5. **Test-Day Rehearsal.** A guided full simulation with a briefing sequence, optional background room noise, strict timings and a short breathing exercise before the start. It includes a typing-speed check with advice on what the result means for a typed Writing test.
6. **Chart Lab.** Interactive original charts for Task 1. Tap a peak, a crossover or a plateau to see language for describing it, then assemble an overview sentence from the features selected.
7. **Guilt-free planner with a graduation day.** Enter the test date and the planner works backwards. Miss three days and it quietly re-plans. After the test date it asks how it went and celebrates the learner leaving. The app is designed for people to finish, not to stay.
8. **Study Passport.** Progress without an account: export a small file or show a QR code to move progress between phone and laptop, print a certificate of completed mocks, and add a recurring study slot to any calendar through an `.ics` file.

### 11.5 Suggested in-app "free official resources" list

Include only after a human re-checks each link, and mark each as "opens a website, needs internet": the official IELTS site's sample questions and computer-test practice; the British Council's free IELTS Ready Member tier; IDP's preparation hub and app; the Road to IELTS Test Drive; Cambridge's free writing and speaking practice tools [all availability claims as tagged above].

---

## 12. Open questions and uncertainty

1. **Verification gap.** Only eight searches ran. Sections on IELTS Liz, IELTS Advantage, ELSA, Duolingo pricing and energy, AI graders, store-review themes, Cambridge tools and the official familiarisation test rest on prior knowledge. Re-check before relying on any specific number. Hosts that must be allowed for a re-run: takeielts.britishcouncil.org, ielts.org, ielts.idp.com, cambridgeenglish.org, ielts.magoosh.com, blog.duolingo.com, apps.apple.com, play.google.com, w3.org.
2. **Store reviews were not sampled** on Google Play, where most IELTS candidates are. The complaint table is a hypothesis list.
3. **British Council native apps.** Are "IELTS Prep App" and "IELTS Word Power" still listed and maintained in 2026?
4. **Real computer-test interface details** (timer warnings, exact highlight and notes behaviour, whether copy and paste works inside the Writing box) should come from the official practice test, not from memory.
5. **Paper-test withdrawal.** If the sibling brief is right, the "paper or computer" choice largely disappears and the typing check should be reframed as "typing readiness".
6. **Browser storage behaviour in 2026.** Confirm current eviction and persistent-storage rules for Safari, Chrome and Firefox on real devices.
7. **Text-to-speech quality offline.** Voices differ by device; decide between recorded audio, device speech, or both after listening tests on low-end Android phones and iPhones.
8. **On-device speech recognition.** Which browsers support it without a network call, and with what accuracy for accented English?
9. **Duolingo figures** are first-party and mostly from 2017 to 2023; effects for a short-horizon exam audience may differ. Treat them as direction, not forecast.
10. **Academic effect sizes** (gamification, pedagogical agents, dyslexia fonts) are quoted from memory and need a citation check before appearing in any public document.

---

## 13. Sources

### Surfaced by web search today (read as search extracts; pages could not be opened)

British Council
- https://takeielts.britishcouncil.org/prepare/ielts-ready [official]
- https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready [official]
- https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready/member [official]
- https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready/premium [official]
- https://takeielts.britishcouncil.org/en-gb/ielts-ready-preparation-made-easy [official]
- https://takeielts.britishcouncil.org/prepare [official]
- https://takeielts.britishcouncil.org/success-starts-here [official]
- https://www.britishcouncil.pk/ielts-ready-premium [official]
- https://www.britishcouncil.vn/en/ielts-ready-premium [official]
- https://caribbean.britishcouncil.org/exam/ielts/prepare/ielts-ready-premium [official]
- https://www.britishcouncil.or.th/en/ielts-ready-premium [official]
- https://learnenglish.britishcouncil.org/ielts-preparation [official]
- https://learnenglish.britishcouncil.org/ielts-preparation/ielts-coach [official]
- https://takeielts.britishcouncil.org/take-ielts/prepare/courses/road-ielts [official]
- https://britishcouncil.vn/en/exam/ielts/courses-resources/road-ielts [official]
- https://www.britishcouncil.kr/en/exam/ielts/prepare/road-ielts-faqs [official]
- https://www.britishcouncil.org.ng/sites/default/files/road_to_ielts_faqs_b2c.pdf [official]
- https://www.roadtoielts.com/ and https://www.roadtoielts.com/testdrive/index.html [official]
- https://ielts.ca/?p=16954 [secondary]
- https://practicetestgeeks.com/ielts/online-courses [secondary]

IDP
- https://apps.apple.com/ca/app/ielts-by-idp/id1623340137 [official: store listing]
- https://apps.apple.com/vn/app/ielts-by-idp/id1623340137 [official: store listing]
- https://ielts.idp.com/prepare/article-start-our-free-2-week-trial-with-e2 [official]

Magoosh
- https://ielts.magoosh.com/plans [official]
- https://ielts.magoosh.com/features [official]
- https://ielts.magoosh.com/ [official]
- https://schools.magoosh.com/test-prep-products/ielts [official]
- https://magoosh.com/ielts/early-access-magoosh-ielts [official]
- https://hackmd.io/BrES4aoRSguLaGWaf5vPrw.md [secondary: third-party price list]

E2 Test Prep
- https://www.e2language.com/pages/ielts-academic [official]
- https://www.e2language.com/BundlePackage/IELTS/Academic [official]
- https://support.e2language.com/en/article/which-ielts-academic-package-is-best-for-me-tz07b3/ [official]
- https://support.e2language.com/en/article/which-ielts-general-package-is-best-for-me-ypcbtd/ [official]
- https://www.e2language.com/blogs/which-test-should-i-choose/how-to-choose-the-best-e2-test-preparation-package-for-you [official]

Duolingo and commentary
- https://blog.duolingo.com/how-duolingo-streak-builds-habit/ [official]
- https://blog.duolingo.com/improving-the-streak/ [official]
- https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals/ [official]
- https://blog.duolingo.com/duolingo-streak-research/ [official]
- https://blog.duolingo.com/growth-model-duolingo/ [official; surfaced, contents from memory]
- https://blog.duolingo.com/back-from-the-brink-what-duolingo-learned-about-its-resurrected-users/ [official; surfaced, not used for figures]
- https://www.lennysnewsletter.com/p/behind-the-product-duolingo-streaks [secondary]
- https://www.lennysnewsletter.com/p/how-duolingo-reignited-user-growth [secondary; surfaced, figures from memory]
- https://uxdesign.cc/3-reframing-streaks-on-duolingo-5-ideas-for-a-more-healthy-and-flexible-approach-to-language-8fd89545771e [secondary]
- https://prasanna1377.github.io/Duolingo-case-study/ [secondary]

### Cited from prior knowledge (not opened today; verify before public use)

- W3C, Web Content Accessibility Guidelines 2.2: https://www.w3.org/TR/WCAG22/
- W3C, What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- British Dyslexia Association, Dyslexia Friendly Style Guide (bdadyslexia.org.uk)
- Material Design 3 guidance on navigation bars, touch targets and dark theme (m3.material.io)
- Apple Human Interface Guidelines on tab bars and hit targets (developer.apple.com/design)
- WebKit blog, "Full Third-Party Cookie Blocking and More" (2020), on the seven-day cap for script-writable storage: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
- Hoober, S. (2013), "How Do Users Really Hold Mobile Devices?", UXmatters
- Nielsen Norman Group (2016), "Hamburger Menus and Hidden Navigation Hurt UX Metrics"; and (2020) "Dark Mode vs. Light Mode"
- Sharif, M. and Shu, S. (2017), "The Benefits of Emergency Reserves", Journal of Marketing Research
- Cepeda, N. et al. (2006), "Distributed practice in verbal recall tasks", Psychological Bulletin
- Roediger, H. and Karpicke, J. (2006), "Test-enhanced learning", Psychological Science
- Sailer, M. and Homner, L. (2020), "The Gamification of Learning: a Meta-analysis", Educational Psychology Review
- Hanus, M. and Fox, J. (2015), "Assessing the effects of gamification in the classroom", Computers and Education
- Schroeder, N., Adesope, O. and Gilbert, R. (2013), "How effective are pedagogical agents for learning?", Journal of Educational Computing Research
- Yancey, K. and Settles, B. (2020), "A Sleeping, Recovering Bandit Algorithm for Optimizing Recurring Notifications", KDD
- Sibling brief in this repository: `docs/research/listening-reading.md` (paper-test withdrawal)
