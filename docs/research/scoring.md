# IELTS scoring, band scores and conversions

Last researched: 2026-11-27
Independent fact-check pass: 2026-11-27 (recall and arithmetic only; no live source could be reached; see "Fact-check status" below and the Verification log)
Direct-fetch verification: 2026-11-27 (official pages opened directly for the scoring core, CEFR and Canada CLB; see "Direct-fetch verification (2026-11-27)" at the end, which supersedes the Verification log wherever the two disagree)

## Read this first: how far this brief was verified

The brief went through three passes on 2026-11-27. The first two could not open any official page; the third could. Tags show which pass stands behind each fact, so nobody mistakes a recalled fact for a checked one.

- **Pass 1 (research).** Page fetching of official hosts failed, and web search worked for six queries before the shared search budget ran out. Facts came from search-result extracts or recall.
- **Pass 2 (independent fact-check).** No live source at all. Formulas and tables were recomputed; wording was compared with the checker's recall.
- **Pass 3 (direct fetch).** Official pages were opened directly and compared line by line for a fixed focus list: the raw-score-to-band tables, the overall-band rule and examples, Task 2 weighting, half bands, the band labels, the Writing and Speaking criteria, the CEFR mapping and the Canada CLB table. Evidence that happened to be on the same pages (Writing and Speaking descriptors, Writing penalties, some Canada and UK points) was used too.
  - Hosts read: `ielts.org`, `ielts.idp.com`, `ielts.com.au`, `www.cambridgeenglish.org`, `www.canada.ca`, `www.gov.uk` (the SELT guidance page only).
  - Hosts not readable: `takeielts.britishcouncil.org` (the site answered HTTP 403 to an automated client; a second attempt at the end of the pass failed too, with the host unresolvable from the WebFetch tool and an empty reply to curl, so **no British Council page was read**), `assets.publishing.service.gov.uk` (holds the gov.uk list of approved tests; outside the session network allow-list) and `ieltsidpindia.com` (IDP India; outside the allow-list).

| Tag | Meaning |
|---|---|
| **[official: URL]** | Confirmed in pass 3 against the official page at that URL, opened directly on 2026-11-27 |
| **[official]** (no URL) | Seen only in a pass-1 search-result extract quoting an IELTS partner site; the page itself was not opened |
| **[secondary]** | Supported only by non-official sites (coaching/prep sites), or inferred from an official statement that does not say it outright |
| **[unverified-H]** | Not checked against a live source. Recalled from the named official source; long-standing and high confidence |
| **[unverified-L]** | Not checked against a live source. Recalled, recent or volatile; lower confidence. **Do not ship without checking the source** |
| **[unverified]** | Added or reworded by the pass-2 fact-check from the checker's own recall only. Treat exactly like unverified-L |

Pass 3 did not cover Australia, the gov.uk route pages, New Zealand, or the TOEFL, PTE and Duolingo comparisons. Those stay `unverified-*` and must be re-checked against the listed official URL before release. To finish, a future run needs `immi.homeaffairs.gov.au`, the `gov.uk` route pages plus `assets.publishing.service.gov.uk`, `immigration.govt.nz`, `ets.org`, `pearsonpte.com` and `englishtest.duolingo.com`, and a way to read `takeielts.britishcouncil.org`.

What pass 3 changed (details in the last section):

1. **General Training Reading band 7 anchor is 35, not 34,** on the live ielts.org page. The app's table (band 7 = 34-35) already covers both.
2. **Listening band 4 is 11-12, not 10-12,** on every IDP page that publishes the full table. The table and JSON below now use 11.
3. The full Listening (bands 4-9), Academic Reading (bands 2.5-9) and General Training Reading (bands 3-9) tables are published by IDP, an IELTS co-owner, so those rows moved from [secondary] to [official].
4. "Task 2 counts twice as much" is stated on the ielts.org Writing format pages; the ielts.org scoring page itself only says Task 2 "carries more weight".
5. ielts.org's own comparison page prints CLB 4 Reading as 3.0; canada.ca says 3.5 on two pages. The canada.ca figure is used.

### Fact-check status (independent pass, 2026-11-27)

This subsection describes pass 2 as it stood. For the scoring core, CEFR and Canada CLB it is superseded by pass 3; in particular its net finding of "no numerical error" no longer holds (see items 1 and 2 above).

A second reviewer was asked to try to refute the main claims in this brief. The outcome, stated plainly:

- **No claim was re-confirmed against a live source.** Direct fetches of `ielts.org`, `www.canada.ca`, `immi.homeaffairs.gov.au` and `www.gov.uk` all failed (hosts outside the session network allow-list), and the web-search budget shared across the run was already used up, so every search attempt returned nothing. No workaround (proxy, archive, scraping) was used.
- What the pass did instead:
  1. Recomputed by script every formula, worked example and conversion table in the brief (the overall-band function was tested against all 130,321 combinations of four section bands).
  2. Compared each factual claim with the checker's independent recollection of the official sources (knowledge up to mid-2026) and looked for contradictions. A match with recollection is **not** verification and is never reported as "confirmed".
  3. Corrected or softened the points that conflicted with that recollection or overstated what is known, and tagged each change **[unverified]**.
- No tag was upgraded. `[official]` still means only "seen in a search-result extract during the first session", not "page opened".
- Net finding: no numerical error was found in any table; all arithmetic is correct; a handful of wording points were corrected (listed in the Verification log). The release block on every unverified immigration and other-test row still stands.

---

## Key facts

### 1. The scale

