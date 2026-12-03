# IELTS test format, versions and logistics — research brief

Last researched: 2026-11-27
Fact-checked (independent second pass): 2026-11-27
Direct-fetch verification (third pass, format and logistics facts): 2026-11-27

## Read this first: how far this brief was verified

This brief has now had **three passes**. Pass 3 is summarised straight after the pass 2 notes below, and itemised in "Direct-fetch verification (2026-11-27)" at the end of the file.

**Pass 1 (original researcher)** could not open any official page and ran only 9 web searches. Most of the brief was written from background knowledge and tagged `[unverified]`.

**Pass 2 (independent fact-check, same day)** opened and read about 70 official pages directly. No web search was available in pass 2 (the shared search budget was already spent), so checking was done by reading known official URLs and following their links. Reach was uneven:

| Host | Reached in pass 2? |
|---|---|
| ielts.org | Yes. Read in full for every page cited as V1-V20. |
| ielts.idp.com, ielts.com.au (IDP) | Yes. |
| www.cambridgeenglish.org | Yes. |
| www.gov.uk | Yes. |
| immi.homeaffairs.gov.au | Yes. |
| takeielts.britishcouncil.org | **No.** Every request failed at connection level. No British Council page was read. |
| www.canada.ca | **No.** Every request failed at connection level. IRCC rules are therefore confirmed only through IDP Canada pages, or not at all. |
| www.immigration.govt.nz | **No.** The site returned a bot challenge instead of content. |
| ieltsidpindia.com, ielts.co.nz | **No.** Not on this session's network allowlist. India and New Zealand IDP pages were not read. |

What this means in practice:

- Core format numbers, One Skill Retake rules, Writing on Paper rules, results times, Enquiry on Results, access arrangements, IELTS Online, the UKVI score mapping and the 2025 score-correction incident are now **confirmed against official pages**.
- Still **not** confirmed: anything that only the British Council, IRCC (canada.ca) or Immigration New Zealand publishes; the paper end dates for India and mainland China; most fees; whether One Skill Retake is offered in the United States; the NMC position.
- Every checked claim is listed with its verdict and URL in the **Verification log** at the end.

**Pass 3 (direct-fetch verification of format and logistics facts, same day)** re-opened the official pages behind every fact in its scope (section timings, computer delivery, the end of paper, Writing on Paper, One Skill Retake, IELTS Online, results times, Test Report Form validity, Enquiry on Results, Speaking scheduling, UKVI and Life Skills, ID rules) and fetched about 230 official URLs (around 60 of them IDP country variants scanned only for paper end dates, and about 30 fetched in a final round that reached Immigration New Zealand and the ielts.org centre finder) plus four official PDFs. The WebFetch tool could not resolve any host in this session, so pages were fetched with `curl` through the session proxy and converted to text locally; nothing was taken from search summaries. Reach in pass 3:

| Host | Reached in pass 3? |
|---|---|
| ielts.org (including its PDF library and the IELTS USA pages) | Yes |
| ielts.idp.com, ielts.com.au (IDP) | Yes |
| www.cambridgeenglish.org | Yes |
| www.gov.uk | Yes |
| immi.homeaffairs.gov.au | Yes |
| takeielts.britishcouncil.org | **No.** The connection was dropped on every attempt (the host has to be allowed in the session's network settings). Re-tried at the end of pass 3: WebFetch could not resolve the host, `curl` got an HTTP/2 stream error, and HTTP/1.1 timed out. Still no British Council page read. |
| www.canada.ca | **No.** Same connection-level failure, re-tried at the end of pass 3 with the same result. |
| www.immigration.govt.nz | **Yes, at the end of pass 3.** Earlier attempts got a bot challenge; the final attempts returned real pages, and Immigration New Zealand's English language requirement pages were read (V55). |
| ieltsidpindia.com (where IDP India pages redirect) | **No.** Blocked by network policy. |

What pass 3 changed:

- **Newly confirmed at an official source:** Canada's last paper date (7 May 2026); more market end dates (Bangladesh, Cambodia, Egypt, Nepal, Indonesia); the Life Skills length for each level; that IRCC does not take One Skill Retake for Express Entry (IDP's statement); the dates when the UK and New Zealand approved One Skill Retake; One Skill Retake starting in Australia in November 2022; reading time before each Listening part; the toilet-break rule; the photo taken on test day; the current on-screen tools (from a 2026 IDP article, not only the 2021 one).
- **Corrected or qualified:** the Speaking window (the partners' own 2026 guide still says the same day or up to a week either side); Listening Part 3 (the same 2026 guide still says "up to four people", so both wordings are official); the length of the written sitting (ielts.org says 2 h 40 min); the Life Skills A2 length (IDP's page disagrees with the official sample test).
- **Also confirmed at the end of pass 3 (V53 and above):** Immigration New Zealand's own pages require a test sat in person at a test centre, refuse at-home tests, accept IELTS One Skill Retake and want results no more than 2 years old (V55); Taiwan dropped paper on 1 February 2026 (V45); a standard Test Report Form shows a CEFR level (V53); IELTS on computer has no spell-check or autocorrect (V54); Writing on Paper is listed at several US test centres (V56); IDP's Life Skills overview gives A2 as "around 20 minutes" (V57). Two items pass 3 had called "not found" were in fact on a page it had already read (IDP Hong Kong's UKVI registration article): the "aged 16 or above" recommendation and the finger scan. Both are now `[official]` but local, on a page that still carries paper-era content.
- **Still unverified:** everything that only the British Council or canada.ca publishes; the India and mainland China paper end dates; the date IELTS for UKVI went computer-only; whether One Skill Retake is offered in the United States (ielts.org's centre finder lists no US centre for it, but the finder is incomplete); the Life Skills two-year resit rule; the exact reading time before each Listening part; drag-and-drop and Tab behaviour; the sound check; whether re-markers see the original marks.

**Before shipping in-app facts**, re-verify every remaining `[unverified]` item, and re-check volatile items (fees, availability, acceptance) shortly before release.

### Tag legend

| Tag | Meaning |
|---|---|
| `[official]` + V-key | Page opened and read in pass 2 or pass 3 on an official domain (ielts.org, IDP, Cambridge, gov.uk, Australian Home Affairs). This is the strongest tag in this brief. V42 and above were added in pass 3. |
| `[official]` + O-key | Pass 1 only: found on an official IELTS-partner domain through a search summary, page not opened. Where a V-key is also given, the claim has since been read at source. |
| `[secondary]` | Found only on coaching sites or blogs (S-keys). |
| `[unverified]` | Not confirmed in either pass. From background knowledge. Suffix **(stable)** = unchanged for many years, high confidence. Suffix **(volatile)** = varies by year or market, treat as indicative only. |

---

## Key facts

### 1. The test at a glance

| Item | Value | Tag |
|---|---|---|
| Test types | IELTS Academic; IELTS General Training (GT) | `[official]` V12 |
| Sections | Listening, Reading, Writing, Speaking | `[official]` V12 |
| Same for both test types | Listening and Speaking | `[official]` V12 |
| Different by test type | Reading and Writing | `[official]` V12 |
| Total test time | 2 h 45 min is the published figure for all four sections (ielts.org Academic page and the 2026 Guide for Test Takers). For the written sitting alone, ielts.org's test-day page says 2 h 40 min (30 + 10 transfer + 60 + 60, the paper arithmetic), while IDP describes the IELTS Online written test as 2.5 hours. On computer the real figure is about 2 h 32 min (30 + 2 + 60 + 60). | `[official]` V12, V17, V33, V42 |
| Listening, Reading, Writing | One sitting, no scheduled breaks between them, always in that order on computer | `[official]` V17, V31, V43 |
| Speaking | The partners' 2026 Guide for Test Takers says the same day as the other tests or up to a week before or after. IDP says that with IELTS on computer it is the same day, before or after the written sitting. Treat "same day" as usual and "within a week" as possible. | `[official]` V42, V31, V24. See detailed section 5. |
| Scores | Band scale 1-9 in whole and half bands (0 = did not attempt); overall = mean of the four sections, rounded to the nearest half band | `[official]` V9 |
| Pass/fail | None for Academic and GT. Each organisation sets its own required bands. (Life Skills is the exception: Pass or Fail.) | `[official]` V34 |
| Recommended result validity | 2 years. Receiving organisations may accept results for longer or shorter. | `[official]` V9 |

### 2. Section numbers (lift into app constants)

| Section | Parts | Questions / tasks | Time | Notes | Tag |
|---|---|---|---|---|---|
| Listening | 4 parts | 40 questions (10 per part) | About 30 min of audio | Each recording plays once. Computer: no transfer time, 2 min at the end to review. Legacy paper: 10 min to transfer answers. | `[official]` V12, V13, V32 |
| Reading | 3 sections | 40 questions | 60 min | No extra transfer time. Total text length: Academic 2,150-2,750 words; General Training 2,150-2,375 words. | `[official]` V12, V13, V36 |
| Writing | 2 tasks | Task 1: at least 150 words. Task 2: at least 250 words. | 60 min | Suggested split 20 min / 40 min. Task 2 contributes twice as much as Task 1 to the Writing band. | `[official]` V12, V13 |
| Speaking | 3 parts | Interview with one examiner | 11-14 min | Part 1: 4-5 min. Part 2: 3-4 min including 1 min preparation, then a talk of up to 2 min. Part 3: 4-5 min. | `[official]` V12 |

```json
{
  "listening": { "parts": 4, "questions": 40, "questionsPerPart": 10, "audioMinutes": 30,
                 "checkMinutesComputer": 2, "transferMinutesPaperLegacy": 10, "playsOnce": true },
  "reading":   { "sections": 3, "questions": 40, "minutes": 60, "extraTransferMinutes": 0,
                 "academicTotalWords": [2150, 2750], "generalTrainingTotalWords": [2150, 2375] },
  "writing":   { "minutes": 60,
                 "task1": { "minWords": 150, "suggestedMinutes": 20, "weight": 1 },
                 "task2": { "minWords": 250, "suggestedMinutes": 40, "weight": 2 } },
  "speaking":  { "totalMinutes": [11, 14], "part1Minutes": [4, 5],
                 "part2": { "prepSeconds": 60, "talkSeconds": [60, 120], "totalMinutes": [3, 4] },
                 "part3Minutes": [4, 5] },
  "logistics": { "speakingWindowDays": 7, "speakingUsuallySameDayOnComputer": true,
                 "resultValidityYears": 2,
                 "oneSkillRetakeWindowDays": 60, "enquiryOnResultsWindowWeeks": 6,
                 "enquiryOnResultsMaxDays": 21 },
  "resultsDays": { "computer": [1, 5], "computerWritingOnPaperMax": 5, "ukvi": [1, 5],
                   "oneSkillRetake": [3, 5], "online": [6, 8], "lifeSkillsMax": 9 },
  "lifeSkillsMaxMinutes": { "A1": 18, "A2": 20, "B1": 22 }
}
```

Notes on the constants: `talkSeconds` lower bound (60) is the "1 to 2 minutes" wording that IDP still uses (V52, and IDP Canada's format article); ielts.org says the candidate should keep talking for 2 minutes and the 2026 guide says "up to 2 minutes". `speakingWindowDays` (7) is the window in the partners' 2026 guide (V42); on computer the Speaking test is normally the same day, so do not present either as a guarantee. `checkMinutesComputer` (2) rests on one IDP article first published in 2021 (V32; its page metadata shows an edit on 10 September 2026, and it still gives 2 minutes); no other official page read states the figure, including the 2026 Guide for Test Takers and IDP's current Listening pages. `lifeSkillsMaxMinutes` are the "should not exceed" limits printed on the official sample tests (V50).

### 3. Delivery modes as of November 2026

| Mode | Status | Tag |
|---|---|---|
| IELTS on computer (test centre) | The standard mode. IDP says it is offered in over 100 countries. | `[official]` V1, V31 |
| IELTS on computer with **Writing on Paper** | Hybrid: Listening and Reading on computer, Writing handwritten. Selected countries only, from 1 July 2026. Not for IELTS for UKVI. | `[official]` V2, V3, V28 |
| Fully paper-based IELTS | **Ended or ending.** The partners announced on 5 March 2026 that "from mid-2026" IELTS is no longer offered as a paper test, with timelines varying by market. Two official leftovers: IELTS USA still describes IELTS on paper for "some test takers who may need access arrangements" (results usually within 13 days), and IDP Singapore and IDP Indonesia say Life Skills stays on paper. | `[official]` V1, V21, V51, V24, V45; market dates in detailed section 6 |
| IELTS Online (at home) | Still offered. Academic only, in "over 60 countries and territories" (IDP). Not accepted for immigration or professional registration. Minimum age 18. | `[official]` V4, V16, V33 |
| IELTS for UKVI | Computer only. No Writing on Paper. Must be taken in person at an approved UKVI centre. Available in over 115 countries. | `[official]` V1, V2, V14, V49 |
| IELTS for UKVI Life Skills (A1, A2, B1) | Speaking-and-listening test for UK visa routes. Taken with an examiner and one other candidate. A2 is offered only in the UK. | `[official]` V15, V34 |

### 4. Deadlines and windows

| Rule | Value | Tag |
|---|---|---|
| Speaking scheduling window | Same day, or up to a week before or after the other tests (partners' 2026 guide). IDP: same day for computer-delivered tests; up to 7 days either side at some centres. | `[official]` V42, V31, V24 |
| One Skill Retake window | The retake must be **booked and sat** within 60 days of the original test date. | `[official]` V5, V6, V29 |
| One Skill Retake limit | One skill, once per original full test | `[official]` V5 |
| Enquiry on Results (re-mark) deadline | Within 6 weeks of the test date shown on the Test Report Form | `[official]` V30, V36 |
| Enquiry on Results outcome | From the same day up to 21 days after applying, depending partly on how many sections are re-marked | `[official]` V7, V30 |
| Result validity | 2 years recommended; the receiving organisation decides. UK Home Office: SELT results are valid for 2 years. Immigration New Zealand: the result must be no more than 2 years old when the visa application is made. | `[official]` V9, V38, V55 |
| Retaking the full test | Allowed as soon as the candidate feels ready. No published waiting period. | `[official]` V7 |
| Access-arrangement notice | At least 6 weeks before the test. Some equipment requests need only 2 weeks. | `[official]` V8, V40 |

### 5. Results turnaround

| Test | Turnaround | Tag |
|---|---|---|
| IELTS on computer | 1-5 days after the test. In practice usually 1-2 days: ielts.org reports about 80% of scores within 2 days and about half within 1 day (May-June 2024 data). | `[official]` V4, V10, V11 |
| IELTS for UKVI (Academic / GT) | 1-5 days | `[official]` V11 |
| Computer with Writing on Paper | Within 5 days of the test date (ielts.org, IDP); the 2026 guide and IDP's FAQ put it as 1-5 days. IDP Australia advertises "typically one day". | `[official]` V2, V4, V26, V27, V42 |
| Legacy paper | 13 days. Still quoted by IELTS USA for the paper test kept for access arrangements. | `[official]` V25 (historical), V51 |
| IELTS Online | 6-8 days (ielts.org). IDP says typically within 6 days. | `[official]` V4, V16, V33 |
| One Skill Retake | 3-5 days | `[official]` V5 |
| IELTS for UKVI Life Skills | Up to 9 days | `[official]` V10, V11 |

---

## Detailed sections

### 1. Academic vs General Training

| | Academic | General Training |
|---|---|---|
| Typical use | University entry, professional registration (medicine, nursing, engineering, etc.) | Migration (Canada, Australia, New Zealand, UK), work, secondary education, training below degree level |
| Listening | Same test | Same test |
| Speaking | Same test | Same test |
| Reading | Three long texts from books, journals, magazines, newspapers and online sources | Everyday, workplace and general-interest texts across three sections of rising difficulty |
| Writing Task 1 | Describe visual information (graph, table, chart or diagram) | Write a letter (personal, semi-formal or formal) |
| Writing Task 2 | Essay | Essay (semi-formal/neutral discursive essay; topics tend to be more general) |

- Listening and Speaking are shared; Reading and Writing differ. `[official]` V12
- The band scale is the same. For Reading, GT usually needs more correct answers than Academic for the same band. `[official]` V9
- Canada's Express Entry requires the General Training option; IRCC does not accept Academic for Express Entry. `[official]` V35 (IDP Canada; canada.ca itself could not be opened)
- Learners should always confirm the required test type and bands with the organisation they are applying to. The app must never state a requirement as final.

**Raw score to band (official averages; exact cut-offs shift slightly between test versions)** `[official]` V9

| Band | Listening (of 40) | Academic Reading (of 40) | GT Reading (of 40) |
|---|---|---|---|
| 4 | - | - | 15 |
| 5 | 16 | 15 | 23 |
| 6 | 23 | 23 | 30 |
| 7 | 30 | 30 | 35 |
| 8 | 35 | 35 | - |

Only these anchor points are published on ielts.org. Any finer conversion table in the app must be labelled as an estimate.

### 2. Listening

- About 30 minutes, 40 questions, one mark each. `[official]` V12
- Four parts with 10 questions each. Questions follow the order of the recording. `[official]` V12, V36

| Part | Speakers | Setting |
|---|---|---|
| 1 | Conversation between two speakers | Everyday social situation (for example travel arrangements) |
| 2 | One main speaker | Everyday social topic (for example a talk about local facilities) |
| 3 | Conversation between **two main speakers** (for example two students, sometimes guided by a tutor) | Education or training |
| 4 | One speaker | Academic subject |

`[official]` V12, V13 for the whole table. Part 3 speaker count: the ielts.org format pages and Cambridge say "two main speakers", but the partners' own Guide for Test Takers (PDF dated August-September 2026) still says "a conversation between up to four people". Both wordings are therefore current and official (V12, V36, V42). Pass 2 was wrong to call "up to four" merely older British Council wording. For the app: write Part 3 for two main speakers and allow an occasional third or fourth voice (for example a tutor).

- Every recording is played **once only**. `[official]` V12
- Accents include British, Australian, New Zealand and North American. `[official]` V12
- Question types (six official groups): multiple choice (three options, or pick several from a longer list); matching; plan, map or diagram labelling; form, note, table or flow-chart completion; sentence completion; short-answer questions. `[official]` V12
- Time is given before each part to read the questions: IDP tells candidates to read the questions "in the preparation time before each section", and to use the gap after each recording to check answers and look ahead. `[official]` V52. Another IDP article describes each part the same way: a moment to look at the questions, the recording, then a moment to check answers (V58). The length of that reading time is not stated on any page read. `[unverified]` (stable). Tried: the ielts.org Academic and GT Listening format pages, the 2026 Guide for Test Takers, IDP's Listening overview, Academic and GT Listening pages, Listening pocket guide, "10 tips" and podcast episode 5 articles, and Cambridge's test-format page.
- **Answer handling differs by mode:**
  - Legacy paper: write on the question paper while listening, then get 10 minutes to copy answers to the answer sheet. `[official]` V13 (wording still on the GT pages)
  - Computer: type answers while listening. No transfer time. 2 minutes at the end to review. `[official]` V32. The "no transfer time" part is repeated on IDP Canada's format article and IDP Australia's FAQ; the 2-minute figure appears only in V32 (first published 2021, still unchanged on the live page).
- Spelling and grammar count. An answer over the stated word limit loses the mark. Hyphenated words count as one word; contractions are not tested. Answers may be written in capital letters. `[official]` V12, V13, V31

### 3. Reading

- 60 minutes, 40 questions, one mark each, three sections. `[official]` V12
- No extra time to transfer answers. `[official]` V12 (the 60 minutes "includes transfer time")
- **Academic:** three long passages, 2,150-2,750 words in total. Texts are written for a non-specialist audience; at least one contains a detailed logical argument; diagrams, graphs or illustrations may appear; technical vocabulary comes with a simple dictionary definition. `[official]` V12, V36
- **General Training:** total length 2,150-2,375 words. `[official]` V13, V36

| GT section | Content | Focus |
|---|---|---|
| 1 | Two or three short texts, or several shorter ones (notices, adverts, timetables) | Everyday life |
| 2 | Two texts (job descriptions, contracts, staff development and training material) | Workplace |
| 3 | One longer, more complex text | General interest |

`[official]` V13 for the table.

- Question types (11 official types, both test types): multiple choice (four options); True / False / Not Given; Yes / No / Not Given; matching information; matching headings; matching features; matching sentence endings; sentence completion; summary, note, table or flow-chart completion; diagram label completion; short-answer questions. `[official]` V12, V36

### 4. Writing

- 60 minutes for two tasks, and both must be completed. Suggested split is 20 minutes on Task 1 and 40 on Task 2. Task 2 contributes twice as much as Task 1. `[official]` V12, V13
- Minimum lengths: 150 words (Task 1) and 250 words (Task 2). Writing more is not penalised. `[official]` V12

| | Academic | General Training |
|---|---|---|
| Task 1 | Describe one or more graphs, charts or tables, or a diagram of an object, device, process or event. (Maps appear in practice as a kind of diagram; the official list does not name them separately.) | Write a letter responding to a situation, covering three bullet points. No addresses needed. |
| Task 2 | Essay responding to a point of view, argument or problem | Same task type; topics often more everyday |

`[official]` V12, V13

- Four marking criteria, equally weighted within each task: Task Achievement (Task 1) or Task Response (Task 2); Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy. `[official]` V9, V12
- Answers must be full connected text. Notes or bullet points are penalised, as are off-topic answers. Plagiarised (copied) text is severely penalised. `[official]` V12
- On computer the answer is typed and a word count is shown. With Writing on Paper the tasks stay on screen and the answer is handwritten in pen on an IELTS Writing Answer Sheet. On-screen notes are allowed and are not seen by the examiner. `[official]` V12, V2, V32

### 5. Speaking

- 11-14 minutes, three parts, one-to-one with a certificated examiner. `[official]` V12
- The test is recorded. `[official]` V12

| Part | Length | What happens |
|---|---|---|
| 1. Introduction and interview | 4-5 min | ID check, then questions on familiar topics (home, family, work, studies, interests) |
| 2. Long turn | 3-4 min including preparation | Task card with a topic and prompts. 1 minute to prepare (pencil and paper supplied for notes), then a talk of up to 2 minutes. The examiner stops the talk when time is up and may ask one or two follow-up questions. |
| 3. Discussion | 4-5 min | More general and abstract questions linked to the Part 2 topic |

`[official]` V12 for the table.

- Criteria (equal weight): Fluency and Coherence; Lexical Resource; Grammatical Range and Accuracy; Pronunciation. `[official]` V9, V12
- **Delivery:**
  - In person, in a room with the examiner. This is the default. `[official]` V12, V31
  - Video-call Speaking at some centres. The candidate still attends an official test centre and speaks to a live examiner on a screen. Content, timing, scoring and security are stated to be identical. `[official]` V25 (IDP Australia)
  - IELTS Online uses a video call with a live examiner. `[official]` V16
  - The examiner is always a human, never an AI. `[official]` V16 ("delivered by humans for humans")
- **Scheduling:** the partners' 2026 Guide for Test Takers (jointly issued by the British Council, IDP and Cambridge) says the Speaking test "may take place on the same day as the other tests or up to a week before or after". IDP states that with IELTS on computer it is taken on the same day, before or after the other three parts, and keeps the 7-day wording for "some test centres"; its Writing on Paper pages say the same day or a different day close to the test date, depending on the slot chosen at booking. `[official]` V42, V31, V24, V43. Pass 2 treated the 7-day window as legacy paper wording; it is still the partners' published general rule. The British Council's own web page could not be opened. `[unverified]` for British Council-specific wording (tried takeielts.britishcouncil.org home, test-format and speaking-test pages).
- **IELTS Online:** Speaking is usually held before the written sections; IDP requires it at least a day before. `[official]` V16, V33

### 6. Delivery modes: the end of paper and the Writing on Paper hybrid

**What is official**

- On 5 March 2026 the IELTS partners announced that "from mid-2026" IELTS is no longer offered as a paper-based test and that all tests are delivered on computer. Exact timelines vary by market. `[official]` V1, V21
- A hybrid, **IELTS on computer (Writing on Paper)**, is offered in selected markets. `[official]` V1, V2
- The UK visa test (SELT, "IELTS for UKVI") is available only in fully digital form. `[official]` V1. (IDP Singapore notes that Life Skills, a speaking-and-listening test, "will continue to be available on paper". `[official]` V24)
- Existing paper results stay valid to the end of the usual two-year period. `[official]` V1
- The partners state that scores are comparable across formats. This rests on their own field trial (November 2025; participants sat Writing on Paper within 90 days of a paper test). `[official]` V1, V3
- The skills tested, the test construct and the interpretation of results did not change with the move. `[official]` V1
- Existing access arrangements (large print, Braille, lip-reading Listening) continue. `[official]` V1

**Market end dates**

| Market | Date | Tag |
|---|---|---|
| Mauritius (IDP) | Paper no longer offered after 15 January 2025 (an early mover, before the global announcement) | `[official]` V45 |
| Bangladesh (IDP) | Paper no longer offered after 31 January 2026 | `[official]` V45 |
| Cambodia (British Council and IDP) | No paper-based IELTS from 1 February 2026 | `[official]` V45 |
| Taiwan (IDP) | All IELTS tests on computer from 1 February 2026; paper no longer offered | `[official]` V45 (added at the end of pass 3) |
| UAE (IDP) | All IELTS tests on computer from 21 March 2026 | `[official]` V22 |
| Egypt (IDP) | All IELTS tests on computer from 21 March 2026 | `[official]` V45 |
| Thailand (IDP) | All IELTS tests on computer from 22 March 2026 | `[official]` V23 |
| Canada (IDP) | The last IELTS on Paper date was 7 May 2026. Existing paper bookings were refunded in full. | `[official]` V44 |
| Nepal (IDP) | Paper no longer offered after 27 June 2026 | `[official]` V45 |
| Singapore (IDP) | All tests on computer from 28 June 2026 (Life Skills stays on paper) | `[official]` V24 |
| Australia and New Zealand (IDP) | Paper dates available until 28 June 2026; computer only after that | `[official]` V25 |
| Indonesia (IDP) | All IELTS tests on computer from July 2026 (Life Skills stays on paper) | `[official]` V45 |
| IELTS for UKVI, worldwide | Computer only. The 22 March 2026 start date is from blogs; no official page read gives a date. | Mode `[official]` V1; date `[secondary]` S19-S21, `[unverified]` at source (tried ielts.org UKVI page and every UKVI item in the ielts.org news sitemap, IDP UKVI pages, IDP Hong Kong's UKVI registration article (which still lists UKVI paper dates, so is out of date), GOV.UK SELT guidance; British Council unreachable) |
| "Most countries" | Last paper sitting 27 June 2026. Confirmed for Nepal only, and consistent with the 28 June "computer only from" date in Australia, New Zealand and Singapore. Not confirmed as a worldwide date: official dates run from January to July 2026 by market. | One market `[official]` V45; as a global claim `[secondary]` S1-S8, S19-S21 |
| India | Last paper test 22 August 2026 (25 July and 6 August also reported) | `[secondary]`; `[unverified]` at source. IDP India pages redirect to ieltsidpindia.com, which is blocked in this session; the British Council was unreachable. |
| Mainland China | Regular paper sittings end 1 September 2026 | `[secondary]` S14-S17; `[unverified]` at source. No ielts.org or IDP page read gives a China date; the British Council site, the likely place for it, was unreachable. |
| United States | No end date found. IELTS USA still lists IELTS on paper for test takers who need access arrangements. ielts.org's US centre list shows only "Computer" and "Computer (Writing on Paper)" as test modes. | `[official]` V51, V56 |

Correction from pass 1: the researcher guessed that the 21/22 March dates for UAE and Thailand might apply only to UKVI paper tests. The IDP pages for both markets say **all** IELTS tests moved to computer on those dates. The 27 vs 28 June difference is best read as "last paper sitting" vs "computer-only from": IDP Nepal words it as no paper "after 27th June", IDP Singapore and Australia as all tests on computer "from 28 June" (V45, V24, V25).

**How Writing on Paper works** `[official]` V2, V3, V26, V27, V28 unless tagged otherwise

- Listening and Reading are taken on computer.
- Before Writing, a short instruction video plays. The candidate raises a hand to be given paper answer sheets and a pen. The tasks stay on screen for the whole section. Extra paper can be requested. Sheets are collected at the end. (V28)
- Offered for Academic and General Training. Not offered for IELTS for UKVI.
- Available "in selected countries" from 1 July 2026 (IDP, V28). ielts.org itself says only "from mid-2026" (V2, V3).
- Results within five days of the test date (ielts.org); "1-5 days" in the partners' 2026 guide and IDP's FAQ (V42, V28). IDP Australia says typically one day.
- The answer sheets come with a blank sheet for notes and a pen; candidates do not bring their own. The Writing screen shows a clock, the two tasks can be done in either order, and the section stops automatically when time is up. (V43)
- The Test Report Form does not show which Writing option was used.
- A One Skill Retake for Writing must use the same mode as the original test.
- Same fee as IELTS on computer (stated for Canada). (V26)
- **Where it is confirmed live:** Canada, in select cities and centres (V26). Australia, at IDP Parramatta for tests from 29 September 2026 and at further listed centres from 7 October 2026 (V27). Thailand: IDP Thailand's test-dates page lists "IELTS on computer (Writing on Paper)" as a way to take the test (V23, seen in pass 3). United States: ielts.org's test-centre finder lists "Computer (Writing on Paper)" at several US centres, for example in Seattle, Fort Worth, Chicago, Manhattan and Arlington, Virginia (V56, read 27 November 2026). No authoritative global country list exists; IDP says it is "offered only in selected countries and on specific test dates", so candidates must check the booking page for their location.
- **Acceptance for migration:** IDP Canada states the hybrid is approved by IRCC for the Post-Graduation Work Permit and permanent residence (V26). IDP Australia states it is accepted for Australian and New Zealand visa applications (V27). These are IDP's statements; the government pages read in pass 2 do not mention the Writing mode at all, and canada.ca could not be opened. Immigration New Zealand's own pages, read at the end of pass 3, do not mention the Writing mode either; they require the test to be sat in person at a test centre, which Writing on Paper is (V55). Treat as probable and link learners to the government page.

### 7. Computer test interface features

**Pass 2 status:** the main behaviours below are confirmed, but mostly against one IDP article dated December 2021 (V32) plus short IDP FAQ answers from 2026 (V25, V31). The on-screen design may have been refreshed since. Verify against the current official familiarisation test before copying UI details. Rows marked * were not confirmed and remain `[unverified]` (stable).

**Pass 3 status:** a current IDP article written for the 2026 Writing on Paper launch (V43) lists the tools available today: flag a question, scroll bar, text size and colour/contrast settings, volume control, highlighting, typed notes, an on-screen clock, and a navigation bar at the bottom of the screen. That confirms the tool set is unchanged in 2026. The exact positions on screen, the flashing timer and the Hide button still rest on V32 alone. IDP notes that the familiarisation test's timer, highlighting and notes "perform differently" from the live test, so the familiarisation test is not a pixel-exact reference either. A second 2026 IDP Writing on Paper article (V54) settles the spell-check question: IELTS on computer has no spell-check and no autocorrect.

| Feature | Behaviour in the real test | Status |
|---|---|---|
| On-screen timer | Sits in the upper middle of the screen. Flashes in the last 10 minutes and last 5 minutes of Reading and Writing. A clock is on screen from the start of each section. | `[official]` V32; clock V43 |
| Hiding | A Hide button (upper right) blanks the test content, for example before a toilet break; "Resume test" brings it back. Whether the timer alone can be hidden was not confirmed. * | `[official]` V32 for the Hide button |
| Navigation bar | Runs along the bottom. Shows all 40 question numbers. Forward and back arrows move between questions. In Writing it switches between the two tasks. | `[official]` V32, V43 |
| Flag for review | A "Review" control (lower left) marks a question; its number changes from a square to a circle. | `[official]` V32; flagging confirmed V43 |
| Highlighting | Select text, right-click, choose Highlight. Works on questions as well as passages. | `[official]` V32, V25, V43 |
| Notes | Select text, right-click to attach an on-screen note. Notes are available in Listening, Reading and Writing. | `[official]` V32, V25, V12, V43 |
| Scrolling | A scroll bar moves through long passages and the full Task 1 visual. | `[official]` V43 |
| Reading layout | Split screen: passage on the left, questions on the right. | `[official]` V32 |
| Answer inputs | Typed gaps, radio buttons, tick boxes, and drag-and-drop for matching tasks. Tab moves between gaps. * | `[unverified]` (stable). No page read describes the input widgets (tried V31, V32, V43, V54, IDP's familiarisation-test page and its "truths and myths" and "7 benefits" articles). |
| Writing editor | Task on the left, answer box on the right. Word count shown at the lower left. Candidates may start with either task and move between them. Copy and paste works: IDP says candidates can copy and paste from the text in Reading and Writing, and can copy and paste to move text within a typed answer. No spell-check and no autocorrect. | Layout, word count, task order `[official]` V32, V43, V54; copy and paste `[official]` V52, V54; no spell-check or autocorrect `[official]` V54 (grammar check is not mentioned, but the access-arrangements rules ban it even for word-processor users, V8) |
| Listening audio | Through headphones supplied by the centre (own headphones are not allowed). On-screen volume control, adjustable at any time. No pause or replay. Sound check before the test. * (sound check not confirmed: not stated on V31, V32, V43, IDP Canada's computer-delivered FAQ or IDP's Listening pages) | `[official]` V32, V31, V43 |
| Listening check time | 2 minutes at the end to review typed answers. No transfer time. | `[official]` V32 (2-minute figure single-sourced) |
| Display settings | Font size and background colour (contrast) can be changed from a Settings button (upper right). | `[official]` V32, V31, V43 |
| Scratch paper | The centre provides pen and paper, or candidates write on the login-details sheet handed out at the start. Own paper is not allowed. | `[official]` V31, V24 |
| Help | A Help button explains question types and how the test works. Whether it stops the clock was not confirmed (assume it does not). * | `[official]` V31, V32 for the button |
| Auto-save | Answers save automatically. When time ends the section closes automatically. | `[official]` V32, V43 |
| Toilet breaks | Not allowed during Listening. During Reading and Writing the candidate raises a hand, and the timer keeps running while they are out. | `[official]` V43 |

### 8. IELTS Online

All points below are `[official]` V4, V16, V33 unless tagged otherwise.

- Still offered in late 2026. IDP says it is available in over 60 countries and territories; ielts.org says "some countries", with more being added.
- Academic only. No General Training version.
- Not accepted for immigration, and not accepted by governments or organisations for professional registration. Educational institutions decide individually. The Test Report Form states that the test was taken online.
- Australia's Department of Home Affairs lists IELTS Online among at-home tests it does not accept. `[official]` V37
- The UK accepts only tests taken in person at an approved centre for visa purposes. `[official]` V14
- New Zealand requires the test to be taken in person. Immigration New Zealand's own pages say the test must be sat in person at a test centre and that tests taken remotely, such as "at home" tests, are not acceptable. `[official]` V55 (confirmed at the end of pass 3; was `[secondary]`). ielts.org and IDP give the same general rule for visa and immigration purposes. `[official]` V16, V33
- Minimum age: 18.
- Taken at home or another private, well-lit space, on a Windows or macOS laptop or desktop with one screen, a webcam, a microphone and speakers. Headphones are not allowed. A phone or tablet is needed for the room scan, then put away.
- Runs on the Inspera Exam Portal with human and AI proctoring.
- Same content, format, timing and marking as IELTS Academic on computer.
- Speaking is by video call with a live examiner, usually before the written sections (IDP: at least a day before). IDP runs Speaking sessions Monday to Friday and written sessions Tuesday to Saturday, and gives the written test as 2.5 hours.
- No pen-and-paper notes; on-screen notes only.
- One 5-minute toilet break is allowed, and only between sections (for example between the end of Listening and the start of Reading), after raising a hand for the proctor.
- Lost connection time is added back.
- Results in 6-8 days (IDP: typically within 6). Electronic Test Report Form only; no paper copy.
- Bookable up to 48 hours before the test (IDP). Cancellable up to 72 hours before.
- Not eligible for One Skill Retake. Access arrangements are not offered for IELTS Online (IDP).
- Enquiry on Results works the same way as for test-centre tests.

Correction from pass 1: the results time was given as "about 3-6 days". The official figure is 6-8 days.

### 9. One Skill Retake (OSR)

| Rule | Detail | Tag |
|---|---|---|
| What it is | Resit one section (Listening, Reading, Writing or Speaking) instead of the whole test. Available for Academic and General Training. | `[official]` V5 |
| Limit | One skill, once per original full test | `[official]` V5, V29 |
| Window | Must be booked **and sat** within 60 days of the original test date (IDP: "60 calendar days") | `[official]` V5, V6, V29, V58 |
| Eligibility | Original full test must have been IELTS on computer, at a centre that offers OSR. IELTS Online is not eligible. | `[official]` V5, V6, V33 |
| Writing mode | Must match the original (typed, or Writing on Paper) | `[official]` V1, V2 |
| Where to book | Any eligible centre of the **same test partner** as the original test (IDP result: IDP centre). A different centre is allowed. If the retake is in a different country, check that the receiving organisation accepts that. Use the same passport as for the original test. | `[official]` V29 (IDP) |
| Availability | "Widely available"; ielts.org gave "selected test centres in more than 110 countries" on 12 December 2023, and its webinar transcript repeats over 110. IDP: more than 2,000 organisations accept it. Availability is per centre. **United States: probably not offered, but no page says so.** The IELTS USA pages on ielts.org link to the general One Skill Retake page but never say whether US centres offer it, and the US terms and conditions do not mention it. ielts.org's test-centre finder has a "One Skill Retake" filter: on 27 November 2026 it returned 0 of the 27 US centres, against 53 of 152 in Canada and 48 of 61 in the UK. The finder under-reports, though (it flags only 4 of 19 Australian centres, where IDP says OSR is available across the country), so this is an indication, not proof. | `[official]` V5, V6, V48, V46; US: finder result `[official]` V56, the rule itself `[unverified]` (also tried ielts.org/ielts-usa, its terms page, IDP's US page and the IDP USA OSR URL, which returns 404) |
| Format | Same format and timing as that section in a full test | `[official]` V5 |
| Result | A new Test Report Form, with a new TRF number, showing the retaken score (marked as a retake), the three original scores and a recalculated overall band. Both forms stay valid and the candidate chooses which to use. | `[official]` V5, V6 |
| Validity clock | The date on the new form is the date of the **original** four-skill test, so the two-year validity runs from the original test, not from the retake. | `[official]` V6 |
| Results time | 3-5 days | `[official]` V5 |
| Re-mark first? | IDP's pages disagree, and pass 3 found a third version. IDP global: an Enquiry on Results on the original test must be lodged within **two weeks** of the test date (for Listening, Reading and Writing), and its outcome received before registering for OSR. IDP Canada: same rule but **six weeks**. IDP Australia: an enquiry can be made on the original test **even after** an OSR is booked, and any change shows on both Test Report Forms. ielts.org is silent. Guidance for the app (the reviewer's inference, not sourced): quote the six-week enquiry deadline and the 60-day OSR window, and tell learners to ask their test centre which has to come first. | `[official]` V29, V47 (three conflicting IDP pages; not resolvable from official sources) |
| Fee | Lower than a full test. Canada: CAD 199-229 before tax against roughly CAD 326-365 for the full test, so about 55-70% (one IDP Canada article says CAD 199-299). Australia: AUD 320 against AUD 505, about 63%. The fee is the same whichever skill is retaken. Other markets not checked. | Canada `[official]` V29; Australia `[official]` V47, V40; rest `[unverified]` (volatile) |

Correction from pass 1: the brief said the official page required the retake only to be *booked* within 60 days, and that the retake had to be in the *same country*. Both were wrong. ielts.org requires it to be sat within 60 days, and IDP allows a different centre as long as it belongs to the same test partner. The "50+ countries" figure was also out of date.

**Acceptance (all volatile: always check the organisation's own page)**

| Body | Position | Tag |
|---|---|---|
| Australia, Department of Home Affairs | Accepts IELTS Academic and General Training "including One Skill Retake", taken at a secure test centre. IDP adds: for all visa subclasses. | `[official]` V37, V29 |
| New Zealand, Immigration NZ | **Accepted.** INZ's own English language pages for skilled residence visas and the Accredited Employer Work Visa list "One Skill Retake (OSR)" for IELTS among the approved tests, next to IELTS General Training and Academic. ielts.org had announced INZ's approval on 12 December 2023. | `[official]` V55 (INZ, read at the end of pass 3), V48, V6 |
| UK, UKVI | ielts.org announced UKVI's approval of OSR for SELT purposes on 24 October 2023. It applies to IELTS for UKVI Academic and General Training on computer "in selected locations". GOV.UK says a failed component may sometimes be re-sat, subject to the provider's terms. Reports that this excludes tests taken in the UK or USA were not found on any official page. | `[official]` V5, V38, V48; exclusions `[unverified]` (tried ielts.org OSR and UKVI pages, IDP OSR and UKVI pages, GOV.UK SELT guidance) |
| Canada, IRCC (Express Entry) | **Not accepted.** IDP states that IRCC "does not accept IELTS One Skill Retake for Express Entry", and IDP Canada says OSR "is expected to be available for Canadian Immigration in the future". These are IDP's statements (the first is in an IDP article dated 3 November 2026); canada.ca could not be opened in any pass. | `[official]` V46 (IDP); `[unverified]` on canada.ca itself |
| Universities | Mixed; check each one. IDP claims all Australian and New Zealand universities accept it. | `[official]` V29 (IDP claim) |
| UK Nursing and Midwifery Council | Reported as not accepting OSR | `[secondary]` S9-S13; `[unverified]` (the NMC site is outside this session's reachable hosts; IDP says only that "certain healthcare regulators" accept OSR) |

### 10. IELTS for UKVI and IELTS Life Skills

**IELTS for UKVI (Academic or General Training)**

- A Secure English Language Test. "IELTS SELT Consortium" is on the Home Office list of approved providers both inside and outside the UK (GOV.UK page last updated 23 November 2026). The approved test names are "IELTS for UKVI" and "IELTS Life Skills". `[official]` V38
- On 26 March 2026 ielts.org reported that UKVI had extended its agreement to keep IELTS as an approved SELT supplier, and that IELTS for UKVI is available in over 115 countries. Nine days earlier (17 March 2026) the IELTS partners announced they would not bid for the Home Office English Language Test (HOELT), the planned "fully remote" replacement, while committing to support any transition. So IELTS for UKVI continues for now, but it will not be the replacement test. `[official]` V49
- Must be taken in person at an official IELTS for UKVI centre. `[official]` V14
- Content, format, difficulty and scoring are the same as standard IELTS; the differences are extra security steps and a Test Report Form that carries a UKVI number. `[official]` V34, V38
- Delivered only on computer. Writing on Paper is not offered. `[official]` V1, V2
- Results in 1-5 days. `[official]` V11
- Costs somewhat more than standard IELTS (IDP global indicative figures: about USD 270 against about USD 245). `[official]` V31 (volatile)
- Not every UK-bound learner needs it. For a Student visa at degree level or above, ielts.org lists "IELTS or IELTS for UKVI". Work, family and settlement routes need a SELT. `[official]` V14
- SELT results are valid for 2 years. `[official]` V38
- Since 29 August 2024 the UKVI Test Report Form shows a CEFR level for each skill, not only overall. `[official]` V41

**Band needed in every component, by CEFR level** `[official]` V14

| CEFR level required | IELTS for UKVI band in each of the four skills |
|---|---|
| B1 (four skills) | 4.0 |
| B2 | 5.5 |
| C1 | 7.0 |

- From 8 January 2026 new Skilled Worker, Scale-up and High Potential Individual applicants need B2 (5.5 in each skill). People already on the route before that date and only extending stay at B1. ielts.org lists Health and Care Worker the same way. `[official]` V14, V39

**IELTS for UKVI Life Skills** `[official]` V15, V34 unless tagged

| Level | CEFR | Length | Typical UK use |
|---|---|---|---|
| A1 | A1 | 16-18 min (not more than 18) | Family visa (first application) |
| A2 | A2 | Up to 20 min | Family visa extension. **Offered only in the UK.** |
| B1 | B1 | Up to 22 min | Settlement (indefinite leave to remain) and citizenship |

Length: now confirmed level by level. The official sample tests on ielts.org carry the examiner's limit: "should not exceed" 18 minutes (A1), 20 minutes (A2) and 22 minutes (B1). IDP's level pages give 16-18 minutes for A1 and 22 minutes for B1. `[official]` V50. One conflict: IDP's A2 page also says "16 to 18-minute test", which looks copied from its A1 page; the official A2 sample test says 20, and IDP's own Life Skills overview under IELTS for UKVI gives "16 - 18 minutes" for A1, "around 20 minutes" for A2 and "around 22 minutes" for B1 (V57). So the A2 page is the outlier: use 20 minutes for A2. ielts.org's general page says "around 20 minutes" and IDP's other overview says 16-22 minutes. `[official]` V15, V34, V57

Each test has two phases with timed sub-parts (for A1: about 4-5 minutes of introductions, 5 minutes of paired question-and-answer with 1.5 minutes to prepare, a 4-minute listening task, then a 3-4 minute discussion). `[official]` V50

- Tests speaking and listening only. No reading or writing.
- Taken with one examiner and one other candidate. The other candidate's performance does not affect the result.
- Result is Pass or Fail. No band score.
- Results in up to 9 days. `[official]` V10, V11. (Pass 1 said about 7 days.)
- A candidate who passes should not sit the same level again for two years. `[unverified]` (stable). Not found in pass 3 either: tried the ielts.org Life Skills pages, sample tests and UKVI cancellation policy, the IDP Life Skills pages (overview, A1, A2, B1, scores, the "lifeskills" page under IELTS for UKVI and the "pursuing your UK dream" article), IDP Hong Kong's UKVI registration article, the Cambridge UKVI page and the GOV.UK SELT guidance. The British Council, the likely source, was unreachable. Do not show this rule in the app until it is confirmed.
- Delivery: Life Skills is a face-to-face speaking-and-listening test, so the end of paper IELTS does not change it; IDP Singapore and Indonesia describe it as continuing "on paper". `[official]` V24, V45
- Local variation exists: IDP Hong Kong tells candidates that Life Skills results are released 7 calendar days after the test. `[official]` (IDP Hong Kong registration article, listed with V52)

### 11. Results, Test Report Form and re-marks

**Results**

- Computer: 1-5 days, usually 1-2. `[official]` V4, V10, V11
- Writing on Paper: within 5 days per ielts.org and IDP Canada; "1-5 days" in the partners' 2026 Guide for Test Takers. `[official]` V2, V26, V42. Pass 1 noted a British Council page showing 13 days (the old paper figure); that page could not be opened in pass 2 or pass 3. `[unverified]`. Because the jointly issued 2026 guide gives 1-5 days, treat any 13-day figure as stale.
- IDP Canada advertises results "typically in 24-48 hours" for IELTS on computer. `[official]` V44 (volatile)
- Results are released online first: by emailed link (British Council), in the IDP account (IDP), or in the IELTS USA account. `[official]` V11

**Test Report Form (TRF)**

- Recommended validity is two years from the test date. The receiving organisation has the final say. `[official]` V9
- Shows the overall band and the four section bands. `[official]` V9. A CEFR level is also shown: IDP's eTRF guide lists it among the contents of a standard form, together with the candidate's photograph, the test date and location, the test type and a unique TRF number used for verification. `[official]` V53 (confirmed at the end of pass 3; was `[unverified]`). UKVI forms showed a CEFR level for the overall band only before 29 August 2024 and now show one per skill (V41, and the matching ielts.org notice dated 28 August 2024).
- If a test centre has closed, extra Test Report Forms can be requested from IELTS for up to two years from the test date, for a fee. `[official]` V11
- Paper TRF or electronic TRF (eTRF), depending on country. IELTS Online and, in Canada and Australia, Writing on Paper results are issued as eTRFs. `[official]` V11, V16, V26, V27
- Sharing: postal delivery to up to five organisations is free, with a fee for more. Electronic delivery through the IELTS Results Service is unlimited. `[official]` V11
- The TRF does not show whether Writing was typed or handwritten. `[official]` V2
- **New in 2026:** from 15 July 2026 all TRFs (paper and digital) carry the Ofqual logo and the Ofqual qualification title. Older forms stay valid. Anyone with a TRF issued between June 2024 and 14 July 2026 can ask for a free reissue in the new design; a reissue does not reset the validity period. `[official]` V18

**Overall band rounding** `[official]` V9

- Average the four section bands.
- An average ending in .25 rounds up to the next half band. An average ending in .75 rounds up to the next whole band.
- Official examples: 6.5, 6.5, 5.0, 7.0 averages 6.25 and reports as 6.5. 4.0, 3.5, 4.0, 4.0 averages 3.875 and reports as 4.0. 6.5, 6.5, 5.5, 6.0 averages 6.125 and reports as 6.0.

**Enquiry on Results (re-mark)**

- Apply through the test centre within 6 weeks of the test date on the TRF. `[official]` V30, V36
- The candidate chooses the whole test or any one or more sections. IDP charges the same fee however many sections are chosen. `[official]` V30
- The fee is refunded in full if the band score changes. `[official]` V7, V30
- Senior examiners or markers do the re-mark. `[official]` V7. IDP adds that each senior examiner re-marks only one section, which is why several sections can be re-marked in parallel. `[official]` V30. That they have not seen the original marks is `[unverified]` (stable); not stated on the ielts.org, IDP or Cambridge pages read (tried ielts.org cancellations and improving-your-results pages, IDP's request-a-remark page and both of its "Enquiry on Results vs One Skill Retake" articles, and Cambridge's help page).
- The outcome can arrive the same day and takes up to 21 days. `[official]` V7, V30
- Can a score go down? IDP says the score after a re-mark "either stays the same or is higher". `[official]` V30 (IDP only; safe to say a re-mark is not expected to lower a score, but link to the provider).
- After an enquiry, a formal appeal is possible through the test centre within 21 days of the decision. `[official]` V36
- Writing and Speaking are the sections where a change is realistic, because they are examiner-marked. (Researcher's reasoning, not sourced.)

**2025 score corrections (context for learners with older results)** `[official]` V19

- IELTS found an error that gave some test takers wrong results for tests between 24 August 2023 and 4 September 2025.
- Of about 7.79 million test instances in that period, 63,216 had a change at section or overall level (under 1%). 21,717 changed at overall level: 20,602 upward and 1,115 downward, almost all by half a band.
- Affected test takers were emailed, given corrected results and offered a refund or a free resit. Anyone not contacted was not affected.
- Ofqual, the regulator for IELTS qualifications, took enforcement action; IELTS published its statement on 11 June 2026.

### 12. Booking, ID, test-day rules and retakes

**Booking**

- Book through the British Council or IDP (or IELTS USA in the United States). All run the same test. `[official]` V11
- Computer-delivered tests run up to 7 days a week, often several sessions a day, and can be booked close to the date. `[official]` V25 (volatile)
- IELTS is recommended for candidates aged 16 and over. `[official]` but local: IDP Hong Kong's UKVI registration article says "IELTS is suitable for candidates aged 16 or above", and asks candidates under 18 for a parent-signed Child Protection Consent Form (V52). Pass 3 first missed this line on a page it had read. No global page states the rule: not on ielts.org (booking, about, test-day and Guide for Test Takers), IDP global (test day, what to bring, community FAQ) or Cambridge (IELTS overview and help); the British Council, where this wording is usually seen, was unreachable. Present it as a recommendation, not an age limit. IELTS Online requires 18+. `[official]` V16
- The UK Home Office expects a SELT to be available within 28 days of booking. `[official]` V38

**ID**

- Bring the same passport or national identity card that was used at booking. The wrong ID, or none, means no test. `[official]` V17, V31
- For UKVI tests the document must be current, original and carry a photo. Photocopies are refused. `[official]` V38
- ID is checked again before and during the Speaking test. `[official]` V31
- For a One Skill Retake, use the same passport or ID as for the original test, and it must still be valid on the retake day. `[official]` V29, V47
- Local rules can be stricter. IDP Canada accepts only an original, current passport that stays valid for at least 7 days after the test date. `[official]` V52
- The booking details must match the ID document; for UKVI tests a changed surname must be changed on the passport first. `[official]` V38
- A photograph is taken at the test centre on the day (candidates do not bring passport photos); for UKVI tests IDP notes that this photo appears on the Test Report Form. `[official]` V52. ielts.org lists "biometric registration of test takers" among its security measures. `[official]` V52. A finger scan is named only on IDP Hong Kong's UKVI registration article, which lists photo, finger scan and CCTV recording as test-day steps (V52). `[official]` but local, on a page that still carries paper-era content; pass 3 first missed it. Do not present the finger scan as universal.

**In the test room**

- Arrive early. Late arrivals may not be allowed into the test room. `[official]` V17 (IELTS Online), V43 (test centres). IDP: a candidate who is late for a proven serious reason may be offered the next available date. `[official]` V31, V52. Refund terms for lateness `[unverified]`
- All personal belongings stay outside. Phones and other electronics are switched off; keeping one leads to disqualification. Watches are not allowed (there is a wall clock or on-screen clock); IDP also names smart glasses. `[official]` V17, V31, V43
- No food. Water is allowed in a clear bottle (IDP: at some centres, so check the test-day instructions). `[official]` V17, V43
- There are no scheduled breaks during Listening, Reading and Writing. `[official]` V17, V43. A toilet break costs test time: IDP says no toilet break is allowed during Listening, and during Reading and Writing the timer keeps running while the candidate is out. `[official]` V43
- Pen and paper for notes are supplied by the centre. `[official]` V31
- Malpractice can lead to a cancelled result and a ban of up to five years. `[official]` V36

**Retaking**

- A candidate can book again as soon as they feel ready. `[official]` V7
- One Skill Retake is the cheaper route when only one band is short (see section 9).

**Cancelling or transferring** (volatile; varies by provider and country)

- Standard IELTS: ielts.org now says only that cancellation is possible at any time before the test and that refund terms depend on timing and the local centre. IDP says the same. `[official]` V7. The old "five weeks' notice, refund less 25%" baseline quoted in pass 1 is **not** on the current official pages and should not be shown. `[unverified]` (legacy)
- Illness: IDP accepts a medical certificate within 5 days of the test date for a refund less an administration cost. A no-show loses the full fee. `[official]` (IDP reschedule page, listed with V31)
- IELTS for UKVI and Life Skills have a published schedule: more than 14 days before, 75% refund; 14 days to more than 2 days before, 50%; within 2 days, 25%; on or after the day, none. Transfers are free of the cancellation scale only if requested more than 14 days ahead, once per booking, to a date within three months, with an administration fee of up to 25%. `[official]` V20
- IELTS Online: cancellable up to 72 hours before the test. `[official]` V16
- Tests in the United States have their own terms. `[official]` V7

### 13. Fees

Pass 2 confirmed a handful of figures from IDP pages (marked). Everything else is still the pass 1 estimate from background knowledge. Fees rise most years and differ between providers and cities. Do not show any of these as exact prices.

| Market | Academic / GT (approx.) | Status |
|---|---|---|
| United Kingdom | GBP 210-260. UKVI version a little more. Life Skills about GBP 150-175. | `[unverified]` |
| United States | USD 245-340 (commonly about 280-310) | `[unverified]` |
| Canada | About CAD 326-365 plus tax (two IDP Canada pages give "about $326 + HST" and "$335-$365 plus taxes"). One Skill Retake CAD 199-229 before tax. | `[official]` V26, V29 (pass 1 said CAD 320-360) |
| Australia | AUD 505 at IDP, slightly higher in some locations. One Skill Retake about AUD 300-330. | Full fee `[official]` V40; OSR `[unverified]` |
| Singapore | SGD 454. IELTS for UKVI SGD 489. | `[official]` V24 (added in pass 2) |
| New Zealand | NZD 420-480 | `[unverified]` |
| India | INR 18,000-20,000 | `[unverified]` |
| Mainland China | About RMB 2,170 (UKVI about RMB 2,220) | `[unverified]` |
| Pakistan | PKR 60,000-72,000 | `[unverified]` |
| Nigeria | NGN 260,000-300,000 or more | `[unverified]` |
| UAE | AED 1,250-1,400 | `[unverified]` |

Other confirmed points: Academic and General Training cost the same; IELTS on computer and Writing on Paper cost the same; IDP's global page quotes about USD 245 (UKVI about USD 270) as an indicative figure; access arrangements are free of charge. `[official]` V26, V31, V40. Rule of thumb: about USD 200-340 equivalent worldwide. `[unverified]` (volatile). A 2026 country-by-country fee list exists on a coaching site (S22) but was not read.

### 14. Special arrangements and accessibility

`[official]` V8 unless tagged.

- Contact the test centre at least 6 weeks before the test. Some requests (own headphones or amplification) need 2 weeks. IDP says the notice needed varies with the modification. Pass 1's "about three months for Braille" is older guidance and was not found on the current global pages. `[unverified]` as a global rule. One local official page still asks for any special-arrangements request at least 3 months before the test (IDP Hong Kong's UKVI registration article, V52).
- Centres may ask for supporting evidence such as a medical certificate. For a specific learning difficulty, a report prepared at age 13 or older and based on recognised tests is required.
- Covers temporary and long-term conditions, including a broken arm, long-term illness, ADHD, neurodivergence and feeding an infant.
- Arrangements that centres can provide:
  - Extra time, normally 25%, more in severe cases, and supervised breaks. With 100% extra time the test may be split over two days.
  - Braille papers (contracted or uncontracted, SEB or UEB) and modified large-print papers.
  - Own assistive technology by agreement: magnifiers, screen magnification, screen reader, refreshable Braille display. Screen readers and human readers are **not** allowed for candidates whose arrangement is for a specific learning difficulty.
  - A lip-reading (hearing-impaired) Listening version read aloud twice by the supervisor, an extra-time Listening version with pauses, hearing aids, or amplification equipment.
  - A scribe or a reader; a copier (transcriber) for illegible handwriting.
  - A word processor for answers, with spell-check, grammar check and thesaurus off. Voice recognition is not allowed.
  - A separate room where equipment requires it.
  - Extra time or adapted task cards (enlarged print, Braille, electronic) for the Speaking test. Signing is not allowed.
- Exemption from one or two sections is possible if applied for before the test. The missing score is calculated from the other sections, and the Test Report Form carries a statement saying so.
- Marking standards are not lowered. Spelling and grammar errors still lose marks.
- Arrangements are free of charge. `[official]` V40
- Not available for IELTS Online. `[official]` V33
- One Skill Retake is available to test takers with access arrangements. `[official]` V1

### 15. Changes in 2024-2026

| When | Change | Tag |
|---|---|---|
| Late 2022 to 2023 (context) | One Skill Retake was first offered in Australia: an ielts.org update dated 30 November 2022 says it was "already available in limited cities in Australia", with a global roll-out to follow. It rolled out worldwide during 2023. | `[official]` V48, V7 |
| 2024-2026 | One Skill Retake expanded to over 110 countries; UKVI accepts it for computer tests in selected locations | `[official]` V5, V6 |
| 29 August 2024 | IELTS for UKVI Test Report Forms began showing a CEFR level per skill | `[official]` V41 |
| 8 November 2024 (context) | Canada closed the Student Direct Stream, which had relied on IELTS scores | `[unverified]` (canada.ca unreachable; matches the reviewer's recollection) |
| 7 August 2025 (context) | Australia changed its approved English tests and score settings. IELTS Academic and General Training, including One Skill Retake, remain accepted. Competent English is IELTS 6 in each skill. Tests taken up to 6 August 2025 can still be used until 6 August 2028, depending on the visa. | `[official]` V37 |
| November 2025 | IELTS disclosed a results error covering 24 August 2023 to 4 September 2025; under 1% of results changed; corrected results, refunds and resits offered | `[official]` V19 |
| November 2025 | Field trial of Writing on Paper against the paper test | `[official]` V3 |
| 8 January 2026 (context) | UK raised the English level for new Skilled Worker, Scale-up and High Potential Individual applicants from B1 to B2 | `[official]` V14, V39 |
| 15 January 2025 to 1 February 2026 | Early paper exits before the global announcement: Mauritius (after 15 January 2025), Bangladesh (after 31 January 2026), Cambodia and Taiwan (from 1 February 2026) | `[official]` V45 |
| 5 March 2026 | Partners announced the end of paper-based IELTS | `[official]` V1 |
| 21-22 March 2026 | All IELTS tests on computer in the UAE (21st) and Thailand (22nd). IELTS for UKVI reported computer-only from 22 March. | `[official]` V22, V23; UKVI date `[secondary]` |
| 7 May 2026 | Last IELTS on Paper date in Canada | `[official]` V44, V26 |
| 11 June 2026 | IELTS statement on Ofqual enforcement action over the results error; Test Report Form redesign announced | `[official]` V18, V19 |
| 27-28 June 2026 | Paper ended in Nepal (no paper after the 27th) and in Australia, New Zealand and Singapore (computer only from the 28th); blogs give 27 June for most other markets | `[official]` V45, V24, V25; "most markets" `[secondary]` |
| 1 July 2026 | Writing on Paper hybrid available in selected countries | `[official]` V28 |
| 15 July 2026 | New Test Report Form design with Ofqual logo and qualification title | `[official]` V18 |
| 22 August 2026 | Last paper test in India | `[secondary]` |
| 1 September 2026 | Regular paper sittings end in mainland China | `[secondary]` |
| 29 September / 7 October 2026 | Writing on Paper bookable in Australia (IDP) | `[official]` V27 |

**Test content:** the official format pages read in pass 2 show the same section timings, task counts, question types, marking criteria and band scale as in previous years, and the March 2026 announcement states that the skills assessed and the test construct did not change. `[official]` V1, V12, V13. Several 2026 blog posts exist specifically to debunk rumours of content changes. `[secondary]` S2, S8, S13, S16.

---

## Implications for the app

**Test simulation**

1. **Make computer-delivered the only default mock mode.** Listening mocks end with a 2-minute check, not a 10-minute transfer. Reading is a strict 60 minutes.
2. **Mirror the real interface** so practice transfers: split-screen Reading, bottom navigation bar with per-question status, flag for review, highlight and notes on text selection, countdown that flashes at 10 and 5 minutes, text-size and background-colour settings.
3. **Writing editor:** plain `<textarea>` with live word count, `spellcheck="false"`, `autocorrect="off"`, `autocapitalize="off"`. Allow copy and paste inside the box. Show soft warnings under 150 and 250 words. Show the 20/40-minute split as a guide, not a lock. Let the learner start with either task.
4. **Listening player in mock mode:** no pause, no seek, no replay, plus a sound check first. Offer a separate "study mode" with replay and transcript. Part 3 audio should be written for two main speakers.
5. **Add a "Writing on Paper" practice mode:** task on screen, timer running, printable lined answer sheet, tips on estimating handwritten word count, optional photo of the page for self-review. Label it "selected test centres only; not for UKVI".
6. **Retire paper mode.** Keep one short "Paper IELTS ended in 2026" explainer for learners using older books that mention the 10-minute transfer.
7. **Speaking simulator:** three parts with real timings; Part 2 gets a 60-second preparation countdown and a 2-minute cap. Record with `MediaRecorder` for offline playback. Offer a "video-call examiner" layout as a variant.
8. **Accessibility:** practice timers should support extra-time multipliers (25%, 50%, 100%) so learners with approved arrangements can rehearse realistically.

**Guide content and tools**

9. **"Which IELTS do I need?" wizard:** Academic vs GT; standard vs UKVI vs Life Skills; with or without Writing on Paper; Online (18+, study only). Every outcome ends with "confirm with the organisation you are applying to".
10. **Calculators:** overall band (with the .25 / .75 rounding and the three official worked examples as unit tests), One Skill Retake deadline (retake must be **sat** by test date + 60 days), re-mark deadline (test date + 6 weeks), result expiry (test date + 2 years; for a One Skill Retake form, count from the **original** test date).
11. **One Skill Retake advisor:** inputs are four bands, target bands, country and purpose. Output says whether OSR could close the gap, and warns that acceptance must be checked. Show Canada Express Entry and United States availability as "reported restrictions, confirm at source", not as settled facts.
12. **Test-day checklist** and a "what the screen looks like" interactive tour.
13. **Raw-score estimator:** use only the published anchor points (section 1 table) and label anything in between as an estimate.

**Data and engineering**

14. **Store facts as data, not prose.** Each fact needs `value`, `sourceUrl`, `lastVerified`, `confidence` and optional `region`. Render a "last checked" date beside volatile facts. The Verification log below can seed this.
15. **Mark volatile facts in the UI:** fees, OSR and Writing on Paper availability, results times, acceptance by immigration bodies. Show "check with your test centre" and a link.
16. **Do not ship fee figures** until verified. Use ranges labelled "approximate" or link out.
17. **Ship facts in the offline bundle**, and fetch a small versioned `facts.json` when online so corrections do not need an app release.
18. **Legal:** all practice content is original. Add a "not affiliated with or endorsed by the IELTS partners" notice. Do not copy official band descriptors or sample questions.

---

## Open questions / uncertainty

Resolved in pass 2 (kept here for traceability): Writing on Paper results time (5 days is official); IELTS Online status, scope and results time; One Skill Retake window, validity clock and UKVI position; computer results time; Enquiry on Results deadline, turnaround and refund rule; interface timer alerts and settings; whether UAE and Thailand dates covered all tests.

Still open:

1. **British Council wording.** No British Council page could be opened in any pass. Their Speaking-scheduling rule, cancellation terms, Life Skills resit rule and the Writing on Paper booking page (reported to show 13 days) are unchecked.
2. **Canada (IRCC).** canada.ca was unreachable in every pass. Unconfirmed at source: that Express Entry refuses One Skill Retake; the Student Direct Stream closure date; IRCC's own wording on Writing on Paper. IDP Canada confirms General Training only for Express Entry and says Writing on Paper is IRCC-approved.
3. **New Zealand (INZ).** Resolved at the end of pass 3: INZ's own pages require an in-person test at a test centre, refuse at-home tests, accept One Skill Retake and want results no more than 2 years old (V55). They say nothing about the Writing mode.
4. **Paper end dates** for India (22 August), mainland China (1 September), "most countries" (27 June) and the UKVI computer-only date (22 March) come from blogs only. Is any paper sitting still running anywhere in November 2026? (The only official paper offer still described is IELTS USA's, for access arrangements, plus Life Skills in some markets.)
5. **Writing on Paper country list.** Confirmed live in Canada, Australia, Thailand and the United States (centre finder). No global list.
6. **One Skill Retake:** whether it is offered in the United States (ielts.org's centre finder lists no US centre for it, but the finder is incomplete); the NMC position; fees outside Canada and Australia; which IDP page is right about the enquiry deadline before a retake (two weeks vs six weeks vs "even after booking").
7. **Fees:** only Canada, Australia and Singapore have a checked figure.
8. **Section order on computer:** IDP says Listening, Reading, Writing in that order with Speaking before or after. Whether the British Council ever varies the order was not checked.
9. **Interface details:** the tool set is confirmed for 2026 (V43) and so is the absence of spell-check and autocorrect (V54). Still resting on the 2021 IDP article alone: the flashing timer, the Hide button and the exact screen positions. Unconfirmed anywhere: drag-and-drop, Tab navigation, the sound check, and whether Help pauses the clock.
10. **Life Skills:** per-level minutes are resolved (18 / 20 / 22 maximum). The two-year no-resit rule is still unconfirmed.
11. **Minimum age:** the "16 or above" recommendation appears only on IDP Hong Kong's UKVI registration article (V52), not on any global page.
12. **UK policy:** the Home Office has been planning a replacement English test service. As of 23 November 2026 GOV.UK still lists the IELTS SELT Consortium as an approved provider. If the replacement launches, IELTS for UKVI and Life Skills guidance could change.
13. **Access arrangements:** lead time for Braille and other modified papers (six weeks minimum is official; anything longer is unconfirmed).

---

## Sources

### Pages opened and read in the verification pass (V-keys)

- V1: https://ielts.org/news-and-insights/updates-to-ielts-test-delivery (published 5 March 2026)
- V2: https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper
- V3: https://ielts.org/organisations/ielts-for-organisations/test-types/ways-to-take-ielts/updates-to-ielts-writing-test-delivery-mode
- V4: https://ielts.org/take-a-test/why-choose-ielts/ways-to-take-ielts
- V5: https://ielts.org/take-a-test/booking-your-test/one-skill-retake
- V6: https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake (includes a webinar transcript)
- V7: https://ielts.org/take-a-test/booking-your-test/cancellations-refunds-remarks-transfers and https://ielts.org/take-a-test/your-results/improving-your-results
- V8: https://ielts.org/take-a-test/booking-your-test/access-arrangements
- V9: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail
- V10: https://ielts.org/take-a-test/your-results/fast-test-results-and-sharing
- V11: https://ielts.org/take-a-test/your-results/getting-and-sharing-your-results
- V12: https://ielts.org/take-a-test/test-types/ielts-academic-test and its four format pages: .../ielts-academic-format-listening , -reading , -writing , -speaking
- V13: https://ielts.org/take-a-test/test-types/ielts-general-training-test and its format pages: .../ielts-general-training-format-listening , -reading , -writing
- V14: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration
- V15: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration/ielts-life-skills-test and .../ielts-life-skills-test/life-skills-test-format-in-detail
- V16: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-online
- V17: https://ielts.org/take-a-test/preparation-resources/on-test-day
- V18: https://ielts.org/news-and-insights/changes-to-test-report-forms (published 11 June 2026)
- V19: https://ielts.org/news-and-insights/ofqual-enforcement-action-marking-incident-ielts-statement (published 11 June 2026) and https://ielts.org/take-a-test/your-results/adjustments
- V20: https://ielts.org/take-a-test/why-choose-ielts/what-can-ielts-do-for-you/united-kingdom/ukvi-cancellations-and-transfers
- V21: https://ielts.idp.com/about/news-and-articles/article-updates-to-ielts-test-delivery
- V22: https://ielts.idp.com/uae/about/news-and-articles/article-updates-to-ielts-test-delivery
- V23: https://ielts.idp.com/thailand/test-dates
- V24: https://ielts.idp.com/singapore/about/which-test-do-i-take/paper-based-ielts
- V25: https://ielts.com.au/australia/about/news-and-articles/article-updates-to-ielts-test-delivery and https://ielts.com.au/australia/about/which-ielts-test/paper-based-ielts
- V26: https://ielts.idp.com/canada/about/ielts-on-computer-writing-on-paper , https://ielts.idp.com/canada/about/article-ielts-on-computer-writing-on-paper-frequently-asked-questions and https://ielts.idp.com/canada/about/which-test-do-i-take/computer-delivered-ielts
- V27: https://ielts.com.au/australia/about/ielts-writing-on-paper
- V28: https://ielts.idp.com/prepare/article-how-to-prepare-for-writing-on-paper and https://ielts.idp.com/page/ielts-on-computer-writing-on-paper
- V29: https://ielts.idp.com/about/ielts-one-skill-retake , https://ielts.idp.com/canada/learn-about-ielts/ielts-one-skill-retake and https://ielts.idp.com/prepare/article-ielts-one-skill-retake-vs-full-ielts-retake
- V30: https://ielts.idp.com/results/request-remark
- V31: https://ielts.idp.com/about/which-test-do-i-take/computer-delivered-ielts , https://ielts.idp.com/about/test-day and https://ielts.idp.com/about/test-day/reschedule-cancel-ielts
- V32: https://ielts.idp.com/prepare/article-how-computer-delivered-ielts-works (dated 23 December 2021)
- V33: https://ielts.idp.com/about/ielts-online-bookings-open
- V34: https://ielts.idp.com/about/which-test-do-i-take/life-skills-ukvi and https://ielts.idp.com/results/scores/life-skills
- V35: https://ielts.idp.com/canada/about/what-is-ielts/ielts-for-canada and https://ielts.idp.com/canada/about/which-ielts-test/ielts-for-migration
- V36: https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ and https://www.cambridgeenglish.org/exams-and-tests/ielts/help/
- V37: https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language and .../english-language/competent-english (page last updated 2 February 2026)
- V38: https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt (last updated 23 November 2026)
- V39: https://www.gov.uk/skilled-worker-visa/knowledge-of-english
- V40: https://ielts.com.au/australia/about/special-requirements and https://ielts.com.au/australia/about/which-ielts-test/computer-delivered-ielts
- V41: https://ielts.idp.com/news/article-important-updates-to-ielts-test-report-forms-for-ukvi

Added in pass 3 (direct fetch, 2026-11-27):

- V42: https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-guide-for-test-takers.pdf (IELTS Guide for Test Takers, issued by the three partners; PDF created 19 August 2026, last modified 8 September 2026)
- V43: https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-wop-expect-on-test-day (IDP, published 23 September 2026)
- V44: https://ielts.idp.com/canada/about/news-and-articles/article-ielts-on-paper-discontinued-in-canada
- V45: IDP market pages on the end of paper: https://ielts.idp.com/mauritius/about/which-test-do-i-take/paper-based-ielts , https://ielts.idp.com/bangladesh/about/which-test-do-i-take/paper-based-ielts , https://ielts.idp.com/cambodia/about/which-test-do-i-take/paper-based-ielts , https://ielts.idp.com/egypt/about/news-and-articles/article-updates-to-ielts-test-delivery , https://ielts.idp.com/nepal/about/which-test-do-i-take/paper-based-ielts , https://ielts.idp.com/indonesia/about/which-test-do-i-take/paper-based-ielts , https://ielts.idp.com/taiwan/about/ielts-test-format/paper-based-ielts (about 60 other IDP country URLs were scanned; most gave no date or returned 404)
- V46: https://ielts.idp.com/about/news-and-articles/article-which-organisations-accept-ielts-one-skill-retake (published 3 November 2026) , https://ielts.idp.com/canada/about/news-and-articles/article-ielts-enquiry-on-result-vs-one-skill-retake and https://ielts.idp.com/prepare/article-ielts-enquiry-on-result-vs-one-skill-retake-difference
- V47: https://ielts.com.au/australia/about/ielts-one-skill-retake
- V48: https://ielts.org/news-and-insights/update-on-ielts-one-skill-retake (30 November 2022) , https://ielts.org/news-and-insights/united-kingdom-government-approves-ielts-one-skill-retake-for-use-with-uk-visa-applications (24 October 2023) and https://ielts.org/news-and-insights/new-zealands-immigration-authority-approves-ielts-one-skill-retake (12 December 2023)
- V49: https://ielts.org/news-and-insights/uk-government-confirms-that-ielts-will-continue-to-be-accepted-for-visa-immigration-and-education-applications (26 March 2026) and https://ielts.org/news-and-insights/ielts-withdraws-from-uk-home-office-english-language-test-tender (17 March 2026)
- V50: https://ielts.org/take-a-test/preparation-resources/sample-test-questions/life-skills-sample-questions and the sample tests it links, e.g. https://ielts.org/cdn/Sample-tests/Life-Skills/ielts-life-skills-a1-speaking-and-listening-sample-a.pdf , https://ielts.org/cdn/Sample-tests/Life-Skills/ielts-life-skills-a2-speaking-and-listening-sample-a.pdf , https://ielts.org/cdn/Sample-tests/Life-Skills/ielts-life-skills-b1-speaking-and-listening-sample-a.pdf
- V51: https://ielts.org/ielts-usa and https://ielts.org/ielts-usa/ielts-usa-terms-and-conditions
- V52: IDP and ielts.org test-day and practice articles: https://ielts.idp.com/prepare/article-how-to-manage-your-time-during-the-ielts-test (Listening preparation time; Part 2 "one to two minutes") , https://ielts.idp.com/prepare/article-7-benefits-of-taking-ielts-on-computer (copy and paste) , https://ielts.idp.com/prepare/article-english-teacher-alex-does-computer-delivered-ielts , https://ielts.idp.com/about/test-day/what-to-bring (photo taken on the day) , https://ielts.idp.com/canada/about/test-day (passport valid 7 days after the test) , https://ielts.org/take-a-test/why-choose-ielts/ielts-test-security (biometric registration) , https://ielts.idp.com/prepare/article-how-to-register-ukvi (IDP Hong Kong UKVI registration: photo on the TRF, finger scan, "aged 16 or above", Life Skills results after 7 calendar days; page modified 6 October 2026 but still listing UKVI paper dates)
- V53: https://ielts.idp.com/prepare/article-ielts-etrf-everything-you-should-know (published 4 December 2025, modified 10 June 2026)
- V54: https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-writing-on-paper-key-facts-to-put-your-mind-at-ease
- V55: Immigration New Zealand: https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/english-language-requirements/ , .../english-language-requirements/english-language-requirements-for-skilled-residence-visas/ and .../english-language-requirements/english-language-requirements-for-an-accredited-employer-work-visa/
- V56: ielts.org test-centre finder, read 27 November 2026: https://ielts.org/test-centres?country=usa&city=all&expanded=false (all US centres, with test modes) and the same search with `&osr=true` for usa, can, gbr and aus
- V57: https://ielts.idp.com/about/ielts-for-ukvi/lifeskills
- V58: https://ielts.idp.com/prepare/article-how-to-book-ielts-one-skill-retake and https://ielts.idp.com/prepare/article-10-tips-improve-your-ielts-listening-band-score

### Official pages surfaced by search in pass 1 (summaries only; O-keys)

- O1: https://ielts.org/news-and-insights/updates-to-ielts-test-delivery (now V1)
- O2: https://ielts.org/organisations/ielts-for-organisations/test-types/ways-to-take-ielts/updates-to-ielts-writing-test-delivery-mode (now V3)
- O3: https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper (now V2)
- O4: https://ielts.org/take-a-test/why-choose-ielts/ways-to-take-ielts (now V4)
- O5: https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-guide-for-test-takers.pdf (not opened)
- O6: https://ielts.idp.com/about/news-and-articles/article-updates-to-ielts-test-delivery (now V21)
- O7: https://ielts.idp.com/uae/about/news-and-articles/article-updates-to-ielts-test-delivery (now V22)
- O8: https://ielts.idp.com/thailand/test-dates (now V23)
- O9: https://ielts.idp.com/singapore/about/which-test-do-i-take/paper-based-ielts (now V24)
- O10: https://ielts.com.au/australia/about/news-and-articles/article-updates-to-ielts-test-delivery and https://ielts.com.au/australia/about/which-ielts-test/paper-based-ielts (now V25)
- O11: https://ielts.idp.com/page/ielts-on-computer-writing-on-paper and https://ielts.idp.com/prepare/article-how-to-prepare-for-writing-on-paper (now V28)
- O12: https://ielts.idp.com/canada/about/ielts-on-computer-writing-on-paper and https://ielts.idp.com/canada/about/article-ielts-on-computer-writing-on-paper-frequently-asked-questions (now V26)
- O13: https://ielts.com.au/australia/about/ielts-writing-on-paper and https://ielts.com.au/australia/about/which-ielts-test/computer-delivered-ielts (now V27, V40)
- O14: https://takeielts.britishcouncil.org/book-ielts-test/computer-writing-on-paper (still not opened)
- O15: https://takeielts.britishcouncil.org/take-ielts/book/ielts-on-computer and https://takeielts.britishcouncil.org/results (still not opened)
- O16: https://takeielts.britishcouncil.org/take-ielts/prepare/test-format , https://takeielts.britishcouncil.org/prepare-test/understand-test-format , https://takeielts.britishcouncil.org/prepare-test/understand-test-format/speaking-test (still not opened)
- O17: https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ (now V36)
- O18: https://ielts.idp.com/canada/about/news-and-articles/article-ielts-test-format-explained (not opened)

### Sources still to open

- British Council: every takeielts.britishcouncil.org page above (O14-O16). Unreachable in all three passes.
- Canada: https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html and https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-requirements/language-testing.html . Unreachable in all three passes.
- India: IDP India pages now live on ieltsidpindia.com (blocked by network policy).
- New Zealand IDP pages now live on ielts.co.nz (not on the allowlist).
- UK Nursing and Midwifery Council English-language guidance (not on the allowlist).
- Done in pass 3: Immigration New Zealand (now V55) and the IELTS USA pages (now V51, V56).

### Secondary sources (coaching sites and blogs; used for confirmation and for dates only)

The pass 1 search tool summarised each result group without tying every claim to one URL, so claims are attributed to the whole group returned by that query (S1-S8, S9-S13, S14-S17, S18-S19, S19-S21), not to a single page. None of these were re-read in pass 2.

Paper ending and 2026 changes:
- S1: https://goielts.ai/en/ielts-updates/
- S2: https://prepex.ai/blog/ielts-changes-2026
- S3: https://allthingsielts.com/2025-changes/
- S4: https://bandladder.com/guides/ielts-paper-test-ending
- S5: https://www.lingopath.co/en/blog/ielts-paper-based-ending-writing-on-paper
- S6: https://ieltsbattles.com/blog/ielts-news/ielts-2026-major-changes-explained/
- S7: https://testmimic.com/guides/ielts/paper-based-ielts-discontinued
- S8: https://scorefluent.com/blog/ielts-2026-changes-questions

One Skill Retake:
- S9: https://magoosh.com/ielts/ielts-one-skill-retake/
- S10: https://luminousinternational.org/blog/ielts-one-skill-retake-acceptance/
- S11: https://ielts9.io/blog/ielts-one-skill-retake-availability-2026
- S12: https://www.ieltsbiz.com/blog/ielts-one-skill-retake
- S13: https://ieltsbiz.com/blog/ielts-changes-2026

IELTS Online and delivery:
- S14: https://www.e2language.com/blogs/ielts/the-future-of-ielts-delivery-changes-2026
- S15: https://ielts.preptical.com/about-ielts/ielts-online-at-home-2026/
- S16: https://ieltsbeacon.com/blog/ielts-2026-changes/
- S17: https://simplyielts.com/the-end-of-paper-based-ielts-in-2026/
- S18: https://www.toeflresources.com/blog/paper-delivered-ielts-will-be-eliminated-worldwide/

Market dates and fees:
- S19: https://www.ielts.international/ielts-computer-based-test
- S20: https://www.mavenconsultingservices.com/article/ielts-paper-test-ending/
- S21: https://thelanguagefair.com/ielts-paper-exam-ending-2026-everything-you-need-to-know-before-june-27/
- S22: https://ieltsbiz.com/ielts-fees (surfaced; not read)

---

## Verification log

Independent fact-check, 2026-11-27. Method: each claim was tested against the official page itself, fetched directly (no search engine was available). Verdicts: **confirmed** = the official page says the same; **corrected** = the brief was wrong or out of date and has been changed; **added** = a material fact missing from the brief; **unverified** = no official page could be reached or none states it. V-keys resolve to the URLs in "Pages opened and read in the verification pass".

| # | Claim checked | Verdict | Source |
|---|---|---|---|
| 1 | Paper-based IELTS ends "from mid-2026"; announced 5 March 2026 | confirmed (date now official, was secondary) | https://ielts.org/news-and-insights/updates-to-ielts-test-delivery |
| 2 | IELTS for UKVI is fully digital only; no Writing on Paper for UKVI | confirmed | https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper |
| 3 | Writing on Paper: tasks on screen, handwritten in pen on an answer sheet; Academic and GT | confirmed | https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper |
| 4 | Writing on Paper results within 5 days; TRF does not show the Writing mode | confirmed | https://ielts.org/take-a-test/why-choose-ielts/ways-to-take-ielts |
| 5 | Writing on Paper available in selected countries from 1 July 2026 | confirmed | https://ielts.idp.com/prepare/article-how-to-prepare-for-writing-on-paper |
| 6 | Writing on Paper markets and visa acceptance (was an open question) | added: live in Canada and Australia; IDP says IRCC-approved and accepted for Australian and NZ visas | https://ielts.idp.com/canada/about/ielts-on-computer-writing-on-paper ; https://ielts.com.au/australia/about/ielts-writing-on-paper |
| 7 | UAE paper end 21 March 2026 (brief speculated UKVI-only) | corrected: applies to all IELTS tests | https://ielts.idp.com/uae/about/news-and-articles/article-updates-to-ielts-test-delivery |
| 8 | Thailand paper end 22 March 2026 | confirmed (all tests) | https://ielts.idp.com/thailand/test-dates |
| 9 | Singapore and Australia computer-only from 28 June 2026 | confirmed; New Zealand added | https://ielts.idp.com/singapore/about/which-test-do-i-take/paper-based-ielts ; https://ielts.com.au/australia/about/which-ielts-test/paper-based-ielts |
| 10 | Canada last paper test 7 May 2026 | partly confirmed: "May 2026" only | https://ielts.idp.com/canada/about/ielts-on-computer-writing-on-paper |
| 11 | India 22 August, China 1 September, "most countries" 27 June, UKVI computer-only from 22 March 2026 | unverified | IDP India host not reachable; British Council not reachable |
| 12 | One Skill Retake window: "booked within 60 days" per official page | corrected: must be booked and sat within 60 days | https://ielts.org/take-a-test/booking-your-test/one-skill-retake |
| 13 | One Skill Retake: one skill, once per original test | confirmed | https://ielts.org/take-a-test/booking-your-test/one-skill-retake |
| 14 | One Skill Retake eligibility: computer test at an OSR centre; not IELTS Online | confirmed | https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake ; https://ielts.idp.com/about/ielts-online-bookings-open |
| 15 | One Skill Retake results in about 3-5 days | confirmed | https://ielts.org/take-a-test/booking-your-test/one-skill-retake |
| 16 | One Skill Retake available in 50+ countries | corrected: over 110 countries per IELTS webinar transcript | https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake |
| 17 | One Skill Retake must be booked with the same provider in the same country | corrected: same test partner; different centre allowed; cross-country depends on the receiving organisation | https://ielts.idp.com/about/ielts-one-skill-retake |
| 18 | One Skill Retake gives a new TRF; either form can be used | confirmed; added that the form is dated as the original test | https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake |
| 19 | Australia accepts IELTS including One Skill Retake; does not accept IELTS Online | confirmed | https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language |
| 20 | UKVI accepts One Skill Retake for computer tests in selected locations | confirmed | https://ielts.org/take-a-test/booking-your-test/one-skill-retake |
| 21 | IRCC does not accept One Skill Retake for Express Entry | unverified | canada.ca not reachable |
| 22 | Express Entry accepts General Training only | confirmed (via IDP Canada) | https://ielts.idp.com/canada/about/what-is-ielts/ielts-for-canada |
| 23 | IELTS Online: still offered, Academic only, 60+ countries, not for migration | confirmed (was secondary) | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-online ; https://ielts.idp.com/about/ielts-online-bookings-open |
| 24 | IELTS Online results in about 3-6 days | corrected: 6-8 days | https://ielts.org/take-a-test/your-results/getting-and-sharing-your-results |
| 25 | IELTS Online rules (age 18+, break, notes, cancellation) | added | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-online |
| 26 | Computer results typically 1-5 days | confirmed; usually 1-2 days | https://ielts.org/take-a-test/your-results/fast-test-results-and-sharing |
| 27 | Life Skills results within about 7 days | corrected: up to 9 days | https://ielts.org/take-a-test/your-results/getting-and-sharing-your-results |
| 28 | Recommended result validity 2 years | confirmed | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 29 | Overall band rounding rule and the 6.25 to 6.5 example | confirmed | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 30 | GT Reading needs more correct answers than Academic for the same band | confirmed; raw-score anchor table added | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 31 | Listening: 4 parts, 10 questions each, about 30 min, played once, accent range | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening |
| 32 | Listening Part 3 is a conversation between up to four people | corrected: two main speakers | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening |
| 33 | Listening: 10-minute transfer on paper; 2-minute check and no transfer on computer | confirmed | https://ielts.org/take-a-test/test-types/ielts-general-training-test ; https://ielts.idp.com/prepare/article-how-computer-delivered-ielts-works |
| 34 | Reading: 60 min, 40 questions, 3 sections; Academic 2,150-2,750 words | confirmed; GT 2,150-2,375 words added | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading ; https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-reading |
| 35 | Writing: 150 / 250 word minimums, 20 / 40 minutes, Task 2 counts double, four criteria | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing |
| 36 | Speaking: 11-14 min; parts 4-5 / 3-4 / 4-5 min; 1 min preparation; recorded; four criteria | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking |
| 37 | Speaking is the same day or up to 7 days before or after | corrected (qualified): same day on computer per IDP; 7-day window only at some centres | https://ielts.idp.com/about/which-test-do-i-take/computer-delivered-ielts |
| 38 | Total test time 2 h 45 min; written sections in one sitting with no breaks | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test ; https://ielts.org/take-a-test/preparation-resources/on-test-day |
| 39 | Enquiry on Results within 6 weeks of the test date | confirmed | https://ielts.idp.com/results/request-remark ; https://www.cambridgeenglish.org/exams-and-tests/ielts/help/ |
| 40 | Enquiry on Results takes about 2-21 days; fee refunded if a band rises; senior examiner | confirmed, refined: same day to 21 days; refunded if the band changes | https://ielts.org/take-a-test/booking-your-test/cancellations-refunds-remarks-transfers |
| 41 | Whether a re-mark can lower a score (brief: unknown) | added: IDP says the score stays the same or goes up | https://ielts.idp.com/results/request-remark |
| 42 | Full test can be retaken with no waiting period | confirmed | https://ielts.org/take-a-test/booking-your-test/cancellations-refunds-remarks-transfers |
| 43 | Cancellation baseline: five weeks' notice, refund less 25% | corrected: not on current official pages; UKVI 14-day schedule and IELTS Online 72-hour rule added | https://ielts.org/take-a-test/why-choose-ielts/what-can-ielts-do-for-you/united-kingdom/ukvi-cancellations-and-transfers |
| 44 | Access arrangements: 6 weeks' notice, 25% extra time, exemption noted on the TRF | confirmed; detail added | https://ielts.org/take-a-test/booking-your-test/access-arrangements |
| 45 | Modified papers (Braille) need about three months | unverified | not stated on ielts.org or IDP |
| 46 | Life Skills: speaking and listening only, examiner plus one other candidate, Pass/Fail, A1/A2/B1 uses | confirmed; "A2 only in the UK" added | https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration/ielts-life-skills-test/life-skills-test-format-in-detail |
| 47 | Life Skills lengths 16-18 / 20 / 22 minutes | partly confirmed: 16-22 minutes overall, "around 20" | https://ielts.idp.com/about/which-test-do-i-take/life-skills-ukvi |
| 48 | Life Skills: no resit at the same level for two years after a pass | unverified | not found; British Council not reachable |
| 49 | UK raised some work routes from B1 to B2 on 8 January 2026 | confirmed; band mapping (4.0 / 5.5 / 7.0) added | https://www.gov.uk/skilled-worker-visa/knowledge-of-english ; https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration |
| 50 | Australia revised English-test settings on 7 August 2025 | confirmed; Competent English = IELTS 6 in each skill added | https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language/competent-english |
| 51 | Late-2025 scoring problem over roughly two years, small share of results | confirmed; dates and counts added | https://ielts.org/news-and-insights/ofqual-enforcement-action-marking-incident-ielts-statement |
| 52 | TRF can be sent to up to five organisations free; eTRFs exist | confirmed (five free by post; unlimited electronically) | https://ielts.org/take-a-test/your-results/getting-and-sharing-your-results |
| 53 | TRF redesign from 15 July 2026 (Ofqual logo and title) | added | https://ielts.org/news-and-insights/changes-to-test-report-forms |
| 54 | Interface: timer alerts at 10 and 5 minutes, bottom navigation, review flag, highlight and notes, settings, word count, help, auto-save | confirmed against a 2021 IDP article; Hide button behaviour corrected | https://ielts.idp.com/prepare/article-how-computer-delivered-ielts-works |
| 55 | Interface: drag-and-drop, Tab navigation, clipboard shortcuts, no spell-check, sound check | unverified | no page read states these |
| 56 | Test-day rules: same ID as booking, belongings outside, no watches, water in a clear bottle | confirmed | https://ielts.org/take-a-test/preparation-resources/on-test-day |
| 57 | Video-call Speaking at some centres, same content and scoring | confirmed | https://ielts.com.au/australia/about/news-and-articles/article-updates-to-ielts-test-delivery |
| 58 | Fees: Canada CAD 320-360; Australia AUD 475-510 | corrected: Canada about CAD 326-365 plus tax; Australia AUD 505; Singapore SGD 454 added | https://ielts.idp.com/canada/about/article-ielts-on-computer-writing-on-paper-frequently-asked-questions ; https://ielts.com.au/australia/about/which-ielts-test/computer-delivered-ielts |
| 59 | Fees for UK, US, NZ, India, China, Pakistan, Nigeria, UAE | unverified | no official fee page reachable |
| 60 | IELTS SELT Consortium still a Home Office approved provider (Home Office replacement test not yet in force) | added / confirmed as of 23 November 2026 | https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt |
| 61 | Canada closed the Student Direct Stream on 8 November 2024 | unverified | canada.ca not reachable |
| 62 | One Skill Retake not available in the United States; NMC does not accept it | unverified | IELTS USA and NMC pages not reachable |
| 63 | One Skill Retake began in 2023, starting in Australia | partly confirmed: worldwide rollout in 2023; Australian start not stated | https://ielts.org/take-a-test/booking-your-test/cancellations-refunds-remarks-transfers |
| 64 | IELTS recommended for ages 16 and over | unverified | not found on any page read |

Totals: 64 claims checked. 37 confirmed (some with added detail), 10 corrected, 5 added, 3 partly confirmed, 9 unverified.

Limits of this pass: no web search was available, so nothing outside the listed official pages was consulted; the British Council, canada.ca and Immigration New Zealand sites could not be read; the interface confirmation rests on an IDP article from 2021. Pages on IDP and ielts.org sometimes disagree with each other (for example 1-2 days vs 1-5 days for results, or two weeks vs six weeks for a re-mark before a retake); where they do, both figures are shown above rather than one being picked.

Note: rows 10, 21, 32, 37, 47, 48, 55, 62, 63 and 64 of this pass 2 log are superseded by the pass 3 verdicts below.

---

## Direct-fetch verification (2026-11-27)

Pass 3, limited to format and logistics facts. Method: every fact in scope that the brief tagged `[unverified]`, "recalled", `[secondary]`, single-sourced or conflicting was checked against the official page that should state it. Pages were fetched directly with `curl` through the session proxy (WebFetch could not resolve any host in this session) and read as text; no search engine and no search summaries were used. Verdicts: **confirmed** = an official page says the same (the brief now tags it `[official]` with the V-key); **corrected** = the brief was wrong or incomplete and has been changed; **still unverified** = no reachable official page states it (the pages tried are named). Unreachable throughout: takeielts.britishcouncil.org and www.canada.ca (connection dropped or timed out on every attempt, including a final retry), ieltsidpindia.com (blocked by network policy). www.immigration.govt.nz became readable late in the pass.

| # | Fact | Verdict | Source URL |
|---|---|---|---|
| **Section timings and question counts** | | | |
| 1 | Total time: 2 h 45 min for all four sections; ielts.org's test-day page gives 2 h 40 min for the written sitting; about 2 h 32 min on computer | corrected (the brief gave only 2 h 45 min) | https://ielts.org/take-a-test/preparation-resources/on-test-day ; https://ielts.org/take-a-test/test-types/ielts-academic-test |
| 2 | Listening: 4 parts, 10 questions each, about 30 min, recording played once | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening |
| 3 | Listening Part 3: "two main speakers" (ielts.org) vs "up to four people" (2026 Guide for Test Takers) | corrected: both wordings are current and official | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-guide-for-test-takers.pdf |
| 4 | Length of the reading time before each Listening part (that the time exists is confirmed) | still unverified (tried ielts.org Listening format pages, the 2026 guide, IDP Listening overview, pocket guide, "10 tips" and podcast articles, Cambridge test format) | https://ielts.idp.com/prepare/article-how-to-manage-your-time-during-the-ielts-test (existence only) |
| 5 | Reading: 60 min, 40 questions, 3 sections, no extra transfer time; Academic 2,150-2,750 words, GT 2,150-2,375 | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading ; https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-reading |
| 6 | Writing: 60 min, 150 and 250 words minimum, suggested 20/40 min, Task 2 worth twice Task 1 | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing |
| 7 | Speaking: 11-14 min; 4-5 / 3-4 / 4-5 min; 1 min preparation; talk of up to 2 min (IDP still says one to two minutes) | confirmed (both talk wordings kept) | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking ; https://ielts.idp.com/prepare/article-how-to-manage-your-time-during-the-ielts-test |
| **Computer-delivered details** | | | |
| 8 | Listening on computer: no transfer time, 2 minutes at the end to review | confirmed, single source (live page unchanged, metadata edited 10 September 2026) | https://ielts.idp.com/prepare/article-how-computer-delivered-ielts-works |
| 9 | 2026 on-screen tools: flag, scroll bar, text size and contrast, volume, highlighting, typed notes, clock, bottom navigation bar | confirmed | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-wop-expect-on-test-day |
| 10 | Timer in the upper middle that flashes in the last 10 and 5 minutes; Hide button; Review flag at lower left | confirmed (2021 article only) | https://ielts.idp.com/prepare/article-how-computer-delivered-ielts-works |
| 11 | No spell-check and no autocorrect when typing | confirmed (was unverified) | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-writing-on-paper-key-facts-to-put-your-mind-at-ease |
| 12 | Copy and paste available in Reading and Writing and within a typed answer | confirmed | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-writing-on-paper-key-facts-to-put-your-mind-at-ease ; https://ielts.idp.com/prepare/article-7-benefits-of-taking-ielts-on-computer |
| 13 | Drag-and-drop matching, Tab between gaps, a sound check, Help not pausing the clock | still unverified (tried the IDP computer-delivered pages, the 2021 and 2026 interface articles, the familiarisation-test page and IDP Canada's FAQ) | none found |
| 14 | No toilet break in Listening; in Reading and Writing the timer keeps running while the candidate is out | confirmed (new) | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-wop-expect-on-test-day |
| 15 | Listening, Reading and Writing in one sitting with no scheduled breaks | confirmed | https://ielts.org/take-a-test/preparation-resources/on-test-day |
| **End of paper-based IELTS** | | | |
| 16 | Announced 5 March 2026: paper no longer offered "from mid-2026", timelines vary by market | confirmed | https://ielts.org/news-and-insights/updates-to-ielts-test-delivery |
| 17 | IELTS for UKVI is fully digital; Writing on Paper not offered for UKVI | confirmed | https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper |
| 18 | IELTS for UKVI computer-only from 22 March 2026 | still unverified (tried the ielts.org UKVI page and UKVI items in its news sitemap, IDP UKVI pages, IDP Hong Kong's UKVI article, GOV.UK SELT guidance; British Council unreachable) | none found |
| 19 | Canada: last paper date 7 May 2026, paper bookings refunded | confirmed (was "May 2026" only) | https://ielts.idp.com/canada/about/news-and-articles/article-ielts-on-paper-discontinued-in-canada |
| 20 | Market exits: Mauritius after 15 January 2025, Bangladesh after 31 January 2026, Cambodia from 1 February 2026, Egypt from 21 March 2026, Nepal after 27 June 2026, Indonesia from July 2026 | confirmed (new) | https://ielts.idp.com/mauritius/about/which-test-do-i-take/paper-based-ielts and the other V45 pages |
| 21 | Taiwan: all tests on computer from 1 February 2026 | confirmed (added) | https://ielts.idp.com/taiwan/about/ielts-test-format/paper-based-ielts |
| 22 | UAE 21 March 2026, Thailand 22 March 2026, Singapore, Australia and New Zealand 28 June 2026 | confirmed | https://ielts.idp.com/uae/about/news-and-articles/article-updates-to-ielts-test-delivery ; https://ielts.idp.com/thailand/test-dates ; https://ielts.com.au/australia/about/which-ielts-test/paper-based-ielts |
| 23 | 27 June 2026 as the last paper sitting in "most countries" | still unverified as a global date (official for Nepal only) | https://ielts.idp.com/nepal/about/which-test-do-i-take/paper-based-ielts |
| 24 | India last paper test 22 August 2026; mainland China 1 September 2026 | still unverified (IDP India redirects to the blocked ieltsidpindia.com; IDP China pages 404; British Council unreachable) | none reachable |
| 25 | IELTS USA keeps paper for some access-arrangement candidates, results in about 13 days | confirmed | https://ielts.org/ielts-usa |
| 26 | Life Skills stays on paper (Singapore, Indonesia) | confirmed | https://ielts.idp.com/singapore/about/which-test-do-i-take/paper-based-ielts |
| **Writing on Paper** | | | |
| 27 | Available in selected countries from 1 July 2026 (IDP); "from mid-2026" (ielts.org) | confirmed | https://ielts.idp.com/prepare/article-how-to-prepare-for-writing-on-paper |
| 28 | Procedure: video, raise hand, answer sheets plus blank sheet and pen supplied, tasks on screen, either order, extra paper on request, automatic stop | confirmed | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-wop-expect-on-test-day |
| 29 | Results within 5 days (ielts.org) or 1-5 days (2026 guide) | confirmed | https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper ; https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-guide-for-test-takers.pdf |
| 30 | A British Council booking page showing 13 days for Writing on Paper | still unverified (British Council unreachable; treated as stale) | https://takeielts.britishcouncil.org/book-ielts-test/computer-writing-on-paper (not reachable) |
| 31 | Live markets: Canada, Australia, Thailand, and several US centres | confirmed; United States added | https://ielts.org/test-centres?country=usa&city=all&expanded=false ; https://ielts.idp.com/canada/about/ielts-on-computer-writing-on-paper ; https://ielts.com.au/australia/about/ielts-writing-on-paper |
| 32 | The TRF does not show the Writing mode; a Writing retake keeps the original mode | confirmed | https://ielts.org/take-a-test/test-types/ielts-on-computer-writing-on-paper |
| **One Skill Retake** | | | |
| 33 | Booked and sat within 60 (calendar) days of the original test | confirmed | https://ielts.org/take-a-test/booking-your-test/one-skill-retake ; https://ielts.idp.com/prepare/article-how-to-book-ielts-one-skill-retake |
| 34 | One skill, once per full test; Academic and GT | confirmed | https://ielts.org/take-a-test/booking-your-test/one-skill-retake |
| 35 | Only after a full computer test at an eligible centre; IELTS Online not eligible | confirmed | https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake ; https://ielts.idp.com/about/ielts-online-bookings-open |
| 36 | New TRF dated as the original test, both TRFs valid, results in 3-5 days | confirmed | https://ielts.org/organisations/ielts-for-organisations/verifying-ielts-results/one-skill-retake ; https://ielts.idp.com/prepare/article-ielts-one-skill-retake-osr-results-trf |
| 37 | Enquiry on Results before a retake: two weeks (IDP global), six weeks (IDP Canada), or allowed after booking (IDP Australia) | confirmed as a real conflict between official pages; unresolved | https://ielts.idp.com/about/ielts-one-skill-retake ; https://ielts.idp.com/canada/learn-about-ielts/ielts-one-skill-retake ; https://ielts.com.au/australia/about/ielts-one-skill-retake |
| 38 | Whether One Skill Retake is offered in the United States | still unverified (centre finder lists 0 of 27 US centres with the OSR filter, but flags only 4 of 19 Australian centres, so it is incomplete) | https://ielts.org/test-centres?country=usa&city=all&expanded=false&osr=true |
| 39 | IRCC does not accept One Skill Retake for Express Entry | confirmed at IDP only (canada.ca unreachable) | https://ielts.idp.com/about/news-and-articles/article-which-organisations-accept-ielts-one-skill-retake |
| 40 | Immigration New Zealand accepts One Skill Retake | confirmed at INZ (was an IELTS statement only) | https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/english-language-requirements/english-language-requirements-for-skilled-residence-visas/ |
| 41 | UKVI approved One Skill Retake on 24 October 2023, for computer tests in selected locations | confirmed | https://ielts.org/news-and-insights/united-kingdom-government-approves-ielts-one-skill-retake-for-use-with-uk-visa-applications |
| 42 | One Skill Retake first offered in Australia, by November 2022 | confirmed (was unverified) | https://ielts.org/news-and-insights/update-on-ielts-one-skill-retake |
| 43 | Reported exclusion of tests taken in the UK or USA from UKVI One Skill Retake | still unverified (not on ielts.org, IDP or GOV.UK pages read) | none found |
| **IELTS Online** | | | |
| 44 | Still offered; Academic only; 18+; not for immigration or professional registration; results in 6-8 days; electronic TRF only | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-online |
| 45 | One 5-minute break, only between sections; cancel up to 72 hours before; lost connection time added back | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-online |
| 46 | New Zealand needs an in-person test at a test centre; at-home tests refused | confirmed at INZ (was secondary) | https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/english-language-requirements/english-language-requirements-for-an-accredited-employer-work-visa/ |
| 47 | Australia does not accept at-home tests such as IELTS Online | confirmed | https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language |
| **Results turnaround and Test Report Form** | | | |
| 48 | Computer 1-5 days (most within 1-2); IELTS for UKVI 1-5 days; Life Skills up to 9 days | confirmed | https://ielts.org/take-a-test/your-results/getting-and-sharing-your-results ; https://ielts.org/take-a-test/your-results/fast-test-results-and-sharing |
| 49 | IDP Hong Kong releases Life Skills results 7 calendar days after the test | confirmed (local) | https://ielts.idp.com/prepare/article-how-to-register-ukvi |
| 50 | TRF validity: 2 years recommended, receiving body decides; INZ wants results no more than 2 years old | confirmed | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail ; INZ skilled residence page above |
| 51 | A standard TRF shows a CEFR level (plus photo and a unique TRF number) | confirmed (was unverified) | https://ielts.idp.com/prepare/article-ielts-etrf-everything-you-should-know |
| 52 | New TRF design with the Ofqual logo from 15 July 2026; free reissue does not reset validity | confirmed | https://ielts.org/news-and-insights/changes-to-test-report-forms |
| **Enquiry on Results** | | | |
| 53 | Within 6 weeks of the test; any sections; refund if the band changes; same day to 21 days; senior examiners | confirmed | https://ielts.idp.com/results/request-remark ; https://www.cambridgeenglish.org/exams-and-tests/ielts/help/ |
| 54 | Re-markers do not see the original marks | still unverified (tried ielts.org cancellations and improving-your-results pages, IDP's remark page and both EOR vs OSR articles, Cambridge help) | none found |
| 55 | After a re-mark the score stays the same or goes up | confirmed (IDP only) | https://ielts.idp.com/results/request-remark |
| **Speaking test scheduling** | | | |
| 56 | Same day or up to a week before or after (2026 guide); same day on computer (IDP); same or a nearby day for Writing on Paper, by centre | corrected (pass 2 had called the 7-day window legacy wording) | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-guide-for-test-takers.pdf ; https://ielts.idp.com/about/which-test-do-i-take/computer-delivered-ielts |
| 57 | British Council's own Speaking-scheduling wording | still unverified (British Council unreachable) | https://takeielts.britishcouncil.org/take-ielts/test-format (not reachable) |
| **IELTS for UKVI and Life Skills** | | | |
| 58 | UKVI test taken in person at an approved centre; same content and scoring as IELTS; over 115 countries | confirmed | https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration (in person) ; https://ielts.idp.com/prepare/article-is-there-a-difference-between-ielts-ielts-ukvi-exams (same content and scoring) ; https://ielts.org/news-and-insights/uk-government-confirms-that-ielts-will-continue-to-be-accepted-for-visa-immigration-and-education-applications (115 countries) |
| 59 | Partners not bidding for the Home Office replacement test (17 March 2026); UKVI extended IELTS (26 March 2026) | confirmed | https://ielts.org/news-and-insights/ielts-withdraws-from-uk-home-office-english-language-test-tender |
| 60 | Life Skills maximum lengths 18 / 20 / 22 minutes (A1 / A2 / B1) | corrected: IDP's A2 page ("16 to 18") is the outlier; the official sample test and IDP's own overview give about 20 for A2 | https://ielts.org/cdn/Sample-tests/Life-Skills/ielts-life-skills-a2-speaking-and-listening-sample-a.pdf ; https://ielts.idp.com/about/ielts-for-ukvi/lifeskills |
| 61 | Life Skills: speaking and listening only, one examiner plus one other candidate, Pass or Fail, A2 only in the UK | confirmed | https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration/ielts-life-skills-test/life-skills-test-format-in-detail |
| 62 | No resit at the same Life Skills level for two years after a pass | still unverified (tried every ielts.org and IDP Life Skills page listed in section 10, the Cambridge UKVI page and GOV.UK SELT guidance) | none found |
| **ID and test-day rules** | | | |
| 63 | Same passport or ID as at booking; checked again in the Speaking test | confirmed | https://ielts.org/take-a-test/preparation-resources/on-test-day ; https://ielts.idp.com/about/test-day |
| 64 | One Skill Retake: same passport as the original test, still valid on the day | confirmed | https://ielts.idp.com/prepare/article-how-to-book-ielts-one-skill-retake ; https://ielts.com.au/australia/about/ielts-one-skill-retake |
| 65 | IDP Canada accepts only an original, current passport valid at least 7 days after the test | confirmed (local) | https://ielts.idp.com/canada/about/test-day |
| 66 | Photo taken at the centre on test day; no passport photos needed | confirmed | https://ielts.idp.com/about/test-day/what-to-bring |
| 67 | Finger scan at registration | confirmed only locally (IDP Hong Kong, UKVI tests); was unverified | https://ielts.idp.com/prepare/article-how-to-register-ukvi |
| 68 | IELTS recommended for candidates aged 16 or above | confirmed only locally (IDP Hong Kong); was unverified | https://ielts.idp.com/prepare/article-how-to-register-ukvi |
| 69 | Late arrivals may be refused entry; a proven serious cause may get the next available date | confirmed | https://ielts.idp.com/about/news-and-articles/article-ielts-on-computer-wop-expect-on-test-day ; https://ielts.idp.com/about/test-day |

Totals: 69 facts checked. 54 confirmed, 4 corrected, 11 still unverified. Several confirmations rest on a single IDP page or a local IDP page (rows 8, 39, 49, 55, 65, 67, 68); the brief says so where they appear. Every "still unverified" item is either published only by an unreachable host (British Council, canada.ca, IDP India) or not stated on any official page tried.