- Results are reported on the IELTS 9-band scale (bands 1 to 9, plus band 0 for a test that was not attempted), in whole and half bands, for each of Listening, Reading, Writing and Speaking, plus an Overall band. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail] The page says "whole and half bands" for Listening and Reading; its worked examples show half bands in Writing too, and the IDP Speaking page says Speaking bands run from 0 to 9 in whole and half bands. [official: https://ielts.idp.com/nepal/results/scores/speaking]
- There is no pass or fail. [official: https://ielts.idp.com/canada/results/how-ielts-is-marked/ielts-score-calculator] Each receiving organisation sets its own required bands. [official: https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring]
- Academic and General Training share Listening and Speaking; Reading and Writing differ. [official: https://ielts.org/take-a-test/test-types] Both test types are reported on the same scale. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]
- IELTS recommends that results be treated as valid for two years; organisations may accept them for longer. [official: same ielts.org scoring page]

### 2. Raw score to band: official anchor points

ielts.org publishes only sample points, not a full table, and describes them as the **average number of marks scored** at each band, not as guaranteed cut-offs. These are the anchors on the live page (identical on the test-taker and the organisation versions). [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail and https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring]

| Band | Listening (of 40) | Academic Reading (of 40) | General Training Reading (of 40) |
|---|---|---|---|
| 8 | 35 | 35 | - |
| 7 | 30 | 30 | 35 (see note) |
| 6 | 23 | 23 | 30 |
| 5 | 16 | 15 | 23 |
| 4 | - | - | 15 |

Note on GT band 7 (corrected in pass 3; the brief previously said 34): the live ielts.org pages and ielts.com.au give **35**. [official: URLs above and https://ielts.com.au/australia/results/ielts-band-scores/reading-band-score] An older copy of the ielts.org page gave 34 (pass 1, not re-opened), and two IDP regional pages still print the older pair, 34 for band 7 and 38 for band 8. [official: https://ielts.idp.com/bangladesh/results/scores/reading; the Nepal page https://ielts.idp.com/nepal/results/scores/reading prints "334", an obvious typo] IDP's full table puts band 7 at 34-35 and band 8 at 37-38, so every published value sits inside the table in section 3.

ielts.org states that the precise number of marks needed for a band varies slightly from one test version to another. [official: same ielts.org scoring page; wording checked in pass 3, paraphrased here] The usual explanation, that versions are statistically equated for difficulty, is not given on that page. [unverified-H] Every conversion the app shows must be labelled approximate.

### 3. Raw score to band: full approximate table (app default)

ielts.org itself publishes only the anchors. The full tables below are published on regional pages of IDP, one of the three IELTS owners, and match on every page that carries them. Status of each block:

- Listening, bands 4.0 to 9.0: [official: https://ielts.com.au/australia/results/ielts-band-scores/listening-band-score ; same table at https://ielts.idp.com/egypt/results/scores/listening and https://ielts.idp.com/vietnam/results/scores/listening]
- Academic Reading, bands 2.5 to 9.0, and General Training Reading, bands 3.0 to 9.0: [official: https://ielts.idp.com/uae/results/scores/reading ; same tables on the Nigeria, Pakistan, Kenya, Ghana and Egypt versions of that page]
- Listening bands 2.5 to 3.5, General Training band 2.5 and every "below 2.5" row: not published on any official page opened. [secondary]
- No British Council page could be read, so the British Council's version of these tables is unchecked.

| Band | Listening | Academic Reading | General Training Reading |
|---|---|---|---|
| 9.0 | 39-40 | 39-40 | 40 |
| 8.5 | 37-38 | 37-38 | 39 |
| 8.0 | 35-36 | 35-36 | 37-38 |
| 7.5 | 32-34 | 33-34 | 36 |
| 7.0 | 30-31 | 30-32 | 34-35 |
| 6.5 | 26-29 | 27-29 | 32-33 |
| 6.0 | 23-25 | 23-26 | 30-31 |
| 5.5 | 18-22 | 19-22 | 27-29 |
| 5.0 | 16-17 | 15-18 | 23-26 |
| 4.5 | 13-15 | 13-14 | 19-22 |
| 4.0 | 11-12 (corrected; was 10-12) | 10-12 | 15-18 |
| 3.5 | 8-10 [secondary] | 8-9 | 12-14 |
| 3.0 | 6-7 [secondary] | 6-7 | 9-11 |
| 2.5 | 4-5 [secondary] | 4-5 | 6-8 [secondary] |
| below 2.5 | 0-3 [secondary] | 0-3 [secondary] | 0-5 [secondary] |

Listening band 4 (corrected in pass 3): all three IDP pages give 11-12, so the default is now 11. A raw score of 10 therefore falls to band 3.5; that placement is an inference, because no official page publishes Listening rows below band 4, and some coaching tables still put 10 in band 4.

Engineer form (minimum raw score for each band, highest first):

```json
{
  "version": "2026-11-27b",
  "approximate": true,
  "listening":       [[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[11,4],[8,3.5],[6,3],[4,2.5]],
  "readingAcademic": [[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5],[6,3],[4,2.5]],
  "readingGeneral":  [[40,9],[39,8.5],[37,8],[36,7.5],[34,7],[32,6.5],[30,6],[27,5.5],[23,5],[19,4.5],[15,4],[12,3.5],[9,3],[6,2.5]]
}
```

Only the Listening band 4 threshold changed (10 became 11). Below the last row, show "below Band 2.5" rather than a number; no reliable published mapping exists there.

### 4. Overall band

- Overall = mean of the four section bands, rounded to the nearest half band. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]
- A mean ending in .25 goes **up** to the next half band; a mean ending in .75 goes **up** to the next whole band. [official: same page]
- All four sections count equally. [official: https://ielts.com.au/australia/results/band-score-calculation, which says the component scores are weighted equally; ielts.org says only "average"]

```ts
// bands are multiples of 0.5; work in integers to avoid float issues
function overallBand(l: number, r: number, w: number, s: number): number {
  const doubledSum = Math.round((l + r + w + s) * 2); // integer
  return Math.floor((doubledSum + 2) / 4) / 2;        // round half up to nearest 0.5
}
```

Target-planner shortcut: overall band X is reached when the four section bands **sum to at least 4X - 1** (for example 7.0 needs a sum of 27.0, 6.5 needs 25.0).

### 5. Writing and Speaking

- Writing: two tasks, each assessed independently on four equally weighted criteria, the task score being their average. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]
- **Task 2 counts twice as much as Task 1.** The ielts.org scoring page and the key-assessment-criteria PDF say only that Task 2 "carries more weight"; the exact ratio is on the Writing format pages, which say Task 2 contributes twice as much to the Writing score. [official: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing and https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-writing ; same statement at https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ and https://ielts.com.au/australia/results/ielts-band-scores/writing-band-score]
- Speaking: a face-to-face interview with one examiner, assessed on four criteria of equal weight; their average gives the Speaking score. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail and https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking]
- The four Writing criteria are Task Achievement (Task 1) or Task Response (Task 2), Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. The four Speaking criteria are Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. [official: same ielts.org scoring page; also https://ielts.org/cdn/Guides/ielts-writing-key-assessment-criteria.pdf and https://ielts.org/cdn/ielts-guides/ielts-speaking-key-assessment-criteria.pdf]
- Writing band descriptors were revised and republished in **May 2023**. [official: https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf, which is marked "Updated May 2023"; announcement dated 3 May 2023 at https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria] That the change clarified wording without altering the scoring model is not stated on either page. [unverified-H]
- The public Speaking band descriptors PDF now on ielts.org has file metadata dated September 2025 and no printed revision date. Section F below was compared with it and needed no change. [official: https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf]
- Estimator formula for the app: `writing ≈ (task1 + 2 × task2) / 3`. The 2:1 weighting is official (above); the arithmetic and the rounding that examiners' software applies are not published on any page opened. [secondary]

### 6. CEFR

| CEFR | IELTS overall bands |
|---|---|
| C2 | 8.5 - 9.0 |
| C1 | 7.0 - 8.0 |
| B2 | 5.5 - 6.5 |
| B1 | 4.0 - 5.0 |
| A2 and below | under 4.0 (the official figure does not map bands below 4) |

[official: https://ielts.org/organisations/ielts-for-organisations/compare-ielts/ielts-and-the-cefr, text plus the comparison figure on that page] Points confirmed there:

- Bands 8.5 and above are recognised as C2; band 8 is borderline.
- The C1 threshold falls between 6.5 and 7.0, so IELTS suggests organisations wanting high confidence in C1 ask for 7.0 rather than 6.5.
- Band 5 is named as a borderline case between B1 and B2.
- The figure relates **overall** band scores to CEFR levels, not the four section scores, and IELTS says it should not be read as exact equivalence.
- The same figure is reproduced in the ielts.org teachers' guide. [official: https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf]

### 7. Canada: CLB for IELTS General Training

Minimum band in each skill for each CLB level. All 28 cells were compared in pass 3 and match. [official: https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements.html (IRCC "Language test equivalency charts", page dated 2026-06-23) and https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html (Express Entry language page, dated 2026-10-16)]

| CLB | Reading | Writing | Listening | Speaking |
|---|---|---|---|---|
| 10 | 8.0 | 7.5 | 8.5 | 7.5 |
| 9 | 7.0 | 7.0 | 8.0 | 7.0 |
| 8 | 6.5 | 6.5 | 7.5 | 6.5 |
| 7 | 6.0 | 6.0 | 6.0 | 6.0 |
| 6 | 5.0 | 5.5 | 5.5 | 5.5 |
| 5 | 4.0 | 5.0 | 5.0 | 5.0 |
| 4 | 3.5 | 4.0 | 4.5 | 4.0 |

Notes from the same pages: the Express Entry page labels the top row "10 and above" and shows it as a range up to 9.0 (for example Listening 8.5-9.0). ielts.org's own comparison page reproduces this table but prints CLB 4 Reading as 3.0 (https://ielts.org/organisations/ielts-for-organisations/compare-ielts); both canada.ca pages say 3.5, and canada.ca is the authority.

### 8. UK and Australia (headline only; details and caveats below)

- UK (IELTS for UKVI, each of four skills): B1 = 4.0, B2 = 5.5, C1 = 7.0. [official: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration] C2 = 8.5 is not on that page; the gov.uk list of approved tests that would state it could not be opened. [unverified-H]
- UK Skilled Worker, Scale-up and High Potential Individual first-time applicants need **B2 from 8 January 2026** (previously B1). [official: same ielts.org page, which says it is collated from gov.uk; the gov.uk route pages themselves were not opened]
- Australia, long-standing IELTS definitions: functional = average 4.5; vocational = 5.0 each; competent = 6.0 each; proficient = 7.0 each; superior = 8.0 each. [unverified-H]
- Australia changed accepted tests and score equivalences for tests taken **on or after 7 August 2025**. The exact new IELTS thresholds could not be confirmed. [unverified-L]

---

## Detailed sections

### A. What each band means (own words)

Labels and meanings checked in pass 3. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail for all ten bands; the "... user" form of the labels is the one printed in the ielts.org teachers' guide (https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf) and on IDP pages such as https://ielts.com.au/australia/results/ielts-band-scores/reading-band-score] The live ielts.org web page now shortens the labels to a "skill level": Expert, Very good, Good, Competent, Modest, Limited, Extremely limited, Intermittent, Non-user, Did not attempt the test. Either form is acceptable in the app; do not mix them.

| Band | Label | Plain-language meaning |
|---|---|---|
| 9 | Expert user | Complete command of English: accurate, natural, fluent, and understands everything. |
| 8 | Very good user | Fully effective with only rare, random slips. May misread unfamiliar situations. Handles detailed argument well. |
| 7 | Good user | Effective command, with occasional mistakes or misunderstandings. Generally copes with complex language and reasoning. |
| 6 | Competent user | Generally effective despite some errors. Manages fairly complex language, especially in familiar settings. |
| 5 | Modest user | Partial command. Gets the overall meaning in most situations but makes many mistakes. Handles basic communication in their own field. |
| 4 | Limited user | Basic ability restricted to familiar situations. Frequent problems understanding and expressing. Cannot use complex language. |
| 3 | Extremely limited user | Conveys and understands only general meaning in very familiar situations. Communication often breaks down. |
| 2 | Intermittent user | Great difficulty with spoken and written English. |
| 1 | Non-user | No real ability beyond a few isolated words. |
| 0 | Did not attempt the test | No answers given, nothing to assess. |

### B. How each section score is produced

**Listening and Reading** [unverified-H unless tagged]

- 40 questions each, one mark per correct answer; the score out of 40 is converted to the 9-band scale and reported in whole and half bands. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail] Answers are simply right or wrong and a blank scores nothing; there is no deduction for a wrong answer. [official: https://ielts.idp.com/egypt/results/scores/listening and https://ielts.com.au/australia/results/ielts-band-scores/reading-band-score; "no negative marking" is our wording for this]
- The marks needed for a band vary slightly between test versions. [official: same ielts.org scoring page] That this is because versions are statistically equated for difficulty is not stated there. [unverified-H]
- GT Reading usually needs more correct answers than Academic Reading for the same band; ielts.org's stated reason is that Academic texts may have harder vocabulary or a more complex style (30 correct is about band 7 in Academic and band 6 in GT). [official: same ielts.org scoring page]
- Marking rules the auto-marker should mirror:
  - An answer longer than the stated word limit loses the mark; hyphenated words count as one word; numbers may be written as figures or words. [official: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening and https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading]
  - Incorrect spelling and grammar lose marks. [official: https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ (stated for General Training Reading)]
  - British and American spellings are both accepted, as long as the word is spelled correctly and one variety is used throughout. [official: IDP preparation article https://ielts.idp.com/prepare/article-ielts-how-to-spell ; the ielts.org format pages do not mention it] That answers written in capital letters are accepted is not stated on any page opened. [unverified-H: not on the ielts.org Listening and Reading format pages, the Cambridge test-format page or the IDP capitalisation article https://ielts.idp.com/prepare/article-capitalisation-when-to-use-big-letters-in-english]

**Writing** [unverified-H unless tagged]

- Marked by certificated examiners against four criteria per task. [official: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing] Each criterion is worth 25% of that task. [official: https://ielts.com.au/australia/results/ielts-band-scores/writing-band-score] The same IDP page says a Writing test is marked by between two and four examiners.
- Task 1: Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Task 2 swaps Task Achievement for Task Response. [official: https://ielts.org/cdn/Guides/ielts-writing-key-assessment-criteria.pdf]
- Each task is assessed independently and the task score is the average of its four criteria. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail] That examiners award a whole band (not a half band) for each criterion is not stated on any page opened. [secondary]
- Task 2 carries double weight. [official: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing]
- The reported Writing band is a whole or half band. [official: the worked examples on the ielts.org scoring page include Writing 5.5] That half bands for Writing and Speaking date from July 2007 could not be confirmed. [unverified-H: not on the ielts.org scoring page, about page, test-statistics page or teachers' guide, nor on the Cambridge test-format page]

**Speaking**

- 11-14 minute face-to-face interview in three parts (4-5, 3-4 and 4-5 minutes), recorded. [official: https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking]
- The candidate is rated on average performance across all parts of the test, not part by part. [official: https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf, note (ii)]
- Criteria, equally weighted: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. Their average gives the Speaking score. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]
- That each criterion gets a whole band is not stated on any page opened. [secondary]

**Rounding inside Writing and Speaking**

IELTS does not publish this: pass 3 found no rounding rule for criterion averages on the ielts.org scoring page, the Writing and Speaking key-assessment-criteria and band-descriptor PDFs, the Cambridge test-format page, or the IDP and ielts.com.au Writing and Speaking score pages. Former-examiner and coaching sources consistently report that a criterion mean that falls between half bands is rounded **down** (for example Speaking criteria 7, 7, 7, 6 = 6.75 is reported as 6.5), which is the opposite direction to overall-band rounding. [secondary] Treat any Writing or Speaking calculator as an estimate and say so in the UI.

### C. Overall band: rule and worked examples

Rule: average the four section bands; round to the nearest half band; exact .25 and .75 go up. [official: https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]

| Listening | Reading | Writing | Speaking | Mean | Overall | Status |
|---|---|---|---|---|---|---|
| 6.5 | 6.5 | 5.0 | 7.0 | 6.25 | **6.5** | [official] ielts.org "Test taker A"; also in the ielts.org teachers' guide |
| 6.5 | 6.5 | 5.5 | 6.0 | 6.125 | **6.0** | [official] ielts.org "Test taker C"; also in the teachers' guide |
| 4.0 | 3.5 | 4.0 | 4.0 | 3.875 | **4.0** | [official] ielts.org "Test taker B" |
| 4.0 | 4.5 | 4.0 | 4.0 | 4.125 | **4.0** | [official] ielts.com.au prints this as its "Test Taker B" (https://ielts.com.au/australia/results/band-score-calculation) |
| 6.5 | 6.0 | 6.0 | 7.0 | 6.375 | **6.5** | [official] IDP example (https://ielts.idp.com/canada/results/how-ielts-is-marked/ielts-score-calculator) |
| 7.0 | 6.5 | 6.5 | 7.0 | 6.75 | **7.0** | the four scores are ours; "6.75 becomes 7.0" is [official] on the same IDP page and on https://ielts.idp.com/nepal/results/scores |
| 7.5 | 7.0 | 6.0 | 6.5 | 6.75 | **7.0** | derived |
| 6.5 | 6.5 | 6.0 | 6.5 | 6.375 | **6.5** | derived (nearest half) |
| 7.0 | 6.5 | 6.5 | 6.5 | 6.625 | **6.5** | derived (nearest half) |
| 8.0 | 7.0 | 6.5 | 6.0 | 6.875 | **7.0** | derived (nearest whole) |
| 9.0 | 9.0 | 8.5 | 8.5 | 8.75 | **9.0** | derived |

Because section bands are multiples of 0.5, the mean is always a multiple of 0.125. The complete mapping of the fractional part is:

| Fraction of mean | .000 | .125 | .250 | .375 | .500 | .625 | .750 | .875 |
|---|---|---|---|---|---|---|---|---|
| Result | .0 | .0 | .5 | .5 | .5 | .5 | next .0 | next .0 |

Official worked examples now cover the .125 (down), .25 (up), .375 (up to the half), .75 (up) and .875 (up) cases. Only .625 (down to the half) has no printed example; it follows from "nearest half band". IDP and ielts.com.au add that a fraction below .25 or below .75 is rounded down, which is loosely worded but agrees with this map.

Conflicts noticed:

- Pass 1 reported that a British Council-hosted copy of the teachers' guide says a .25 mean rounds to the next *whole* band. The British Council site could not be read in pass 3, so this is still an anecdote. [unverified] The teachers' guide now on ielts.org carries no such slip: it gives the two examples above (6.25 to 6.5, 6.125 to 6). [official: https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf]
- Pass 1 reported an IDP page listing Listening band 8 as 25 correct. It was not reproduced: every IDP page opened in pass 3 gives 35 (global, Nepal, Canada, UAE, Nigeria, Egypt, Bangladesh, Vietnam and ielts.com.au), and the Canadian URL cited in pass 1 now redirects to a score calculator. [unverified; possibly fixed]
- Found in pass 3: General Training band 7 is 35 on ielts.org but 34 on some IDP pages; one IDP page prints "334"; ielts.org's comparison page prints CLB 4 Reading as 3.0 against canada.ca's 3.5; ielts.com.au's "Test Taker B" differs from ielts.org's; and the IDP Nepal overview lists 40 as the band 9 anchor where IDP's full tables say 39-40. Trust ielts.org for IELTS scoring and canada.ca for CLB, and treat partner pages as mirrors that can lag or contain typos.

### D. Writing band: computation and penalties

**Computation (estimate)**

1. Task band = mean of that task's four criterion bands.
2. Combined = (Task 1 + 2 × Task 2) ÷ 3.
3. Round to a half band. Direction unpublished; rounding down is the conservative choice.

| Task 1 | Task 2 | Weighted mean | Nearest half | Rounded down |
|---|---|---|---|---|
| 6.0 | 7.0 | 6.67 | 6.5 | 6.5 |
| 7.0 | 6.0 | 6.33 | 6.5 | 6.0 |
| 5.5 | 6.5 | 6.17 | 6.0 | 6.0 |
| 8.0 | 6.5 | 7.00 | 7.0 | 7.0 |
| 5.0 | 7.0 | 6.33 | 6.5 | 6.0 |

Teaching point: Task 2 pulls the Writing band twice as hard as Task 1, so a strong Task 1 only partly offsets a weak Task 2 (in the table, 8.0 and 6.5 still give 7.0, but 7.0 and 6.0 give 6.0-6.5). The recommended 20/40 minute split mirrors the weighting.

**Penalties** [official unless tagged: compared in pass 3 with the May 2023 descriptors at https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf, the key assessment criteria at https://ielts.org/cdn/Guides/ielts-writing-key-assessment-criteria.pdf and the format page https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing]

| Problem | What happens |
|---|---|
| Under length (Task 1 under 150 words, Task 2 under 250) | No fixed published deduction in the current descriptors. Official guidance says that a too-short answer may not show enough evidence of the language features needed for the higher bands; the descriptors also note at band 3 that the vocabulary shown may be inadequate because the response is significantly under length. |
| Extremely short | A response of 20 words or fewer is rated Band 1. |
| Off topic | Task Response/Achievement falls sharply: a tangential answer is described at band 4; content barely related to the task, or an entirely off-topic response, at band 2; wholly unrelated content at band 1 on that criterion. |
| Memorised essay | A wholly memorised response can be given Band 0. Memorised chunks are not credited as the writer's own language. |
| Copying the question | Words lifted from the prompt are discounted from the assessment. |
| Notes or bullet points | Penalised as an inappropriate format; answers must be full connected prose. |
| Plagiarism | Scripts that are partly or wholly plagiarised may be penalised; the Cambridge test-format page says "severely". |
| Task not attempted | Band 0 applies only when the candidate did not attend or attempt the question at all, wrote in a language other than English throughout, or is proven to have memorised the whole answer. Leaving one task blank devastates the Writing band, especially Task 2. |
| Over length | No penalty in itself, but a long Task 1 eats into Task 2 time and a very long Task 2 leaves no time to check and may drift off the question. |

A fixed "minus one band for under-length" rule is still repeated on many coaching sites. It reflects older practice and should not be presented as current. [secondary]

### E. Writing criteria: what separates bands 5 to 9 (own words)

Summarised from the public descriptors as updated May 2023. [official: all 25 cells compared in pass 3 with https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf (marked "Updated May 2023"); no cell needed changing. Where Task 1 and Task 2 wording differs, the Coherence and Cohesion row follows Task 2, which is the version that mentions paragraphing at bands 5 to 7]

**Task Achievement (Task 1)**

| Band | Distinguishing features |
|---|---|
| 9 | Every requirement fully and appropriately met; content lapses almost non-existent. |
| 8 | All requirements covered well. Academic: key features skilfully chosen, clearly presented and illustrated. GT: every bullet point clearly handled and extended. Only occasional small omissions. |
| 7 | Requirements covered with relevant, accurate content. Academic: clear overview, main trends or differences identified, data grouped sensibly, though illustration could go further. GT: clear purpose, consistent suitable tone. |
| 6 | Task addressed in a suitable format. Academic: an overview is attempted and key features are adequately highlighted with data. GT: purpose generally clear, small tone slips. Some detail irrelevant, inaccurate, missing or excessive. |
| 5 | Task only generally addressed. Academic: key features under-covered, detail recounted mechanically, perhaps no figures. GT: a bullet point is thin, purpose sometimes unclear, tone uneven. Detail dominates the big picture. |

**Task Response (Task 2)**

| Band | Distinguishing features |
|---|---|
| 9 | Question explored in depth; position clear, fully developed and directly responsive; ideas fully extended and well supported. |
| 8 | Question sufficiently addressed; clear, well-developed position; ideas relevant and well supported, with occasional lapses. |
| 7 | Main parts addressed; clear, developed position; main ideas extended and supported but may over-generalise or lose focus and precision. |
| 6 | Main parts addressed unevenly; position is relevant but conclusions may be unclear, unjustified or repetitive; some ideas underdeveloped; some support weak. |
| 5 | Question only partly addressed; a position exists but its development is unclear; ideas limited or underdeveloped, with irrelevant detail and repetition. |

**Coherence and Cohesion**

| Band | Distinguishing features |
|---|---|
| 9 | Effortless to follow; linking so natural it goes unnoticed; paragraphing skilful. |
| 8 | Easy to follow; logical sequencing; cohesion well managed with occasional lapses; paragraphing sufficient and appropriate. |
| 7 | Logical organisation with clear progression (only minor lapses); varied linking (including reference and substitution) used flexibly but with some over-use, under-use or error; paragraphing generally supports coherence, and ideas inside each paragraph follow a mostly logical order. [official: the pass-2 rewording matches the Task 2 band 7 descriptor in the May 2023 PDF; the Task 1 descriptor has no paragraphing statement at band 7] |
| 6 | Generally coherent with clear overall progression; linking helps but can be mechanical or faulty; referencing sometimes unclear or repetitive; paragraphing not always logical. |
| 5 | Some organisation but not wholly logical; little overall progression; sentences not smoothly linked; linkers limited or overused; paragraphing inadequate or missing. |

**Lexical Resource**

| Band | Distinguishing features |
|---|---|
| 9 | Wide vocabulary used with full flexibility, precision and natural sophistication; spelling and word-formation slips extremely rare. |
| 8 | Wide range used fluently for precise meaning; skilful uncommon and idiomatic items; occasional slips in word choice, collocation or spelling. |
| 7 | Enough range for some flexibility and precision; some less common items; awareness of style and collocation with some inappropriate choices; few spelling errors. |
| 6 | Adequate and appropriate; meaning clear despite restricted range or imprecision; risk-takers show more range with more errors; errors do not block communication. |
| 5 | Limited but just adequate; simple words accurate but little variety; frequent poor word choice, simplification and repetition; noticeable spelling errors cause some difficulty. |

**Grammatical Range and Accuracy**

| Band | Distinguishing features |
|---|---|
| 9 | Wide range used with full flexibility and control; punctuation and grammar appropriate throughout; errors extremely rare. |
| 8 | Wide range used flexibly and accurately; most sentences error-free; punctuation well managed; occasional non-systematic errors. |
| 7 | Variety of complex structures with some flexibility; good general control; frequent error-free sentences; a few persistent errors that do not impede. |
| 6 | Mix of simple and complex sentences with limited flexibility; complex structures less accurate; errors rarely impede communication. |
| 5 | Limited, repetitive range; complex sentences attempted but usually faulty; errors may be frequent and cause some difficulty; punctuation may be faulty. |

### F. Speaking criteria: what separates bands 5 to 9 (own words)

From the public Speaking band descriptors. [official: all 20 cells compared in pass 3 with https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf; no cell needed changing. The PDF's file metadata is dated 16-17 September 2025; it prints no revision date, so whether its wording differs from the 2023 version was not established]

**Fluency and Coherence**

| Band | Distinguishing features |
|---|---|
| 9 | Fluent; rare hesitation is about ideas, not language; fully coherent and suitably extended. |
| 8 | Fluent with very occasional repetition or self-correction; hesitation mostly content-related; topics developed coherently and relevantly. |
| 7 | Long turns without noticeable effort; some language-related hesitation or self-correction, often mid-sentence, without harming coherence; flexible use of connectives and discourse markers. |
| 6 | Willing and able to speak at length, but coherence is sometimes lost through hesitation, repetition or self-correction; range of connectives not always used appropriately. |
| 5 | Usually keeps going by relying on repetition, self-correction or slow speech; searches for basic words and grammar; overuses some connectives; simple speech fluent, complex speech breaks down. |

**Lexical Resource**

| Band | Distinguishing features |
|---|---|
| 9 | Total flexibility and precision in all contexts; sustained accurate, idiomatic language. |
| 8 | Wide resource used readily on all topics with precise meaning; skilful less-common and idiomatic items, occasional inaccuracies; effective paraphrase. |
| 7 | Flexible across a variety of topics; some less-common and idiomatic items; aware of style and collocation with some inappropriate choices; paraphrases effectively. |
| 6 | Enough vocabulary to discuss topics at length; some inappropriate word choice but meaning stays clear; generally paraphrases successfully. |
| 5 | Can discuss familiar and unfamiliar topics with limited flexibility; paraphrase attempts have mixed success. |

**Grammatical Range and Accuracy**

| Band | Distinguishing features |
|---|---|
| 9 | Structures precise and accurate throughout, apart from slips typical of native speakers. |
| 8 | Wide range used flexibly; most sentences error-free; occasional non-systematic errors; a few basic errors may remain. |
| 7 | Range of structures used flexibly; frequent error-free sentences; simple and complex sentences effective despite some errors; a few basic errors still persist [official: last clause, added in pass 2, is in the current PDF]. |
| 6 | Mix of short and complex forms with limited flexibility; frequent errors in complex structures that rarely impede communication. |
| 5 | Basic sentence forms fairly well controlled; complex structures limited, almost always contain errors and may need reformulating. |

**Pronunciation**

| Band | Distinguishing features |
|---|---|
| 9 | Full range of pronunciation features conveying precise, subtle meaning; connected speech sustained; effortless to understand; accent has no effect on intelligibility. |
| 8 | Wide range of features; appropriate rhythm sustained; flexible stress and intonation over long stretches with occasional lapses; easily understood; accent has minimal effect. |
| 7 | All the strengths of band 6 plus some, but not all, of band 8. |
| 6 | Range of features with variable control; chunking generally appropriate but rhythm can suffer; some effective stress and intonation, not sustained; occasional mispronunciations; generally understood without much effort. |
| 5 | All the strengths of band 4 plus some, but not all, of band 6. (Band 4: limited range of features, frequent rhythm lapses and mispronunciations, listener must make some effort.) |

Note that pronunciation bands 5 and 7 are defined only as "between" bands, and that accent itself is never penalised; intelligibility is.

### G. CEFR mapping

IELTS, drawing on Cambridge English research, places the boundaries at about B1 = 4.0, B2 = 5.5, C1 = 7.0 and C2 = 8.5 for the **overall** band. [official: https://ielts.org/organisations/ielts-for-organisations/compare-ielts/ielts-and-the-cefr] The page stresses that the mapping is an approximation: IELTS is not a level-based test, it predates the CEFR, its bands have never lined up exactly with CEFR transition points (bands 5, 6.5 and 8 are borderline), and the comparison is not a claim of exact equivalence. The official figure maps bands 4 to 9 only; nothing is said about how bands under 4 relate to A1 and A2.

UK Visas and Immigration applies the same numbers per component rather than to the overall band: 4.0 in each of the four components for B1, 5.5 for B2, 7.0 for C1. [official: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration] The C2 figure of 8.5 for UKVI is not on that page. [unverified-H]

Cambridge's own comparison document adds that a C1 Advanced grade C (180-192 on the Cambridge English Scale) is comparable to IELTS 6.5 or 7.0 and that 160-179 is comparable to IELTS 5.5 or 6.0. [official: https://www.cambridgeenglish.org/Images/461626-cambridge-english-qualifications-comparing-scores-to-ielts.pdf]

### H. Comparison with other tests

General caveats: every concordance is published by one test owner, the tests measure different things, and IELTS itself does not endorse other providers' tables. Present them as rough guides and always send learners to the receiving organisation's own stated requirement.

Pass 3 note (this section was outside the pass-3 focus; only what appeared on pages already open was recorded). ielts.org publishes its **own** comparison tables, based on IELTS-partner studies, and they do not match the Pearson and ETS tables below. [official: https://ielts.org/organisations/ielts-for-organisations/compare-ielts]

- PTE Academic overall, IELTS-partner study: IELTS 5.0 = 40.8, 5.5 = 45.4, 6.0 = 51.6, 6.5 = 58.5, 7.0 = 66.3, 7.5 = 74.6, 8.0 = 82.3, 8.5 = 88.1 (per-skill columns are also given).
- TOEFL iBT total, for tests taken **before January 2026 only**: IELTS 9.0 = 120, 8.5 = 115-119, 8.0 = 108-114, 7.5 = 100-107, 7.0 = 91-99, 6.5 = 81-90, 6.0 = 67-80, 5.5 = 51-66, 5.0 = 37-50, 4.5 = 26-36, 4.0 = 14-25.
- ielts.org states that ETS introduced a revised TOEFL iBT in January 2026 and that scores from then on should not be assumed comparable with earlier TOEFL iBT results or with IELTS Academic.
- If the app shows a comparison, decide deliberately which owner's table it uses and label it; the IELTS-partner and Pearson/ETS tables differ by several points at most bands.

**Cambridge English Scale** (Cambridge is an IELTS co-owner) [official for IELTS 5.0 to 7.5 (154, 162, 169, 176, 185, 191): https://www.cambridgeenglish.org/Images/461626-cambridge-english-qualifications-comparing-scores-to-ielts.pdf and the ielts.org comparison page above; the values for 4.0, 4.5 and 8.0 to 9.0 are not in either source and stay unverified-H]

| IELTS | 4.0 | 4.5 | 5.0 | 5.5 | 6.0 | 6.5 | 7.0 | 7.5 | 8.0 | 8.5 | 9.0 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Cambridge Scale | 142 | 147 | 154 | 162 | 169 | 176 | 185 | 191 | 200 | 205 | 209+ |

**TOEFL iBT, legacy 0-120 total** (ETS linking study) [unverified-H]

| IELTS | 9 | 8.5 | 8 | 7.5 | 7 | 6.5 | 6 | 5.5 | 5 | 4.5 | 0-4 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| TOEFL iBT | 118-120 | 115-117 | 110-114 | 102-109 | 94-101 | 79-93 | 60-78 | 46-59 | 35-45 | 32-34 | 0-31 |

**TOEFL iBT 2026 scale change** [unverified-L]: from 21 January 2026 TOEFL iBT reports each section and the total on a **1-6 scale in half-point steps**, aligned to CEFR, with the old 0-120 equivalent shown alongside during a roughly two-year transition. Recalled CEFR alignment: 6 = C2, 5-5.5 = C1, 4-4.5 = B2, 3-3.5 = B1. An IELTS comparison can therefore only be made via CEFR (for example TOEFL 4-4.5 ≈ IELTS 5.5-6.5); no direct official TOEFL-1-6-to-IELTS table was confirmed. Verify at ets.org before publishing any converter.

**PTE Academic** (Pearson concordance, 2020 revision) [unverified-H]

| IELTS | 4.5 | 5.0 | 5.5 | 6.0 | 6.5 | 7.0 | 7.5 | 8.0 | 8.5 | 9.0 |
|---|---|---|---|---|---|---|---|---|---|---|
| PTE Academic | 23 | 29 | 36 | 46 | 56 | 66 | 76 | 84 | 89 | not mapped |

Immigration authorities use their own equivalences, which differ from Pearson's (see Australia below). PTE changed its task set in August 2025; whether Pearson reissued the concordance was not checked.

**Duolingo English Test** (10-160) [unverified-H, table may have been revised]

| IELTS | 0-4 | 4.5 | 5 | 5.5 | 6 | 6.5 | 7 | 7.5 | 8 | 8.5-9 |
|---|---|---|---|---|---|---|---|---|---|---|
| DET | 10-60 | 65-75 | 80-90 | 95-100 | 105-115 | 120-125 | 130-135 | 140-145 | 150-155 | 160 |

### I. Canada: CLB and IELTS General Training

The CLB table in Key facts section 7 was checked in pass 3 against IRCC's Express Entry language page and IRCC's equivalency charts. [official: https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html (dated 2026-10-16) and https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements.html (dated 2026-06-23)] Points to convey, all confirmed on those two pages unless tagged:

- Only IELTS **General Training** is accepted; Academic is not. The other accepted English tests are CELPIP-General and PTE Core.
- **IELTS One Skill Retake is not accepted for Express Entry.** The IRCC manual page adds that the Economic Mobility Pathways Pilot is the only programme that accepts it for immigration purposes. (This answers an open question in earlier versions of this brief.)
- CLB is assigned per skill; there is no overall. The thresholds are not uniform: CLB 9 needs Listening 8.0 but 7.0 in the other three; CLB 10 needs Listening 8.5, Reading 8.0, Writing and Speaking 7.5.
- Minimums: Federal Skilled Worker CLB 7 in all four abilities (6.0 in every skill); Canadian Experience Class CLB 7 for TEER 0 or 1 jobs and CLB 5 for TEER 2 or 3; Federal Skilled Trades CLB 5 speaking and listening, CLB 4 reading and writing.
- CLB 9 in all four skills is the widely targeted threshold because the Comprehensive Ranking System doubles the skill-transferability maximum (50 points instead of 25) once all four abilities are at CLB 9 or more, compared with CLB 7 or more with at least one ability under CLB 9. [official: https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html (dated 2026-11-03)]
- Results must be less than two years old both when the Express Entry profile is completed and when the permanent-residence application is submitted; an application with expired results is refused.

Added by the pass-2 fact-check, from recall only, and outside the pass-3 focus. [unverified] Check each against canada.ca before use:

- PTE Core acceptance is recalled as starting on 30 January 2024. (Pass 3 confirmed that PTE Core is accepted now, but not the start date.)
- Since 1 November 2024, Post-Graduation Work Permit applicants are recalled to need language results as well: CLB 7 in all four skills for university degree graduates and CLB 5 for college and other programmes. Which IELTS module IRCC accepts for this purpose was not established and must be read from the PGWP page.
- The Student Direct Stream is recalled to have closed on 8 November 2024, so any content that quotes SDS IELTS thresholds is out of date.

### J. Australia: English level definitions

Long-standing IELTS definitions (applied to tests taken before 7 August 2025). [unverified-H]

| Level | IELTS requirement | Typical use |
|---|---|---|
| Functional | Average of at least 4.5 across the four components | Secondary applicants, avoiding the second instalment charge |
| Vocational | At least 5.0 in each component | Some employer-sponsored and training streams |
| Competent | At least 6.0 in each component | Baseline for points-tested skilled visas (0 points) |
| Proficient | At least 7.0 in each component | 10 points |
| Superior | At least 8.0 in each component | 20 points |

2024-2025 changes [unverified-L]:

- 23 March 2024: Student visa minimum rose from IELTS 5.5 to **6.0** overall (5.0 with a packaged English course, 5.5 for foundation/pathway programs); Temporary Graduate visa rose from 6.0 to **6.5 overall with at least 5.5 in each skill**, and the test-age window was cut to one year.
- 7 August 2025: Home Affairs introduced a new list of accepted tests (adding CELPIP General, LANGUAGECERT Academic and the Michigan English Test alongside IELTS, PTE Academic, TOEFL iBT, C1 Advanced and OET) and new per-skill score equivalences for tests taken from that date. PTE and TOEFL thresholds changed markedly. For IELTS, functional to proficient are believed unchanged, but the superior level may now use per-skill thresholds instead of a flat 8.0. **This could not be confirmed and must be read directly from immi.homeaffairs.gov.au.** Tests taken before 7 August 2025 are assessed under the old table while still valid.
- IELTS One Skill Retake results are accepted for most, but not all, Australian visa purposes. [unverified] The fact-check pass recalls that Home Affairs excluded One Skill Retake results for subclasses 476, 482 and 485 (which need all four scores from a single sitting); whether that exclusion survived the 7 August 2025 rules, and how it applies to the Skills in Demand visa that replaced subclass 482 in December 2024, was not established. Do not tell learners a retake result will be accepted without checking their visa subclass on immi.homeaffairs.gov.au.

### K. UK: visa requirements by CEFR level

Secure English Language Test scores for IELTS for UKVI (Academic or General Training). This section was outside the pass-3 focus. The A1 to C1 rows below, and the route rows marked "ielts.org", were confirmed against the IELTS partners' own UKVI page, which says its content is collated from gov.uk. [official: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration] The gov.uk route pages and the gov.uk list of approved tests (an attachment on `assets.publishing.service.gov.uk`, not reachable) were **not** opened, so re-check gov.uk before release. The gov.uk SELT guidance page was opened and confirms only that the IELTS SELT Consortium is an approved provider with "IELTS for UKVI" and "IELTS Life Skills", and that the required CEFR level depends on the route. [official: https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt]

| CEFR | IELTS for UKVI | Notes |
|---|---|---|
| A1 | IELTS Life Skills A1 (pass) | Speaking and Listening only |
| A2 | IELTS Life Skills A2 (pass) | Speaking and Listening only |
| B1 | 4.0 in each skill required, or Life Skills B1 where only speaking and listening are tested | |
| B2 | 5.5 in each required skill | |
| C1 | 7.0 in each required skill | |
| C2 | 8.5 in each required skill | [unverified-H]: not on the ielts.org UKVI page |

| Route | Level | Status |
|---|---|---|
| Skilled Worker (incl. Health and Care), Scale-up, High Potential Individual: first applications from 8 January 2026 | **B2** (5.5 each) | [official: ielts.org UKVI page; gov.uk not opened] changed from B1 |
| Skilled Worker, Health and Care, Scale-up: people already on the route before 8 January 2026 who are only extending | B1 (4.0 each) | [official: ielts.org UKVI page; gov.uk not opened]. The page states no such transitional rule for HPI, where B2 applies to all new applicants |
| Student, degree level and above | Equivalent to B2 (5.5 each; ordinary IELTS or IELTS for UKVI) | [official: ielts.org UKVI page; gov.uk not opened]. That universities may self-assess English instead of a SELT stays [unverified-H] |
| Student, below degree level | B1 (4.0 each, IELTS for UKVI) | [official: ielts.org UKVI page; gov.uk not opened] |
| Innovator Founder, Minister of Religion | B2 (5.5 each) | [official: ielts.org UKVI page; gov.uk not opened] |
| Partner or parent (Family visa): first visa / extension / settlement | A1 / A2 / B1, speaking and listening | [official: ielts.org UKVI page; gov.uk not opened] |
| Settlement and citizenship generally | B1 speaking and listening | [official: ielts.org UKVI page still lists B1 for indefinite leave to remain and British citizenship on 2026-11-27; gov.uk not opened]; the 2025 Immigration White Paper proposed raising settlement to B2 and adding requirements for adult dependants; implementation dates unconfirmed |

Ordinary IELTS and IELTS for UKVI are scored identically; the difference is the approved test centre and security procedures. The Home Office has also been procuring a single Home Office English Language Test to replace the current multi-provider model; its start date is unknown.

Notes from the fact-check pass, from recall only. [unverified]

- The B1 to B2 change is recalled as coming from the Statement of Changes to the Immigration Rules laid in mid-October 2025, taking effect for applications made on or after 8 January 2026. This agrees with the table above but was not re-read on gov.uk.
- Settlement: a Home Office "earned settlement" consultation in late 2025 is recalled to have proposed B2 as a settlement requirement, with changes intended to start phasing in from spring 2026. What was actually implemented, and when, is unknown to this brief. The "B1 for settlement" row may therefore already be out of date and must be checked before release.
- An English requirement for adult dependants of workers and students (starting at A1) was proposed in the 2025 White Paper; its implementation status is unknown.

### L. Changes 2024-2026 relevant to scoring

| Date | Change | Tag |
|---|---|---|
| May 2023 (baseline) | Writing band descriptors republished after a review of the Writing assessment criteria (the first draft of this brief gave the review period as 2019-2023; those years could not be confirmed) | [official: https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria (published 3 May 2023) and the PDF marked "Updated May 2023"]; review period [unverified] |
| Unknown date, before 2026-11-27 | The ielts.org General Training Reading band 7 anchor reads 35, where pass 1 recorded 34. The live page lists no General Training band 8 anchor; two IDP pages still show 34 for band 7 and 38 for band 8 | [official: live value 35 at https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail]; that ielts.org ever showed 34 rests on pass 1 and on those IDP pages, and the date of any change is unknown |
| September 2025 (file date) | The public Speaking band descriptors PDF on ielts.org was regenerated; no change to the content summarised in section F was found | [official: https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf]; whether any wording changed is not established |
| 23 March 2024 | Australia raised Student and Temporary Graduate IELTS minimums | [unverified-L] |
| 2024 (recalled as 30 January) | Canada began accepting PTE Core alongside IELTS GT and CELPIP; CLB table for IELTS unchanged | PTE Core accepted and CLB table as in section 7: [official: canada.ca pages cited in section 7]; start date [unverified-L] |
| 1 November 2024 | Canada: language results (CLB 7 or CLB 5 depending on programme) recalled as newly required for Post-Graduation Work Permit applications | [unverified] added by fact-check |
| 8 November 2024 | Canada: Student Direct Stream recalled as closed | [unverified] added by fact-check |
| 7 August 2025 | Australia: new accepted tests and score equivalences | [unverified-L] |
| Late 2025 | IELTS disclosed a technical fault that mis-scored a small share (about 1%) of Listening/Reading results between roughly August 2023 and September 2025; corrected results were issued | [unverified-L] |
| 8 January 2026 | UK: B2 for new Skilled Worker, Scale-up and HPI applicants | [official: https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration; gov.uk route pages not opened] |
| 21 January 2026 | TOEFL iBT moved to a 1-6 band scale | [unverified-L] for the exact day and the 1-6 scale; ielts.org confirms only that ETS introduced a revised TOEFL iBT in January 2026 with substantial changes to design and scoring [official: https://ielts.org/organisations/ielts-for-organisations/compare-ielts] |
| No change found | IELTS 9-band scale, overall rounding rule, Task 2 double weighting, Listening and Academic Reading anchors | [official: pages cited in Key facts sections 1 to 5] |

---

## Implications for the app

1. **Band calculator (Listening/Reading).** Input raw score 0-40 plus a test-type toggle (Academic/General Training for Reading). Output the band from the JSON table above with a permanent "approximate; the marks needed vary slightly between test versions" note (IELTS does not publish how large the variation is, so do not quote a figure such as "one mark"). Show the neighbouring band when the score is within one mark of a boundary. Pass 3 changed one threshold: Listening band 4 now starts at 11 correct, not 10; any code or test fixture that copied the earlier JSON needs the same change.
2. **Overall calculator.** Use the integer-based function above. Ship unit tests for all eight fractional cases and the worked examples in section C (6.25 → 6.5, 6.125 → 6.0, 3.875 → 4.0, 6.75 → 7.0).
3. **Target planner.** "I need overall 7.0": use `sum >= 4X - 1` to show the combinations that reach it and how many more correct answers each section needs.
4. **Writing estimator.** Self-assessment sliders per criterion per task, combined with Task 2 at double weight. Label the result "estimate", display it as a range, and round down by default behind a config flag so the rule can change if IELTS clarifies it.
5. **Criterion checklists.** Turn sections E and F into "Can I tick this?" checklists per band for self- and peer-marking. Use only our own wording; link out to the official descriptor PDFs rather than reproducing them.
6. **Penalty explainer.** A short myth-busting card: no fixed deduction for word count, but under 150/250 words rarely scores well; bullet points, copied prompts and memorised essays are penalised; 20 words or fewer is Band 1.
7. **Store bands as integers (band × 2)** and render with one decimal, to avoid floating-point drift.
8. **Immigration and comparison tools as versioned data.** Keep CLB, UK, Australia and other-test tables in JSON with `source`, `lastVerified` and `confidence` fields, rendered with the date and an official link. Do not hard-code them in components. Block release of any row still tagged unverified.
9. **CLB converter.** Per-skill input (GT only) returning the CLB per skill and the lowest CLB, with a highlight when one skill holds the learner back (commonly Listening for CLB 9). State next to it that IRCC does not accept IELTS One Skill Retake results for Express Entry and that results must be under two years old.
10. **Do not ship a TOEFL converter** until the 1-6 scale mapping is verified; if shipped, show both the new and legacy scales.
11. **Engagement.** A visual band ladder with plain-language band meanings, progress shown in half-band steps, and "one more correct answer gets you to band X" nudges based on the conversion table.
12. **Wording.** Say "estimated band" everywhere; never "your IELTS score".

## Open questions / uncertainty

Resolved by the direct-fetch pass (2026-11-27):

- Official pages have now been opened for the scoring core, CEFR and Canada CLB (see the last section).
- GT Reading band 7 anchor: **35** on the current ielts.org page.
- Listening band 4: **11-12** on every IDP page that publishes the full table.
- CEFR C2 boundary: 8.5 and above, with band 8 borderline, on the current ielts.org page.
- Canada: the CLB table is unchanged, and IRCC does **not** accept One Skill Retake results for Express Entry.
- Writing Coherence and Cohesion band 7 and Speaking Grammar band 7 match the current descriptor PDFs.
- The Writing descriptors PDF is still the May 2023 version. The Speaking descriptors PDF was regenerated in September 2025 (file date); its content matches section F.

Still open:

- No British Council page could be read (the site refuses automated clients), so British Council score tables and the British Council copy of the teachers' guide are unchecked.
- Listening rows below band 4, the General Training row for band 2.5 and all "below 2.5" rows have no official source.
- Writing and Speaking internal rounding (down versus nearest) is not officially published, and neither is the claim that each criterion is awarded in whole bands.
- The July 2007 date for half bands in Writing and Speaking has no official source in hand.
- Capital-letter answers being accepted in Listening and Reading: no official source in hand. (British and American spellings: now confirmed on an IDP page; see section B.)
- Whether the September 2025 Speaking descriptors file changed any wording compared with the 2023 file.
- Australia after 7 August 2025: exact IELTS thresholds per level, especially superior. A recollection of per-skill superior thresholds (Listening 8.5, Reading 8.0, Writing 7.5, Speaking 8.5) is unconfirmed and must not be used without checking.
- UK: the 8 January 2026 B2 change and its transitional rule are confirmed only through the ielts.org UKVI page; re-read the gov.uk route pages and Statements of Changes. Still unknown: the C2 = 8.5 figure for UKVI, any settlement or dependant changes, and the status of the Home Office English Language Test.
- TOEFL iBT 1-6 scale: confirm date, CEFR alignment and whether ETS publishes a direct IELTS comparison. (ielts.org confirms only that a revised TOEFL iBT started in January 2026 and warns against comparing its scores with IELTS.)
- PTE and Duolingo concordances: confirm current versions, and decide whether the app shows the IELTS-partner comparison tables on ielts.org or the Pearson and ETS ones (they differ; see section H).

Added by the pass-2 fact-check (2026-11-27), with pass-3 status:

- ~~Nothing in this brief has yet been checked against an opened official page.~~ No longer true for the scoring core, CEFR and Canada CLB (pass 3). It remains true for Australia, the other-test concordances from Pearson, ETS and Duolingo, and New Zealand.
- ~~Writing Coherence and Cohesion band 7 and Speaking Grammar band 7 were reworded from recall.~~ Both confirmed against the current PDFs in pass 3.
- Australia: which visa subclasses refuse One Skill Retake results after 7 August 2025.
- UK: whether settlement has moved from B1 to B2, and whether adult dependants now have an English requirement. (The ielts.org UKVI page still showed B1 for settlement on 2026-11-27; gov.uk was not read.)
- Canada: the Post-Graduation Work Permit language rule (levels, accepted IELTS module), the end of the Student Direct Stream and the PTE Core start date. Not checked in pass 3.
- New Zealand is not covered at all. Recalled only, and not to be used: Skilled Migrant Category around IELTS 6.5 overall; a lower threshold (about 4.0) introduced in April 2024 for lower-skilled Accredited Employer Work Visa roles. A sourced section from immigration.govt.nz is needed if the app targets NZ-bound learners.
- Scoring-adjacent topics missing from this brief and worth a sourced paragraph each: Enquiry on Results (re-mark window and fee refund) and how a One Skill Retake changes the overall band on the new report form. (How long results are treated as valid is now in Key facts section 1: IELTS recommends two years.)
- The two "conflicts noticed" in section C (a teachers' guide copy with a .25 wording slip, and a partner page showing Listening band 8 as 25) were still not found in pass 3: the British Council copy could not be read, and no IDP page opened shows 25. Treat them as anecdotes.
- The late-2025 mis-scoring disclosure: confirm dates, share of tests affected and which sections, from an IELTS partner statement, before the app mentions it to learners.

## Sources

Opened directly in the direct-fetch pass (2026-11-27). Each page returned HTTP 200 and was read in full for the facts it is cited for:

- https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail (anchors, overall-band rule and three examples, band labels, criteria names and weighting, two-year validity)
- https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring (organisation version of the same content; the older `/ielts-scoring-in-detail` organisation URL redirects here)
- https://ielts.org/organisations/ielts-for-organisations/compare-ielts (IELTS-partner comparisons with PTE Academic, CLB, Cambridge English Scale, TOEFL iBT)
- https://ielts.org/organisations/ielts-for-organisations/compare-ielts/ielts-and-the-cefr (CEFR text and figure)
- https://ielts.org/take-a-test/test-types (what Academic and General Training share)
- https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening , `.../ielts-academic-format-reading` , `.../ielts-academic-format-writing` , `.../ielts-academic-format-speaking` (marking summaries, word-limit rule, Task 2 weighting, Speaking timings)
- https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-writing (Task 2 weighting)
- https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration (UKVI scores by CEFR level and route)
- https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf (9 pages, "Updated May 2023"; the same document is also served at the `ielts-downloadable-assets` URL listed below)
- https://ielts.org/cdn/Guides/ielts-writing-key-assessment-criteria.pdf (4 pages)
- https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf (4 pages; file dated September 2025)
- https://ielts.org/cdn/ielts-guides/ielts-speaking-key-assessment-criteria.pdf (4 pages)
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf (24 pages; file dated August-September 2026)
- https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria (published 3 May 2023)
- https://ielts.org/researchers/our-research/test-statistics and https://ielts.org/about-ielts (searched for the July 2007 half-band statement; not found)
- https://ielts.com.au/australia/results/band-score-calculation (IDP Australia: rounding rule, examples, equal weighting; the older `/results/scores` URL redirects here)
- https://ielts.com.au/australia/results/ielts-band-scores/listening-band-score (full Listening table, bands 4-9)
- https://ielts.com.au/australia/results/ielts-band-scores/reading-band-score , `.../writing-band-score` , `.../speaking-band-score`
- https://ielts.idp.com/results/scores , https://ielts.idp.com/results/scores/listening , https://ielts.idp.com/results/scores/reading (IDP global)
- https://ielts.idp.com/nepal/results/scores and its `/listening`, `/reading`, `/writing`, `/speaking` sub-pages
- https://ielts.idp.com/canada/results/how-ielts-is-marked/ielts-score-calculator (rounding rule, examples, no pass or fail; the pass-1 URL `/canada/results/band-score-calculation` redirects here)
- https://ielts.idp.com/uae/results/scores/reading , and the same path for `nigeria`, `pakistan`, `kenya`, `ghana`, `egypt` (full Academic and General Training Reading tables), `bangladesh` (anchors only)
- https://ielts.idp.com/egypt/results/scores/listening , https://ielts.idp.com/vietnam/results/scores/listening (full Listening table), and the `bangladesh`, `canada`, `uae`, `nigeria` listening pages (anchors or prose only)
- https://ielts.idp.com/prepare/article-ielts-how-to-spell (British or American spelling accepted) and https://ielts.idp.com/prepare/article-capitalisation-when-to-use-big-letters-in-english (searched for a capital-letters rule; none given)
- https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ (Task 2 weighting, marking rules)
- https://www.cambridgeenglish.org/Images/461626-cambridge-english-qualifications-comparing-scores-to-ielts.pdf (Cambridge English Scale against IELTS 5.0-7.5)
- https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html (date modified 2026-10-16)
- https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements.html (date modified 2026-06-23)
- https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html (date modified 2026-11-03)
- https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt (provider list only; score list is an attachment that could not be opened)

Tried in the direct-fetch pass and not readable:

- https://takeielts.britishcouncil.org/ , https://takeielts.britishcouncil.org/results/how-is-ielts-assessed , `/take-ielts/results` , `/take-ielts/test-format` , `/results/one-skill-retake` and `/teach-ielts/test-information/ielts-scores-explained` (HTTP 403 "Access Denied" from the site to curl; on a later retry the WebFetch tool could not resolve the host and curl got an empty reply. No proxy, archive or scraping workaround was used)
- https://assets.publishing.service.gov.uk/ (gov.uk attachments, including the list of approved Secure English Language Tests; outside the session network allow-list)
- https://ieltsidpindia.com/ (where `ielts.idp.com/india/...` redirects; outside the allow-list)
- https://ielts.org/about-ielts/history-of-ielts and https://ielts.idp.com/new-zealand/results/scores/reading (guessed URLs; HTTP 404)
- https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements/test-equivalency-charts.html (guessed URL; HTTP 404. The charts are on the parent page listed above)

Consulted in pass 1 (search-result extracts only; pages not opened in that pass):

- https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail (official: anchors, rounding rule, examples)
- https://ielts.org/organisations/ielts-for-organisations/ielts-scoring-in-detail (official)
- https://www.ielts.org/en-us/for-test-takers/how-ielts-is-scored (official)
- https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria (official: May 2023 update)
- https://ielts.org/researchers/our-research/research-reports/ielts-writing-scales-review-and-update-summary-overview (official)
- https://ielts.org/cdn/Research/ielts-writing-scales-review-and-update-summary-overview-clark-et-al-2023.pdf (official)
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf (official)
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf (official)
- https://takeielts.britishcouncil.org/results/how-is-ielts-assessed (official partner)
- https://takeielts.britishcouncil.org/sites/default/files/ielts_guide_for_teachers.pdf (official partner; contains the .25 wording error)
- https://examservice.britishcouncil.org.tw/en/BritishCouncil-Band-Descriptors (official partner mirror)
- https://kazakhstan.britishcouncil.org/exam/ielts/results/how-ielts-score-calculated (official partner)
- https://ielts.idp.com/nepal/results/scores (official partner)
- https://ielts.idp.com/canada/results/band-score-calculation (official partner)
- https://ielts.com.au/australia/results/scores (official partner)
- https://ielts.com.au/australia/results/ielts-band-scores/listening-band-score (official partner)
- https://ieltstutors.org/listening-band-scores/ (secondary)
- https://ieltstutors.org/reading-band-scores/ (secondary)
- https://prepedu.com/en/blog/ielts-listening-band-scores (secondary)
- https://edvoy.com/exams/ielts-listening-band-score/ (secondary)
- https://galvanizetestprep.com/ielts-reading-band-score/ (secondary)
- https://ieltsbeacon.com/ielts-band-scores/reading/ (secondary)

Still to verify (not opened in any pass; URLs recalled and may have moved):

- https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language
- https://www.gov.uk/skilled-worker-visa/knowledge-of-english
- https://www.gov.uk/student-visa/knowledge-of-english
- the gov.uk list of approved Secure English Language Tests (attachment linked from the SELT guidance page; hosted on assets.publishing.service.gov.uk)
- https://www.ets.org/toefl (score scale and comparison pages)
- https://www.pearsonpte.com (score comparison / concordance)
- https://englishtest.duolingo.com/institutions/scores
- https://www.cambridgeenglish.org/exams-and-tests/cambridge-english-scale/ (opened in pass 3, but the IELTS values for 4.0, 4.5 and 8.0-9.0 sit behind an interactive converter and were not read)
- https://www.immigration.govt.nz (New Zealand English requirements; not covered by this brief)
- gov.uk Statements of Changes to the Immigration Rules (for the B1 to B2 change and any settlement changes)
- any British Council page (takeielts.britishcouncil.org refuses automated clients)

URL note: the pass-1 list gave the Canada page as `.../express-entry/documents/language-requirements/language-testing.html`. That address still works but redirects to https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html, which is the page opened in pass 3.

## Verification log

Independent fact-check pass (pass 2), 2026-11-27. **Kept as a record of that pass. Its "unverified" verdicts and "not opened" URLs are superseded, row by row, by the "Direct-fetch verification (2026-11-27)" section that follows it.** Two pass-2 findings were overturned there: row 4 (the General Training band 7 anchor is 35, not 34) and row 5 (Listening band 4 is 11-12, not 10-12).

**How to read the verdicts.** Live checking was impossible in this pass: fetches of ielts.org, www.canada.ca, immi.homeaffairs.gov.au and www.gov.uk failed because the hosts are outside the session allow-list, and the run's shared web-search budget was already exhausted (zero results returned). So:

- **confirmed** is used only where the claim is arithmetic or internal consistency and was recomputed by script.
- **corrected** means the brief's text was changed in this pass (from the checker's recall or to remove an overstatement); the new text is itself tagged [unverified].
- **unverified** means no live source was reached. "Recall agrees" means the checker's independent memory of the official source gives the same figure; that lowers the chance of a transcription error but is not verification. "No recall" means the checker has no independent knowledge either way.

The URL column gives the official page where each claim should be checked. **None of these URLs was opened in this pass.**

| # | Claim checked | Verdict | Where to check (not opened) |
|---|---|---|---|
| 1 | Results reported on a 0-9 scale in whole and half bands for four sections plus an overall band; no pass/fail | unverified (recall agrees) | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 2 | Listening anchors: 35 = band 8, 30 = 7, 23 = 6, 16 = 5 | unverified (recall agrees on all four) | same page |
| 3 | Academic Reading anchors: 35 = band 8, 30 = 7, 23 = 6, 15 = 5 | unverified (recall agrees on all four) | same page |
| 4 | General Training Reading anchors: 34 = band 7, 30 = 6, 23 = 5, 15 = 4 | unverified (recall agrees, including 34 rather than 35 for band 7) | same page |
| 5 | Full approximate table and the JSON thresholds (three columns, bands 2.5-9) | confirmed for internal consistency only: JSON equals the table, ranges are contiguous with no gaps or overlaps, every official anchor lands in the stated band. The non-anchor rows themselves stay [secondary]; recall agrees they match the commonly circulated table | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail and partner pages |
| 6 | Overall band = mean of four sections, to the nearest half band; .25 goes up to the half band, .75 up to the whole band | unverified (recall agrees) | same page |
| 7 | `overallBand()` implements that rule; shortcut "sum of four bands at least 4X - 1" | confirmed by computation: zero mismatches over all 130,321 combinations of four section bands | n/a (computed) |
| 8 | Nine worked examples in section C and the eight-case fraction map | confirmed arithmetic (every mean and result recomputed). That the first three are the examples printed by IELTS is unverified (recall agrees) | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 9 | Writing: four equally weighted criteria per task; Task 2 counts double | unverified (recall agrees) | same page |
| 10 | Writing estimate table (weighted mean, nearest half, rounded down) | confirmed arithmetic for all five rows | n/a (computed) |
| 11 | Internal rounding of Writing and Speaking is not published; coaching sources report rounding down (7, 7, 7, 6 gives 6.5) | unverified (recall agrees that IELTS does not publish it; arithmetic 6.75 confirmed) | no official source exists |
| 12 | Writing descriptors republished May 2023, scoring model unchanged | unverified (recall agrees). Review period "2019-2023" **corrected**: softened to "multi-year", years flagged | https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria |
| 13 | Half bands for Writing and Speaking since July 2007 | unverified (recall agrees) | ielts.org history/research pages |
| 14 | 20 words or fewer = Band 1; Band 0 only for no attempt, not in English, or proven memorisation; copied prompt words discounted | unverified (recall agrees with the May 2023 descriptors) | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf |
| 15 | No fixed published deduction for under-length answers; official pages only say short answers are penalised | unverified (recall agrees) | same PDF and the ielts.org test-format pages |
| 16 | Writing criteria summaries, bands 5-9 (section E, 25 cells) | 24 cells unverified (recall agrees). **corrected**: Coherence and Cohesion band 7 carried the pre-2023 "clear central topic in each paragraph" idea; replaced with the paragraphing wording recalled from the 2023 version | same PDF |
| 17 | Speaking criteria summaries, bands 5-9 (section F, 20 cells) | 19 cells unverified (recall agrees). **corrected**: Grammar band 7 was missing the "a few basic errors persist" point | ielts.org Speaking band descriptors PDF |
| 18 | Band labels 0-9 (Expert user ... Did not attempt) | unverified (recall agrees on all ten) | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 19 | Statement that marks needed vary slightly between versions, given as a direct quotation | **corrected**: the wording could not be confirmed, so the quotation marks were removed and the point paraphrased | same page |
| 20 | CEFR mapping: B1 4.0-5.0, B2 5.5-6.5, C1 7.0-8.0, C2 8.5-9.0; 7.0 advised for confidence in C1 | unverified (recall agrees) | ielts.org "IELTS and the CEFR" page; https://www.cambridgeenglish.org |
| 21 | Canada CLB table for IELTS General Training, CLB 4-10 (28 cells) | unverified (recall agrees on all 28 cells) | https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-requirements/language-testing.html |
| 22 | Canada: GT only; FSW CLB 7; CEC CLB 7 (TEER 0/1) or 5 (TEER 2/3); FST CLB 5 speaking/listening and 4 reading/writing; results under two years old | unverified (recall agrees) | canada.ca Express Entry eligibility pages |
| 23 | Canada accepted PTE Core from 2024 | unverified (recall agrees; recalled date 30 January 2024 added and flagged) | canada.ca language-testing page |
| 24 | UK: IELTS for UKVI B1 = 4.0, B2 = 5.5, C1 = 7.0, C2 = 8.5; Life Skills at A1, A2, B1 | unverified (recall agrees) | https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt |
| 25 | UK: B2 for first-time Skilled Worker, Scale-up and HPI applications from 8 January 2026; B1 kept for people already on the route | unverified (recall agrees on date, routes and transitional rule) | https://www.gov.uk/skilled-worker-visa/knowledge-of-english |
| 26 | UK other routes: Student B2 (degree) / B1 (below degree); partner A1 / A2 / B1; settlement B1 | unverified (recall agrees for the position up to early 2026). Settlement row flagged as possibly superseded by the "earned settlement" reforms; note added | gov.uk route pages and Statements of Changes |
| 27 | Australia legacy definitions: functional average 4.5; vocational 5.0 each; competent 6.0; proficient 7.0; superior 8.0; points 0 / 10 / 20 | unverified (recall agrees) | https://immi.homeaffairs.gov.au/help-support/meeting-our-requirements/english-language |
| 28 | Australia 23 March 2024: Student 6.0 (5.0 packaged, 5.5 pathway); Temporary Graduate 6.5 with 5.5 minimum; one-year test window | unverified (recall agrees) | same site, subclass 500 and 485 pages |
| 29 | Australia 7 August 2025: new accepted-test list (CELPIP General, LANGUAGECERT Academic, MET added) and new equivalences | unverified (recall agrees on the date and the added tests). Post-change IELTS thresholds per level, especially superior: still unknown, no usable recall; remains a release blocker | same site |
| 30 | Australia: One Skill Retake accepted "for most visa purposes" | **corrected**: qualified with the recalled exclusion of subclasses 476, 482 and 485, flagged [unverified] | same site |
| 31 | Cambridge English Scale row (IELTS 4.0-9.0 = 142 ... 209+) | unverified (recall agrees on all 11 values) | https://www.cambridgeenglish.org/exams-and-tests/cambridge-english-scale/ |
| 32 | TOEFL iBT legacy 0-120 comparison row | unverified (recall agrees on all 11 ranges) | https://www.ets.org/toefl |
| 33 | TOEFL iBT reports on a 1-6 half-point scale from 21 January 2026, with CEFR alignment and a transition period showing the old scale | unverified (recall agrees on date and scale; no recall of an official direct IELTS table) | https://www.ets.org/toefl |
| 34 | PTE Academic concordance row (2020 revision) | unverified (recall agrees on all nine values; whether Pearson reissued it after the August 2025 test change is unknown) | https://www.pearsonpte.com |
| 35 | Duolingo English Test row | unverified (recall agrees with the 2022 table; possible later revision not excluded) | https://englishtest.duolingo.com/institutions/scores |
| 36 | Late 2025: IELTS disclosed a fault that mis-scored roughly 1% of tests (Listening/Reading) taken between about August 2023 and September 2025 | unverified (recall agrees in outline; exact figures not confirmed) | IELTS partner statements on ielts.org / britishcouncil.org / idp.com |
| 37 | Section D teaching point "a weak Task 2 cannot be rescued by a strong Task 1" | **corrected**: contradicted by the brief's own table (8.0 and 6.5 gives 7.0); reworded | n/a (internal) |
| 38 | Implication 1: "real tests vary by about one mark either way" | **corrected**: no source for the size of the variation; reworded to "vary slightly" | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 39 | Two "conflicts noticed" (teachers' guide .25 slip; partner page showing 25 for Listening band 8) | unverified (no recall; pages not re-located); tagged in the text | https://takeielts.britishcouncil.org/sites/default/files/ielts_guide_for_teachers.pdf |

Totals: 39 claims examined. Confirmed by computation: 4 (rows 5, 7, 8, 10; row 5 for internal consistency only). Corrected or softened in the text: 7 (rows 12, 16, 17, 19, 30, 37, 38). Unverified against any live source: all remaining rows, and every corrected row's replacement text.

To complete this log, a future run needs the hosts listed at the top of the brief on the network allow-list and an unspent web-search budget.

## Direct-fetch verification (2026-11-27)

Pass 3. Each source below was opened directly on 2026-11-27 and returned HTTP 200, and the fact was compared with the page text (for the CEFR page, with the figure as well). This section supersedes the pass-2 Verification log wherever the two disagree; the last column names the pass-2 row each line replaces. The ielts.org scoring page (S1) was downloaded again at the end of the pass and was byte-for-byte identical to the first copy, so the anchors below are those on the live page that day.

Verdicts: **confirmed** = an official page states it; **corrected** = the brief was wrong or claimed more than the source says, and the text above now carries the fixed version; **still unverified** = no official page that could be opened states it (the pages tried are named).

Source key (all opened in this pass):

| Key | URL |
|---|---|
| S1 | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| S2 | https://ielts.org/organisations/ielts-for-organisations/understanding-ielts-scoring |
| S3 | https://ielts.com.au/australia/results/ielts-band-scores/listening-band-score |
| S4 | https://ielts.idp.com/egypt/results/scores/listening and https://ielts.idp.com/vietnam/results/scores/listening |
| S5 | https://ielts.idp.com/uae/results/scores/reading (identical tables at the `nigeria`, `pakistan`, `kenya`, `ghana` and `egypt` versions of the same path) |
| S6 | https://ielts.com.au/australia/results/ielts-band-scores/reading-band-score |
| S7 | https://ielts.idp.com/bangladesh/results/scores/reading and https://ielts.idp.com/nepal/results/scores/reading |
| S8 | https://ielts.com.au/australia/results/band-score-calculation |
| S9 | https://ielts.idp.com/canada/results/how-ielts-is-marked/ielts-score-calculator |
| S10 | https://ielts.idp.com/nepal/results/scores |
| S11 | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing and https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-writing |
| S12 | https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/ |
| S13 | https://ielts.com.au/australia/results/ielts-band-scores/writing-band-score |
| S14 | https://ielts.org/cdn/Guides/ielts-writing-key-assessment-criteria.pdf |
| S15 | https://ielts.org/cdn/ielts-guides/ielts-speaking-key-assessment-criteria.pdf |
| S16 | https://ielts.idp.com/nepal/results/scores/speaking |
| S17 | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf |
| S18 | https://ielts.org/organisations/ielts-for-organisations/compare-ielts/ielts-and-the-cefr |
| S19 | https://www.canada.ca/en/immigration-refugees-citizenship/corporate/publications-manuals/operational-bulletins-manuals/standard-requirements/language-requirements.html (IRCC equivalency charts, modified 2026-06-23) |
| S20 | https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html (modified 2026-10-16) |
| S21 | https://ielts.org/organisations/ielts-for-organisations/compare-ielts |
| S22 | https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html (modified 2026-11-03) |
| S23 | https://ielts.org/take-a-test/test-types |
| S24 | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking |
| S25 | https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf |
| S26 | https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf |
| S27 | https://ielts.org/news-and-insights/ielts-writing-band-descriptors-and-key-assessment-criteria |
| S28 | https://ielts.org/researchers/our-research/test-statistics and https://ielts.org/about-ielts |
| S29 | https://ielts.org/take-a-test/test-types/ielts-tests-for-uk-visas-and-immigration |
| S30 | https://ielts.idp.com/prepare/article-ielts-how-to-spell |

### Raw score to band

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 1 | Listening anchors: 16, 23, 30 and 35 correct for bands 5, 6, 7 and 8, given as the average marks at each band | confirmed | S1, S2 | 2 |
| 2 | Academic Reading anchors: 15, 23, 30 and 35 for bands 5, 6, 7 and 8 | confirmed | S1, S2 | 3 |
| 3 | General Training Reading anchors: 15, 23 and 30 for bands 4, 5 and 6 | confirmed | S1, S2, S6 | 4 |
| 4 | General Training Reading band 7 anchor | **corrected**: 35, not 34. S7 still prints the older 34 (with 38 for band 8; the Nepal page shows the typo "334") | S1, S2, S6 | 4 |
| 5 | The marks needed for a band vary slightly between test versions | confirmed (paraphrased; no quotation) | S1 | 19 |
| 6 | That variation exists because versions are statistically equated for difficulty | **corrected** from [official] to still unverified (unverified-H): not stated on any page tried | tried S1, S2, S17, S28 | - |
| 7 | General Training Reading needs more correct answers than Academic for the same band | confirmed; the reason was **corrected** from "GT texts are easier" to IELTS's own explanation (Academic texts may have harder vocabulary or a more complex style) | S1 | - |
| 8 | Listening table, bands 4.5 to 9.0 (39-40 down to 13-15) | confirmed; upgraded from [secondary] | S3, S4 | 5 |
| 9 | Listening band 4.0 | **corrected**: 11-12, not 10-12. JSON threshold changed from 10 to 11 and the band 3.5 row widened to 8-10 | S3, S4 | 5 |
| 10 | Listening bands 3.5, 3.0, 2.5 and below 2.5 | still unverified ([secondary]): no official page publishes Listening rows below band 4 | tried S1, S2, S3, S4, https://ielts.idp.com/results/scores/listening and the `bangladesh`, `canada`, `ghana`, `ireland`, `kenya`, `malaysia`, `nepal`, `nigeria`, `pakistan`, `philippines`, `singapore` and `uae` versions of `https://ielts.idp.com/<country>/results/scores/listening` | 5 |
| 11 | Academic Reading table, bands 2.5 to 9.0 (14 rows, 39-40 down to 4-5) | confirmed; upgraded from [secondary] | S5 | 5 |
| 12 | General Training Reading table, bands 3.0 to 9.0 (13 rows, 40 down to 9-11) | confirmed; upgraded from [secondary] | S5 | 5 |
| 13 | General Training band 2.5 (6-8) and every "below 2.5" row | still unverified ([secondary]) | tried S5, S6, S7, https://ielts.idp.com/results/scores/reading and the `canada`, `ireland`, `malaysia`, `philippines`, `singapore` and `vietnam` reading pages | 5 |
| 14 | British Council versions of the three tables | still unverified | tried the takeielts.britishcouncil.org pages listed under Sources (HTTP 403, later unresolvable or an empty reply) | - |
| 15 | Pass-1 report of an IDP page showing 25 correct for Listening band 8 | still unverified; not reproduced, every IDP page opened gives 35 | S1, S3, S4, S10 and the pages in row 10 | 39 |
| 16 | JSON equals the section 3 table; ranges are contiguous; every official anchor lands in its stated band | confirmed by script after the corrections: 0 mismatches over the 99 raw-score values published in S3 to S5, and 0 between the table and the JSON | n/a (computed) | 5 |

### Overall band, Writing weighting and half bands

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 17 | Overall band = mean of the four section bands rounded to the nearest half band | confirmed | S1, S8, S9 | 6 |
| 18 | A mean ending in .25 rounds up to the next half band; one ending in .75 rounds up to the next whole band | confirmed | S1, S8, S9, S10 | 6 |
| 19 | The four sections are weighted equally | confirmed (S8 says so; S1 says only "average") | S8 | - |
| 20 | 6.5 / 6.5 / 5.0 / 7.0: mean 6.25, overall 6.5 | confirmed (ielts.org "Test taker A") | S1, S17 | 8 |
| 21 | 4.0 / 3.5 / 4.0 / 4.0: mean 3.875, overall 4.0 | confirmed (ielts.org "Test taker B"); upgraded from unverified-H | S1 | 8 |
| 22 | 6.5 / 6.5 / 5.5 / 6.0: mean 6.125, overall 6.0 | confirmed (ielts.org "Test taker C") | S1, S17 | 8 |
| 23 | 4.0 / 4.5 / 4.0 / 4.0: mean 4.125, overall 4.0 | confirmed; new example added from IDP Australia | S8 | - |
| 24 | 6.5 / 6.0 / 6.0 / 7.0: mean 6.375, overall 6.5 | confirmed; new example added from IDP | S9 | - |
| 25 | A 6.75 mean becomes 7.0 | confirmed | S9, S10 | 8 |
| 26 | `overallBand()` and the "sum at least 4X - 1" shortcut reproduce all six official examples | confirmed by script | n/a (computed) | 7 |
| 27 | A British Council copy of the teachers' guide says .25 rounds to the next whole band | still unverified: the British Council copy (https://takeielts.britishcouncil.org/sites/default/files/ielts_guide_for_teachers.pdf) gave an empty reply. The ielts.org copy has no such slip | S17 | 39 |
| 28 | Task 2 counts twice as much as Task 1 | confirmed. Source **corrected**: "twice" is on the Writing format pages; the scoring page and the key-criteria PDF say only that Task 2 "carries more weight" | S11, S12, S13 (S1 and S14 for "more weight") | 9 |
| 29 | Writing: each task assessed independently on four equally weighted criteria (25% each); the task score is their average | confirmed | S1, S13 | 9 |
| 30 | Speaking: one examiner, face to face; four criteria of equal weight averaged; performance rated across the whole test, not part by part | confirmed; upgraded from unverified-H | S1, S24, S25 | - |
| 31 | Listening and Reading are reported in whole and half bands | confirmed | S1 | 1 |
| 32 | Writing is reported in whole and half bands | confirmed through the worked examples (Writing 5.5) | S1 | - |
| 33 | Speaking runs from band 0 to 9 in whole and half bands | confirmed | S16 | - |
| 34 | Half bands for Writing and Speaking have been reported since July 2007 | still unverified (unverified-H) | tried S1, S12, S17, S28; https://ielts.org/about-ielts/history-of-ielts returned 404 | 13 |
| 35 | Examiners award a whole band (never a half band) for each Writing or Speaking criterion | still unverified; tag lowered to [secondary] (the Speaking line had been unverified-H) | tried S1, S13, S14, S15, S25, S26 | - |
| 36 | A criterion mean between half bands is rounded down | still unverified ([secondary]); IELTS publishes no such rule | tried S1, S12, S13, S14, S15, S16, S25, S26 and https://ielts.com.au/australia/results/ielts-band-scores/speaking-band-score | 11 |
| 37 | Writing estimator `(task1 + 2 × task2) / 3` | weighting confirmed (row 28); the arithmetic and any rounding stay [secondary] | S11 | 10 |

### Scale, band labels and criteria names

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 38 | Nine-band scale, bands 1 to 9 plus band 0 for no attempt; a band for each section and an overall band | confirmed | S1 | 1 |
| 39 | No pass or fail; each organisation sets its own required bands | confirmed; upgraded from unverified-H | S9, S2 | 1 |
| 40 | Academic and General Training share Listening and Speaking and are reported on the same scale | confirmed; upgraded from unverified-H | S23, S1 | - |
| 41 | Labels for bands 9 to 1: Expert user, Very good user, Good user, Competent user, Modest user, Limited user, Extremely limited user, Intermittent user, Non-user | confirmed. S1 now shows a short "skill level" form (Expert, Very good, ...); the "... user" form is in S17 and on the IDP pages (S4, S5, S6) | S1, S17, S4, S5, S6 | 18 |
| 42 | Band 0 label | **corrected**: "Did not attempt the test" (the brief had "Did not attempt") | S1 | 18 |
| 43 | Plain-language band meanings in section A | confirmed against the official descriptions (own words) | S1, S4 | 18 |
| 44 | Writing criteria: Task Achievement (Task 1) or Task Response (Task 2); Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy | confirmed | S1, S14 | 9 |
| 45 | Speaking criteria: Fluency and Coherence; Lexical Resource; Grammatical Range and Accuracy; Pronunciation | confirmed | S1, S15, S16 | - |
| 46 | Writing band descriptors republished in May 2023 | confirmed | S26 (marked "Updated May 2023"), S27 (dated 3 May 2023) | 12 |
| 47 | The May 2023 revision left the scoring model unchanged | **corrected** from [official] to still unverified (unverified-H): neither page says so | tried S26, S27 | 12 |
| 48 | IELTS recommends treating results as valid for two years | confirmed (new) | S1 | - |

### CEFR

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 49 | Overall band to CEFR: B1 4.0-5.0, B2 5.5-6.5, C1 7.0-8.0, C2 8.5-9.0 | confirmed (text and figure) | S18, S17 | 20 |
| 50 | 8.5 and above is C2 and band 8 is borderline; the C1 threshold lies between 6.5 and 7.0, so 7.0 is suggested for confidence in C1; band 5 is borderline B1/B2 | confirmed | S18 | 20 |
| 51 | The figure relates overall bands only and is not a claim of exact equivalence | confirmed | S18 | - |
| 52 | Bands under 4.0 | **corrected**: the brief said IELTS "is not designed to separate" A1 and A2; S18 says nothing of the kind, its figure simply stops at band 4 | S18 | - |
| 53 | UKVI per-skill scores: B1 4.0, B2 5.5, C1 7.0 | confirmed | S29 | 24 |
| 54 | UKVI C2 = 8.5 | still unverified (unverified-H) | tried S29 and https://www.gov.uk/guidance/prove-your-english-language-abilities-with-a-secure-english-language-test-selt (the score list is an attachment on assets.publishing.service.gov.uk, not reachable) | 24 |

### Canada CLB (IELTS General Training)

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 55 | CLB 4 to 10 table, all four skills (28 cells, as in Key facts section 7) | confirmed, all 28 cells, on both pages | S19, S20 | 21 |
| 56 | The top row is "10 and above" and shown as ranges up to 9.0 on the Express Entry page | confirmed (new) | S20 | - |
| 57 | CLB 4 Reading = 3.5 | confirmed on canada.ca. Conflict: ielts.org's comparison page prints 3.0; the canada.ca value is kept | S19, S20 (S21 conflicting) | 21 |
| 58 | Only IELTS General Training is accepted; the other English tests are CELPIP-General and PTE Core | confirmed | S19, S20 | 22, 23 |
| 59 | IELTS One Skill Retake is not accepted for Express Entry; the Economic Mobility Pathways Pilot is the only programme that accepts it | confirmed (new) | S20, S19 | - |
| 60 | Minimums: FSW CLB 7 in all four; CEC CLB 7 (TEER 0 or 1) or CLB 5 (TEER 2 or 3); FST CLB 5 speaking and listening, CLB 4 reading and writing | confirmed | S20 | 22 |
| 61 | Results must be under two years old when the profile is made and when the application is submitted | confirmed | S20 | 22 |
| 62 | CLB 9 or more in all four abilities doubles the skill-transferability maximum (50 instead of 25 points) | confirmed (new) | S22 | - |
| 63 | PTE Core accepted from 30 January 2024 | still unverified: acceptance confirmed, the start date is not on S19 or S20 | tried S19, S20 | 23 |

### Also confirmed on the same pages (outside the focus list)

| # | Fact | Verdict | Source | Pass-2 row |
|---|---|---|---|---|
| 64 | Answers over the word limit lose the mark; hyphenated words count as one; numbers may be figures or words; no deduction for wrong answers | confirmed | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-listening , https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading , S4, S6 | - |
| 65 | Incorrect spelling and grammar lose marks | confirmed | S12 | - |
| 66 | British and American spellings are both accepted if used consistently | confirmed in the continuation of this pass; upgraded from unverified-H | S30 | - |
| 67 | Answers in capital letters are accepted | still unverified (unverified-H) | tried the two ielts.org format pages in row 64, S12 and https://ielts.idp.com/prepare/article-capitalisation-when-to-use-big-letters-in-english | - |
| 68 | Writing penalties (20 words or fewer = Band 1; Band 0 conditions; copied prompt words discounted; no fixed under-length deduction) | confirmed; plagiarism and off-topic wording tightened to match the sources | S26, S14, S11, S12 | 14, 15 |
| 69 | Writing descriptor summaries (25 cells) and Speaking descriptor summaries (20 cells) | confirmed, no cell changed; the pass-2 rewordings of Writing Coherence and Cohesion band 7 and Speaking Grammar band 7 both match | S26, S25 | 16, 17 |
| 70 | Cambridge C1 Advanced 180-192 comparable to IELTS 6.5-7.0, 160-179 to 5.5-6.0; Cambridge English Scale for IELTS 5.0 to 7.5 | confirmed. Scale values for IELTS 4.0, 4.5 and 8.0 to 9.0 still unverified (unverified-H) | https://www.cambridgeenglish.org/Images/461626-cambridge-english-qualifications-comparing-scores-to-ielts.pdf , S21 | 31 |
| 71 | UK route levels (B2 from 8 January 2026 for new Skilled Worker, Scale-up and HPI applicants; Student, Family and settlement rows) | confirmed on the IELTS partners' UKVI page only; the gov.uk route pages were not opened | S29 | 25, 26 |

**Totals for the focus list (rows 1 to 63):** 47 confirmed (row 37 for the weighting only), 8 corrected (rows 4, 6, 7, 9, 28, 42, 47 and 52) and 12 still unverified (rows 6, 10, 13, 14, 15, 27, 34, 35, 36, 47, 54 and 63). Four rows carry two verdicts: rows 7 and 28 are confirmed with a corrected reason or source, and rows 6 and 47 were corrected by being downgraded, so they also count as still unverified. Row 57 is confirmed with a conflict noted. Two of the corrections are numerical (rows 4 and 9); both overturn pass-2 findings, and the app table already covered the first (band 7 = 34-35). Rows 64 to 71 add 7 further confirmations outside the focus list, with 2 points still unverified (row 67 and part of row 70).

Still needed to close the open rows: any readable British Council score page (rows 10, 13, 14, 27), and an official statement on test equating (row 6), on half bands since 2007 (row 34) and on criterion-level whole bands and rounding (rows 35 and 36). As of this pass none of these is published on ielts.org, IDP or Cambridge.
