# IELTS Speaking: format, criteria, topics, strategies

Last researched: 2026-11-27

> **Read this first: how far this brief was verified.**
> Only 8 web searches completed before the shared search budget for this workflow run was exhausted, and direct page fetches of `ielts.org` and `takeielts.britishcouncil.org` were blocked by the session's network allowlist. The core format, criteria definitions, video-call facts, scheduling rule and several myths were confirmed today against official partner domains through search results. Everything else comes from the researcher's prior knowledge (cutoff mid-2026) of the official public documents and of published research, and is tagged so it can be re-checked.
>
> **Evidence tags used throughout**
>
> | Tag | Meaning |
> |---|---|
> | **[official]** | Confirmed this session from an IELTS-partner domain (ielts.org, British Council, IDP, Cambridge) |
> | **[secondary]** | Coaching / third-party sites, or long-standing coaching consensus. Not confirmed by IELTS |
> | **[recalled]** | From prior knowledge of official documents or published research; **not re-checked today**. Treat as unverified until someone opens the cited document |
> | **[unverified]** | No reliable source, or our own heuristic / design default |
>
> **Fact-check pass (2026-11-27, second reviewer).** A sceptical re-check of the most consequential claims was attempted. **No live source could be opened in that pass either**: the workflow's shared web-search budget was already used up, and `ielts.org` and `ielts.idp.com` did not resolve from this session (they are outside its allowed network domains). The re-check therefore rests on three things only: (a) the reviewer's independent knowledge of the official IELTS documents, (b) same-day findings recorded in the sibling briefs `format.md`, `scoring.md` and `study-plans-requirements.md`, and (c) re-doing every count and sum in this file. Edits made in that pass are marked "(fact-check)" where they add or change a fact, and all of them are listed in the **Verification log** at the end. Nothing here should be treated as checked line by line against an official page until those hosts are allowed and a further pass is run.

---

## 1. Key facts (lift-ready)

### 1.1 Test format

| Item | Value | Tag |
|---|---|---|
| Total length | 11-14 minutes | [official] |
| Number of parts | 3 | [official] |
| Academic vs General Training | Identical Speaking test (format, scoring, difficulty) | [official] |
| Who conducts it | One certificated human examiner, live, one-to-one | [official] |
| Recorded? | Yes, every test. IDP says it is recorded "in case they need to be reviewed" | [official] |
| When | Same day as the other papers, or up to 7 days before or after (centre decides; some centres use a narrower window) | [official] |
| Delivery modes | In person, or video call at an official test centre. Same content, timing, scoring | [official] |
| Is there a computer-marked Speaking? | No. Computer-delivered IELTS still uses a human examiner for Speaking | [official] |
| At-home option (fact-check) | IELTS Online (Academic only) is taken at home; its Speaking is a video call with a live examiner, same three parts. Blogs published in 2026 list it as still bookable, and it is not accepted for visa or migration purposes. Details and caveats are in `format.md` section 8 | [secondary] via the format brief; background [recalled] |
| Paper-based IELTS (fact-check) | The format brief records an announcement by the IELTS partners that paper-based IELTS is withdrawn from mid-2026, with all tests delivered on computer (a "Writing on Paper" hybrid exists in some markets). **Speaking is unaffected**: it was never a paper or computer paper, and is still a live interview | [official] via the format brief's search summaries of ielts.org and IDP pages; not opened in the fact-check pass |
| Not covered by this brief (fact-check) | IELTS Life Skills (A1, A2, B1) is a different speaking-and-listening test for some UK visa routes, taken with an examiner and a second candidate. None of the timings, parts or criteria below apply to it | [recalled] |

| Part | Official name | Time | What happens | Tag |
|---|---|---|---|---|
| 1 | Introduction and interview | 4-5 min | Examiner introduces themselves, checks identity, then asks general questions on familiar topics ("home, family, work, studies or interests") | [official] |
| 2 | Individual long turn | 3-4 min including preparation | Task card with one topic and points to cover. Exactly 1 minute to prepare and make notes, then speak for 1-2 minutes. Examiner may then ask one or two short questions on the same topic | [official] |
| 3 | Two-way discussion | 4-5 min | Examiner leads a discussion of more general and abstract issues linked to the Part 2 topic | [official] |

### 1.2 Constants for a mock-test simulator

| Constant | Value | Tag |
|---|---|---|
| `part1.durationSec` | 240-300 | [official] |
| `part1.frames` | 3 topic frames: 1 opening frame + 2 further familiar topics | [secondary] |
| `part1.openingFrame` | One of: work or study / hometown / home (accommodation) | [secondary] |
| `part1.questionsPerFrame` | about 3-4 (total roughly 9-12) | [secondary] |
| `part1.targetAnswerSec` | about 10-25 (2-3 sentences) | [secondary] |
| `part2.prepSec` | 60 (fixed, no extension) | [official] |
| `part2.talkMinSec` / `talkMaxSec` | 60 / 120 (examiner stops the candidate at about 2 minutes) | [official] |
| `part2.cardBullets` | Usually 3 "you should say" prompts plus one "explain" prompt | [recalled] |
| `part2.followUps` | 0-2 short rounding-off questions | [official] |
| `part2.totalSec` | 180-240 | [official] |
| `part3.durationSec` | 240-300 | [official] |
| `part3.questions` | about 4-7 plus follow-ups, usually two sub-themes | [secondary] |
| `part3.targetAnswerSec` | about 30-60 (4-6 sentences) | [secondary] |
| `total.durationSec` | 660-840 | [official] |

### 1.3 The four criteria (25% each)

| Criterion | One-line meaning | Official key indicators | Tag |
|---|---|---|---|
| Fluency and Coherence (FC) | Speaking at a normal pace and effort, and linking ideas into connected speech | Fluency: speech rate, speech continuity. Coherence: logical sequencing, clear marking of stages, relevance, cohesive devices (connectors, pronouns, conjunctions) | [official] |
| Lexical Resource (LR) | Range of vocabulary and how precisely meaning and attitude are expressed | Variety of words, adequacy and appropriacy, ability to get round a vocabulary gap with other words | [official] |
| Grammatical Range and Accuracy (GRA) | Range plus accurate, appropriate use of grammar | Range: length and complexity of sentences, subordinate clauses, variety of structures. Accuracy: error density and how much errors affect communication | [recalled] |
| Pronunciation (P) | Producing comprehensible speech and using a range of pronunciation features to convey meaning | Listener strain, amount of unintelligible speech, noticeability of first-language influence | definition [official]; indicators [recalled] |

### 1.4 Scoring arithmetic

| Rule | Tag |
|---|---|
| The four criteria are equally weighted; the Speaking band is their average | [official] |
| Performance is rated on the average across all three parts, not part by part | [official] (via copies of the public descriptors seen in search results; the exact wording could not be re-checked in the fact-check pass) |
| A band is awarded only when the candidate fully meets the positive features of that level | [official] (same caveat as the row above) |
| Each criterion is scored in whole bands; the Speaking result is reported in whole or half bands (half bands for Speaking and Writing have been reported since July 2007) | [recalled] |
| Band 0 is recorded when a candidate does not attend; Band 1 means no rateable language. The lowest band a candidate who speaks can realistically receive is therefore 1 (fact-check) | [recalled] |
| When the average of the four criteria falls on .25 or .75 it is rounded **down** to the nearest half band (e.g. 6,6,6,7 gives 6.0; 6,7,7,7 gives 6.5). **IELTS has never published this rule**; it comes from former examiners and coaching sites | [secondary]; treat any Speaking calculator as an estimate |
| Do not confuse the row above with the **overall** band rule, which is published and goes the other way: the mean of the four section bands is rounded to the nearest half band and an exact .25 or .75 goes **up** (6.25 becomes 6.5; 6.75 becomes 7.0) (fact-check) | [official] via the scoring brief (ielts.org "IELTS scoring in detail") |

### 1.5 Five-second myth-busters

| Myth | Reality | Tag |
|---|---|---|
| "I need a British or American accent" | Accent is not an assessment criterion; intelligibility is | [official] |
| "I should agree with the examiner" | The examiner's views are irrelevant; ideas are not marked for agreement | [official] |
| "I need expert knowledge of the topic" | Topic knowledge is not tested, language is | [official] |
| "Short, simple sentences are safest" | They cap grammatical range and linking | [official] |
| "Asking the examiner to repeat costs marks" | It is acceptable to ask | [official] |
| "Memorised answers score higher" | Examiners are trained to notice rehearsed speech and will move to questions you cannot have prepared | [secondary] |
| "Long, rare words impress" | Descriptors reward precise, appropriate vocabulary and collocation, not word length | [recalled] |

---

## 2. Format in detail

### 2.1 Part 1: Introduction and interview (4-5 minutes)

- **Opening routine.** The examiner states their name, asks for the candidate's full name and what to call them, and checks ID. Identity check is confirmed [official]; the exact opening wording is from candidate reports [secondary]. These opening exchanges are widely described as unassessed warm-up [secondary].
- **Three frames.** Coaching sources consistently report three topic frames [secondary]:
  1. An opening frame that is one of **work or study**, **hometown**, or **home / accommodation**. The examiner first establishes whether the candidate works or studies and then follows that branch.
  2. Two further everyday topics drawn from the current question pool (section 5).
- **Scripted delivery.** The official format description itself says Part 1 questions are taken from a script so that every candidate gets a consistent test [recalled from the ielts.org "test format in detail" page; not re-opened in the fact-check pass]. Part 2 is fixed by the task card. Beyond that, coaching sources report that in Part 1 the examiner can repeat a question but is not free to reword or explain it, while rewording is possible in Part 3 [secondary; consistent with IELTS-funded research on the interlocutor frame (Seedhouse and Egbert 2006), [recalled]]. The examiner instructions themselves are confidential, so the repeat-only rule cannot be confirmed officially.
- **Official task focus (fact-check).** Part 1 looks at the ability to give opinions and information on everyday topics and common experiences by answering a range of questions [recalled].
- **Pace.** Roughly 9-12 questions in under five minutes means answers of two or three sentences. The examiner will cut in and move on when an answer runs long. That is time management, not a penalty [secondary].
- **Official wording on content.** Familiar topics such as home, family, work, studies and interests [official].

### 2.2 Part 2: Individual long turn (3-4 minutes)

| Step | Detail | Tag |
|---|---|---|
| Card handed over | A task card with one topic, points to include, and an instruction to explain one aspect | [official] / [recalled] for bullet layout |
| Preparation | Exactly one minute to prepare and make notes. Paper and pencil are provided | [official] for the minute and note-making; note medium in video-call tests [recalled] |
| Talk | 1-2 minutes, uninterrupted. Examiner signals the start and stops the candidate when time is up | [official] |
| Short talk | If the candidate dries up early the examiner may give a brief neutral prompt to continue | [secondary] |
| Rounding off | One or two short questions on the same topic; brief answers are expected | [official] |

Practical notes [secondary]:

- The topic cannot be swapped or negotiated.
- The bullets are scaffolding. Candidates are assessed on language, not on ticking every bullet, but the talk must stay on the card's topic.
- Notes cannot be taken away.
- Being stopped at two minutes is normal and neutral.

Official task focus (fact-check) [recalled]: Part 2 looks at the ability to speak at length on a given topic without further prompting from the examiner, using appropriate language and organising ideas coherently. The official description adds that candidates will probably need to draw on their own experience, and that using the card's points and the preparation minute helps a candidate keep talking for the full two minutes.

### 2.3 Part 3: Two-way discussion (4-5 minutes)

- Questions move from the personal to the general: society, trends, causes, consequences, the future [official: "more general and abstract"].
- The examiner has more freedom here: questions can be reworded, followed up ("Why?", "Can you give an example?") and made progressively harder to find the candidate's ceiling [secondary].
- Official task focus (fact-check) [recalled]: expressing and justifying opinions, and analysing, discussing and speculating about issues. The official description also says the Part 2 topic is discussed "where appropriate, in greater depth".
- The longer list of language functions used in this brief (comparing, hypothesising, evaluating, explaining causes, suggesting solutions) is a teaching expansion of that focus, drawn from older official handbooks [recalled; verify wording before quoting it as official].

### 2.4 Examiner behaviour

| Behaviour | What it means for the candidate | Tag |
|---|---|---|
| Follows a script, neutral tone, little reaction | Not a sign of a poor performance | [secondary] |
| Never comments on performance or score | Do not ask "How did I do?" | [secondary] |
| Interrupts or moves on | Managing time; keep going calmly | [secondary] |
| Asks "Why?" / "Why not?" | The answer was too short to assess; extend next time | [secondary] |
| One examiner both interviews and rates | The recording allows later review, re-marking and monitoring | recording purpose [official]; rest [recalled] |
| Examiners are trained, certificated, monitored and re-certificated (every two years, as far as the reviewer recalls the official wording) | Consistent standards worldwide | certificated [official]; two-year re-certification cycle [recalled], not re-checked |
| A result can be challenged (fact-check) | An Enquiry on Results asks for a re-mark by a senior examiner, who works from the recording. It is requested through the test centre, reportedly within six weeks of the test date, for a fee that is refunded if a band changes | [recalled]; deadline and refund rule are listed as unconfirmed in `format.md` |

### 2.5 In-person vs video-call Speaking (VCS)

| Aspect | In person | Video call | Tag |
|---|---|---|---|
| Location | Test centre room with the examiner | Test centre room; examiner is elsewhere (often another centre) | [official] |
| Content, timing, scoring, security | Standard | Identical | [official] |
| Equipment | None | Screen, camera, headset. Staff set up the call; the candidate does not operate the equipment | [official] |
| Part 2 card | Paper card | Shown on screen | [official] |
| Notes | Paper and pencil | Paper and pencil / note sheet (collected afterwards) | [recalled] |
| Recording | Audio | Recording started by the invigilator at the beginning and run to the end | [official] |
| Availability | Most centres. Not literally everywhere: in some markets (mainland China is the usual example) video call is reported to be the standard mode | Selected centres only; the centre tells the candidate which mode applies | video-call column [official]; in-person column softened in the fact-check pass, [recalled] |
| Score comparability | Baseline | IELTS-published research on the video-call mode reports comparable scores. The score comparison itself comes from the earlier phases of that project (Nakatsuhara, Inoue, Berry and Galaczi, 2016-2017); Lee et al. 2021 on ielts.org reports the final operational trial and summarises all four phases | Lee et al. report exists [official]; findings and the attribution to the earlier phases [recalled] |

Video-call preparation tips worth teaching [secondary; IDP publishes a similar list]: speak at normal volume toward the microphone, look at the camera rather than your own image, keep gestures inside the frame, and say immediately if the audio breaks up, so the examiner can repeat.

### 2.6 Scheduling

- Speaking may be held on the same day as Listening, Reading and Writing, or within seven days before or after [official, British Council]. One regional British Council page (Kazakhstan) describes a narrower window of two days before to one day after [official, regional], so the app should say "check your booking confirmation".
- Computer-delivered sessions usually place Speaking on the same day [recalled]. With paper-based IELTS being withdrawn from mid-2026 (section 9), same-day Speaking is likely to be the common case, but the seven-day window is still what the official pages state, so keep the "check your booking confirmation" wording [inference, unverified].
- The same identity document used at registration is needed again at the Speaking test when it is held on a different day [recalled; also noted in `format.md`].

---

## 3. Assessment criteria in detail

### 3.1 What examiners listen for

| Criterion | Listen-for checklist (our paraphrase) | Tag |
|---|---|---|
| **FC** | Can the speaker keep going without long word-searching pauses? Is pace natural rather than too slow? Are false starts, backtracking and needless repetition rare? Do ideas follow a logical order? Are stages signalled with pauses and spoken discourse markers? Is the answer relevant to the question? | [official] |
| **LR** | Is there enough vocabulary to discuss both familiar and unfamiliar topics at length? Is word choice precise and natural (collocation, style)? Any less common or idiomatic items used naturally? Can the speaker paraphrase when a word is missing? | first and last items [official]; middle items [recalled] |
| **GRA** | Mix of simple and complex sentences; subordinate clauses; variety of tenses and structures; how often sentences are error-free; whether errors block understanding | [recalled] |
| **P** | Clear individual sounds; correct word stress; sentence stress and rhythm; meaningful intonation; sensible chunking (pausing at phrase boundaries); natural connected speech; overall ease of understanding | [recalled] (official descriptors use "phonological features", chunking, rhythm, stress, intonation) |

IELTS-funded research adds a useful nuance: at Band 8 strong vocabulary showed up largely as **fluent use of formulaic expressions** rather than a string of rare words (Read and Nation, ielts.org research report) [official]. Teach chunks, not word lists.

### 3.2 Band ladder, paraphrased

These are our own condensed paraphrases of the public descriptors [recalled]. Do not present them as official text; link to the official PDF instead.

| Band | Fluency and Coherence | Lexical Resource | Grammar | Pronunciation |
|---|---|---|---|---|
| 9 | Effortless; any hesitation is about ideas, never about language; fully coherent and developed | Complete flexibility and precision; idiomatic language sustained | Accurate throughout apart from slips any native speaker makes | Full range of features, sustained; effortless to understand; accent has no effect |
| 8 | Fluent; only occasional repetition or self-correction; rarely searches for language | Wide range used flexibly; skilful with less common and idiomatic items; paraphrases well | Wide range; most sentences error-free; occasional non-systematic slips | Wide range of features; rhythm sustained; easy to understand; accent has minimal effect |
| 7 | Speaks at length without noticeable effort; some language-related hesitation mid-sentence; flexible discourse markers | Discusses varied topics flexibly; some less common and idiomatic items; some awkward choices | Range of structures used flexibly; error-free sentences frequent; some errors persist | Shows all Band 6 features and some of Band 8 |
| 6 | Willing to speak at length; coherence sometimes lost through hesitation, repetition or self-correction; markers not always apt | Enough to discuss topics at length; meaning clear despite inappropriate choices; generally paraphrases successfully | Mix of short and complex forms; frequent errors in complex structures that rarely impede | Range of features with variable control; generally understood without much effort |
| 5 | Usually keeps going but relies on repetition, self-correction or slow speech; overuses some markers | Manages familiar and unfamiliar topics with limited flexibility; paraphrase attempts not always successful | Basic forms fairly accurate; complex attempts usually contain errors | Shows all Band 4 features and some of Band 6 |
| 4 | Noticeable pauses; slow; frequent repetition; simple linking; some breakdowns | Enough for familiar topics only; frequent word-choice errors; rarely paraphrases | Basic forms; subordinate clauses rare; frequent errors | Limited range; frequent lapses in rhythm; frequent mispronunciation; effort needed |
| 3 | Long pauses; limited linking; often cannot convey basic message | Simple vocabulary for personal information only | Basic forms attempted; numerous errors except in memorised phrases | Between Band 2 and Band 4 features |
| 2 | Long pauses before most words; little communication | Isolated words or memorised utterances | No real sentence forms | Mostly unintelligible |
| 1 | No communication possible; speech has no overall meaning | A few isolated words at most | Nothing rateable unless memorised | Unintelligible |
| 0 | Did not attend | | | |

Fact-check notes on this table [recalled]:

- Rows 9 to 2 were compared with the reviewer's own recollection of the public descriptors and no conflict was found. Rows 1 and 0 were missing and have been added so the ladder covers the whole scale.
- The public Speaking descriptors appear to have been re-worded around 2023, when the Writing descriptors were also revised (shorter phrasing, "phonological features" in the Pronunciation column). The reviewer recalls no change to what each level means, but could not open the current PDF, so open question 2 stays open.
- The Band 6 Pronunciation descriptor mentions rhythm being disturbed by a **rapid speech rate** as well as by a lack of stress-timing. That is direct support for telling learners that faster is not better (section 8).

### 3.3 What typically moves a candidate up one band [secondary, derived from the ladder]

| Jump | Biggest levers |
|---|---|
| 5 to 6 | Longer answers by default; fewer mid-sentence word searches; attempt complex sentences even with errors; paraphrase instead of stopping |
| 6 to 7 | Hesitation that no longer damages coherence; varied spoken discourse markers; collocations and a few idiomatic items used naturally; many error-free sentences; consistent word and sentence stress |
| 7 to 8 | Hesitation almost only for ideas; precise word choice; errors rare and non-systematic; sustained rhythm and intonation across long turns |

---

## 4. Myths vs reality (expanded)

| # | Myth | Reality | Tag |
|---|---|---|---|
| 1 | A native-like accent is required | Not assessed. Descriptors mention accent only for its effect on intelligibility | [official] + [recalled] |
| 2 | Agreeing with the examiner helps | You are not marked on opinions matching theirs | [official] |
| 3 | You need real knowledge of each topic | Knowledge is not tested; any reasonable idea, clearly expressed, works | [official] |
| 4 | Keep sentences short to avoid mistakes | Limits linking and grammatical range | [official] |
| 5 | Asking for repetition loses marks | Acceptable; do it once, politely | [official] |
| 6 | Memorise model answers | Rehearsed speech is easy to spot: unnatural pace, off-target content, a sudden drop in level on follow-ups. The descriptors associate memorised utterances with the lowest bands | [secondary] + [recalled] |
| 7 | Use long or rare words | Wrong collocation or register sounds worse than a simple precise word | [recalled] |
| 8 | Pack in idioms and proverbs | Natural idiomatic language helps at Band 7+; forced or dated idioms hurt | [secondary] |
| 9 | Speaking fast shows fluency | Fluency is continuity at a natural pace; rushing harms rhythm and clarity | [recalled] |
| 10 | You must tell the truth | Content is not fact-checked; inventing details is fine | [secondary] |
| 11 | Covering every bullet on the card is compulsory | Bullets are guidance; stay on topic and keep talking | [secondary] |
| 12 | Being interrupted means you failed | The examiner must keep to time | [secondary] |
| 13 | An unsmiling examiner means a low score | Examiners stay neutral by design | [secondary] |
| 14 | Video-call tests are marked more harshly or leniently | Same criteria, same scoring | [official] |
| 15 | Some centres or countries are easier | Same descriptors and examiner standards worldwide | [recalled] |
| 16 | Formal linking words ("moreover", "furthermore") raise the score | Spoken discourse markers are what the descriptors reward; essay connectors sound unnatural | [secondary] |
| 17 | Self-correcting is always bad | Occasional quick self-correction is normal even at high bands; constant repair lowers fluency | [recalled] |
| 18 | Part 1 does not count | All three parts feed one averaged judgement | [official] |

---

## 5. Topic map

### 5.1 How the question pool works

| Claim | Status |
|---|---|
| IELTS publishes no list of live Speaking questions; official sites say only "familiar topics" plus illustrative samples | [official] |
| The live pool is refreshed three times a year, around **January, May and September**, giving windows of roughly Jan-Apr, May-Aug, Sep-Dec | [secondary] only. Reported by many coaching sites (TerraTern, Smalltalk2, IELTS Assistant, Cathoven). **No official confirmation found** |
| Each refresh replaces part of the pool (one site estimates about a third) while the rest carries over | [secondary] |
| Core everyday areas recur for years; only the specific angle changes | [secondary] (IELTS Liz takes this view) |
| The opening Part 1 frames (work/study, hometown, home) are effectively permanent | [secondary] |

Assessment: trust the three-refresh pattern as a well-attested candidate-community observation, not as an official rule. For an app with original content the rotation does not matter much. The winning strategy is broad coverage of topic **areas** and of language **functions**, which the app can state honestly: "Questions change during the year; topic areas barely do."

### 5.2 Part 1 topic areas (115 areas)

Compiled from recurring categories reported by candidates and coaching sites [secondary], grouped and worded by us. This is a content-planning map, not a list of real questions.

| Cluster | Topic areas |
|---|---|
| Opening frames (5) | Work; study; hometown; home / accommodation; the area you live in |
| Daily life (10) | Daily routine; mornings; evenings; weekends; sleep and staying up late; housework; cooking; punctuality and time management; busy vs free time; planning and making lists |
| Food and drink (7) | Favourite foods and eating habits; snacks; fruit and vegetables; sweets, cakes, chocolate, ice cream; tea and coffee; drinking water; eating out |
| People (12) | Family; friends; neighbours; teachers; childhood; names; birthdays; gifts; helping others; sharing and borrowing; chatting and meeting new people; working in a team |
| Leisure and culture (15) | Music; singing; dancing; films; TV programmes; reading and books; art and drawing; museums and galleries; taking photos; hobbies and collecting; puzzles and board games; video games; festivals and celebrations; public holidays; jokes and laughing |
| Sport and health (7) | Sport; walking; running; swimming; cycling; outdoor activities; keeping fit and healthy |
| Places and travel (14) | Travel and holidays; public transport; cars and driving; taxis; maps and getting lost; parks and gardens; city vs countryside; the sea and beaches; mountains; crowded places; shopping; street markets; libraries; old buildings |
| Nature and environment (11) | Weather; rain; seasons; sky, sun and stars; plants and flowers; trees; pets; wild animals; insects; recycling and the environment; noise and quiet |
| Technology and media (10) | Mobile phones; computers; the internet; social media; apps; email and messaging; AI and robots; news; advertisements; websites |
| Learning and the mind (12) | Languages; numbers and maths; science; history; geography; handwriting; memory; concentration; patience; boredom; daydreaming; learning new skills |
| Things and style (12) | Clothes; shoes; hats; bags; jewellery and watches; sunglasses; perfume; colours; mirrors; keys; losing things; furniture |

Typical question shapes inside a Part 1 frame [secondary]: a factual opener (what / where / how often), a like or dislike, a then-vs-now comparison, a preference between two options, and a light future or opinion question. Content writers should give every original Part 1 set this mix so learners practise present simple, past, present perfect, comparatives and future forms.

### 5.3 Part 2 cue-card categories and themes (111 themes)

All themes are written in our own words as content-planning labels [secondary for the categories]. They are not real cue cards.

| Category | Representative themes |
|---|---|
| **Person** (12) | A relative you spend a lot of time with; an older person you admire; a teacher or mentor who sparked an interest; a friend you have known since childhood; a good listener in your life; someone excellent at their job; a public figure you would like to meet; someone who helped you at a hard moment; a person with an unusual talent; a neighbour you get on with; someone whose style you like; a person who leads a group well |
| **Place** (12) | A room where you feel relaxed; a town or city you enjoyed visiting; a quiet natural spot; a busy, crowded place; a cafe or restaurant you return to; a building with striking design; a library or other place of learning; a park or garden; a place beside water; somewhere you would like to live later; a shop or market; a historic site |
| **Object** (11) | A possession you would hate to lose; a gift you gave; a gift you received; a purchase you were pleased with; a purchase that disappointed you; a device you rely on; a favourite item of clothing; something old kept in your family; a handmade item; a toy from childhood; a meaningful photograph |
| **Event or occasion** (11) | A celebration you attended; a wedding; a local festival; a sports match or competition; a live performance; a family gathering; a public event in your town; a surprise that was arranged; an occasion when an achievement was recognised; a memorable meal; a time weather changed your plans |
| **Personal experience** (16) | The first day of something new; solving a difficult problem; helping a stranger; getting good news; getting lost; a mistake you learned from; trying an unfamiliar food; waiting a long time; being pleasantly surprised; needing courage; making a complaint; receiving useful advice; teaching someone something; working in a team; changing your mind about something; a long journey |
| **Activity or habit** (9) | A hobby; a sport or form of exercise; an outdoor activity; something you do to relax; a daily routine you enjoy; something you do for your health; a game you played as a child; a community or volunteer activity; an activity you do with family |
| **Media, art and culture** (11) | A book; a film; a TV series; a song or piece of music; an app or website; a podcast or online video; an advertisement you remember; a painting or photograph; a news story; a story you heard as a child; a traditional craft or product |
| **Plan, ambition or decision** (10) | A personal goal; a trip you are planning; a skill you want to learn; a job you would like one day; an improvement you would make to your home or town; an important decision; a difficult choice between two options; what you would do with more free time; a small business idea; a rule you would introduce |
| **Skill, study and work** (9) | A skill learned outside school; a subject you enjoyed; a course you took; a demanding project; something you taught yourself online; a language-learning experience; a practical skill such as repairing or cooking; a test or competition; something hard that you improved at |
| **Nature, science and society** (10) | An animal that interests you; a plant or tree; a season or weather event; a local environmental issue; an invention that changed daily life; a custom or tradition in your country; a change you have noticed in your hometown; a form of transport you use; a rule at school or work; a piece of local news people talked about |

Tense and function coverage by category [secondary]: people and places lean on present tenses and description; events and experiences on past narrative (past simple, past continuous, past perfect); plans on future and conditional forms; objects and media on a mix. A balanced card bank therefore trains the full tense range.

### 5.4 Part 3 discussion themes

Part 3 grows out of the Part 2 card [official], so each Part 2 category maps to predictable abstract themes [secondary].

| Linked Part 2 category | Part 3 theme clusters (examples of angles, our wording) |
|---|---|
| Person | Role models and fame; what makes a good leader, teacher or friend; generations and changing family roles; influence of celebrities on the young |
| Place | Urban vs rural life; housing and overcrowding; public spaces; tourism's effect on local communities; protecting historic buildings |
| Object | Consumerism and brands; why people keep old things; dependence on devices; repairing vs replacing; gifts and social customs |
| Event | Value of traditions; commercialised festivals; national vs family celebrations; large public events and cities |
| Experience | Learning from failure; risk-taking; helping strangers and community spirit; patience in modern life; how people handle change |
| Activity | Work-life balance; sport in schools; professional vs amateur sport; screen-based vs outdoor leisure; children's play |
| Media and culture | Reading habits; reliability of news; influence of advertising; funding for the arts; global vs local culture |
| Plan or decision | Career planning; young people's ambitions; who should make family decisions; short-term vs long-term thinking |
| Skill, study, work | School vs self-study; practical vs academic education; teachers vs technology; automation and jobs; lifelong learning |
| Nature and society | Individual vs government responsibility for the environment; wildlife protection; science funding; how inventions change society; rules and laws |

Cross-cutting themes that can attach to any card: technology's impact, past vs present vs future, differences between age groups, men and women, city and countryside, individual vs government, benefits vs drawbacks.

---

## 6. Strategy toolkit

All strategy content below is standard teaching practice [secondary], aligned by us with the official criteria. Example phrases are generic everyday English.

### 6.1 Part 1: extend without rambling

Formula: **Answer + Reason + Example or detail** (two or three sentences, roughly 10-25 seconds).

| Move | Purpose | Sample frame |
|---|---|---|
| Direct answer | Relevance (FC) | "Not really, to be honest." |
| Reason | Complex sentence (GRA) | "...mainly because I'm on my feet all day at work." |
| Example or detail | Vocabulary (LR) | "Last weekend, for instance, I just stayed in and cooked." |
| Optional contrast | Range of tenses | "I used to, though, when I was at school." |

Avoid: one-word answers, repeating the question word for word, speeches longer than about 30 seconds.

### 6.2 Part 2: note-making and structure

One-minute plan:

| Seconds | Action |
|---|---|
| 0-10 | Read the card; pick a subject you can talk about easily (real or invented) |
| 10-45 | Write 2-3 **keywords** per bullet in a column. Never full sentences |
| 45-55 | Add one story detail, one feeling word, and 2-3 good vocabulary items to use |
| 55-60 | Decide the first sentence |

Talk skeleton (works for almost any card):

| Stage | Content | Typical language |
|---|---|---|
| 1. Opening | Name the subject in a paraphrase of the card | "I'd like to talk about..." |
| 2. Background | When, where, who, how it began | Past simple, past continuous, "used to" |
| 3. Description | Details that follow the bullets | Adjectives, relative clauses |
| 4. A specific moment | A mini-story | Narrative tenses, sequencing |
| 5. Reflection | Why it matters, feelings, the future | Present perfect, "if" clauses, "I'd love to..." |

Rules of thumb: keep talking until stopped; glance at notes rather than read; if you run out, add a comparison, a hypothetical, or a future plan. A two-minute talk at a natural pace is about 220-300 words.

### 6.3 Part 3: functions and frames

Answer shape: **Position, explanation, example, then a concession or consequence** (four to six sentences).

| Function | Trigger in the question | Useful frames |
|---|---|---|
| Give and justify an opinion | "Do you think...?" | "I'd say...", "As far as I can see...", "The main reason is..." |
| Compare and contrast | "How is X different from Y?", "...than in the past?" | "Compared with...", "whereas", "far more... than", "not nearly as... as" |
| Speculate | "What will / might happen...?" | "It's quite likely that...", "I'd imagine...", "There's a good chance..." |
| Hypothesise | "What would happen if...?" | "If that happened, we'd probably...", "Supposing...", "Had they..., they would have..." |
| Evaluate | "Is it a good thing that...?", "How important...?" | "On balance...", "The benefits outweigh...", "It depends largely on..." |
| Explain causes and effects | "Why do people...?" | "This is largely down to...", "which leads to...", "As a result..." |
| Suggest solutions | "What can be done...?" | "One practical step would be...", "Governments could..." |
| Generalise and qualify | Any | "On the whole...", "tend to", "in most cases", "not necessarily" |
| Concede | "Some people say..." | "I can see why..., but...", "That's true to an extent..." |

### 6.4 Natural discourse markers and thinking time

| Purpose | Sounds natural in speech | Use sparingly or avoid |
|---|---|---|
| Buying time | "Well...", "Let me think...", "That's a good question...", "I've never really thought about that, but..." | Long silent pauses; repeating one stock phrase before every answer |
| Adding | "And another thing is...", "On top of that...", "Also..." | "Moreover", "Furthermore", "In addition to this" |
| Contrasting | "But then again...", "Mind you...", "Having said that..." | "Nevertheless", "On the contrary" (often misused) |
| Clarifying | "I mean...", "What I'm trying to say is...", "In other words..." | |
| Giving examples | "For instance...", "Take... for example", "like..." | "A case in point is" |
| Closing an answer | "So yeah, that's why...", "So overall..." | "In a nutshell", "Last but not least", "To sum up" in Part 1 |
| Softening | "I suppose", "kind of", "to be honest", "probably" | Overusing "you know" or "like" in every clause |

Lexical fillers used occasionally sound fluent; non-lexical fillers ("um", "er") in clusters, or mid-clause, signal language searching.

### 6.5 Paraphrasing and circumlocution

| Technique | Example |
|---|---|
| Rephrase the question instead of echoing it | Asked about "public transport", answer with "buses and trains", "getting around the city" |
| Describe the missing word | "It's the thing you use to..." / "It's a kind of..." |
| Use a general word plus detail | "a tool for cutting wood" for "saw" |
| Use the opposite | "It's not expensive at all" for "affordable" |
| Signal it | "I can't remember the exact word, but..." |

Getting round a gap with other words is an explicit official indicator of Lexical Resource [official].

### 6.6 Self-correction

- Correct quickly and move on: "I go... I went there last year."
- "Sorry, I mean..." / "or rather..." / "What I meant was..."
- Correct errors that change meaning; let small slips go. Repairing every slip lowers fluency.

### 6.7 Asking for clarification

| Situation | Phrase | Note |
|---|---|---|
| Did not hear | "Sorry, could you say that again, please?" | Fine in any part [official that repetition may be requested] |
| Unknown word | "Sorry, what does ... mean?" | Most useful in Part 3; in Part 1 the examiner may only repeat [secondary] |
| Checking understanding | "Do you mean...?" / "So you're asking whether...?" | Shows interactive competence |
| Card topic unclear | "Could you explain this word on the card?" | Ask before the minute starts. Coaching sources disagree on how much help the examiner is allowed to give with the card, so teach this as "you may ask, but be ready to carry on with your best guess" [secondary; unverified] |

---

## 7. Pronunciation

### 7.1 Features assessed

| Feature | What it is | Example | Practice idea |
|---|---|---|---|
| Individual sounds | Consonants and vowels, including length and voicing contrasts | ship / sheep; fan / van; think / sink | Minimal-pair listening and recording |
| Word stress | The strong syllable in a word | PHOtograph, phoTOGraphy, photoGRAPHic | Stress-marking, tap the beat |
| Sentence stress and rhythm | Content words stressed, grammar words reduced | "I WENT to the SHOP to BUY some BREAD" | Shadowing; clap on stressed words |
| Intonation | Pitch movement showing attitude, lists, contrast, finality | Falling tone to finish; rise on unfinished lists | Mark arrows on a transcript, then record |
| Chunking | Pausing at phrase boundaries, not mid-phrase | "When I was a child / we lived by the sea" | Slash-mark a text, read in chunks |
| Connected speech | Linking, elision, assimilation, weak forms, contractions | "pick_it_up"; "nex(t) day"; "I'd've" | Dictation of fast speech; shadowing |
| Contrastive stress | Emphasis to correct or contrast | "I said TUESday, not THURSday" | Paired contrast drills |

Tag: feature list [recalled] from the official descriptors and standard pronunciation teaching. Official definition: comprehensible speech plus "a range of pronunciation features to convey meaning" [official].

### 7.2 Common difficulties by first-language group

Tendencies, not rules; individuals vary widely. Compiled from standard contrastive-phonology references (e.g. Swan and Smith, *Learner English*, CUP) [recalled]. Present these in the app as "common focus areas", never as stereotypes.

| First language | Sounds | Stress, rhythm, other |
|---|---|---|
| **Urdu / Hindi** | v/w merged; "th" as dental t/d; retroflex t/d; unaspirated p, t, k at word start; z as j and f as ph (some Hindi speakers); "zh" sound; diphthongs in "day", "go" flattened | Syllable-timed rhythm; weak forms not reduced; word stress shifts; vowel inserted before or inside s-clusters ("iskool") |
| **Punjabi** | As above; vowel added inside clusters ("sakool"); short-long vowel contrasts | Tone carried into English pitch; strong stress on every word |
| **Bengali** | v as b/bh; f as ph; z as j; s/sh confusion; "th" as dental stops; ship/sheep length | Stress drawn to the first syllable; even rhythm; clusters broken up |
| **Tamil, Telugu, Malayalam** | Retroflex consonants; f as p; z as s or j; voiced/voiceless stop confusion (Tamil); glide added before initial vowels ("yevery") | Even syllable timing; rapid delivery with little pitch variation |
| **Nepali / Sinhala** | sh as s; f as ph; z as j; v/w | Clusters; word stress |
| **Arabic** | p as b; v as f; "ch" as "sh" (some dialects); "ng"; bit/bet and cot/caught/coat vowels; "th" as s/z or t/d in several dialects; strong trilled r | Vowel inserted in consonant clusters ("sipring", "nexit"); glottal stop before initial vowels blocks linking; spelling-based pronunciation of silent letters |
| **Persian (Farsi)** | w as v; "th" as s/t and z/d; short vowel contrasts | Vowel added to initial clusters ("estudent"); stress pulled to the final syllable |
| **Chinese (Mandarin)** | Final consonants dropped or given an extra vowel; "th" as s/z; v as w; l/n and l/r (regional); dark l in "school"; ship/sheep; bed/bad; final voiced stops devoiced | Each syllable given equal weight (staccato); tone habits flatten intonation; little linking |
| **Chinese (Cantonese)** | "th" as f/d; v as f or w; r as w or l; l/n; final stops unreleased; clusters simplified | As Mandarin; clipped endings |
| **Vietnamese** | Final consonants and clusters dropped (plural -s, past -ed disappear); "th" as aspirated t; initial p as b; "j" and "z"; sh/s; l/n (some dialects) | Syllable-by-syllable delivery; no linking; word stress missing; tone transfer |
| **Thai** | Final sounds replaced or unreleased (final l as n); r/l; v as w; "ch"/"sh"; "th"; final -s dropped | Stress on final syllables; tone transfer |
| **Japanese** | l/r; vowel added after consonants; v as b; "th" as s/z; "si" as "shi"; f/h | Even mora timing; narrow pitch range |
| **Korean** | f as p; v as b; z as j; l/r; extra vowel after final consonants; "th" | Even timing; flat intonation |
| **Indonesian / Malay / Filipino** | f/p and v/b or v/f; "th" as t/d; z as s; final clusters; unreleased final stops | Even syllable timing; unreduced vowels |
| **Turkish** | w/v; "th"; vowel added in clusters; final devoicing | Stress toward word end |
| **Russian / Ukrainian** | Final devoicing; w as v; h as kh; "th" as s/z; ship/sheep | Over-reduced or under-reduced vowels; falling intonation on questions |
| **Spanish / Portuguese** | b/v; vowel before s-clusters ("eschool"); sh/ch; z as s; vowel length; h; final vowel added (Brazilian Portuguese) | Syllable-timed; unreduced vowels |
| **Yoruba, Igbo, Hausa and other West African languages** | "th" as t/d; vowel length and "cup"/"cop" mergers; h added or dropped (Yoruba) | Syllable timing; tone transfer |

High-yield priorities for most of these groups [secondary]: final consonants and endings (-s, -ed), word stress, consonant clusters, long vs short vowels, and stress-timed rhythm with weak forms. These affect intelligibility far more than "th".

---

## 8. Speaking rate and measurable fluency indicators

### 8.1 What "ideal rate" means

| Fact | Tag |
|---|---|
| IELTS sets **no** target words-per-minute figure. Speech rate is named as a key indicator of fluency, with slowness the main concern | [official] |
| Speed is penalised in the other direction too: the public descriptors mention slow speech under Fluency at Bands 4-5, and a rapid speech rate that damages rhythm under Pronunciation at Band 6 (fact-check) | [recalled] |
| Published norms for native British English (Tauroza and Allison 1990): about 140 wpm in lectures, 160 on radio, 190 in interviews, 210 in conversation | [recalled] |
| Commonly quoted "comfortable" conversational range in teaching materials: about 120-150 wpm; coaching sites usually give this as the IELTS target | [secondary] |
| IELTS-funded analysis of candidate speech (Brown 2006, ielts.org) found fluency and vocabulary measures rise with band on average but overlap heavily between adjacent bands; no single measure separates levels | report exists [official]; summary of findings [recalled] |
| Second-language fluency research splits fluency into speed, breakdown (pausing) and repair; mid-clause pauses distinguish learners from fluent speakers more than end-of-clause pauses | [recalled] |

Conclusion for the app: show speech rate as a **comfort zone**, never as a score. Faster is not better.

### 8.2 Metrics software can compute

| Metric | Definition | Needs transcript? | Suggested starting interpretation (our defaults, **[unverified]**, calibrate with real recordings) |
|---|---|---|---|
| Speech rate | Words / total minutes, pauses included | Yes | Under 90 wpm: slow; 90-110: careful; 110-160: comfortable zone; 160-180: fast; over 180: check clarity |
| Articulation rate | Syllables / seconds of actual speech | Yes (or syllable-nuclei detection) | Native conversational English is usually put at roughly 4-6 syllables per second; proficient second-language speakers often sit around 3.5-4.5. (The earlier draft gave a single 3.5-5 band; widened in the fact-check pass, still from memory) |
| Phonation-time ratio | Speaking time / total time | No (audio energy only) | Under 50%: very hesitant; 50-65%: hesitant; over 65%: flowing |
| Silent pauses | Count and mean length of silences of 250 ms or more | No | Report per minute; highlight pauses over 1 s and over 2 s |
| Longest pause | Maximum silence | No | Over 3 s inside an answer is worth flagging |
| Mean length of run | Average words (or syllables) between pauses | Yes with timestamps | Longer runs mean better fluency; trend over time matters more than the value |
| Mid-clause pause share | Pauses not at punctuation or clause boundaries | Yes with timestamps | Lower is better |
| Filled pauses | "um", "uh", "er", "erm" per 100 words | Yes, **but most speech recognisers delete them** | Fluent speakers average roughly 2-3 per 100 words; treat detection as approximate |
| Lexical fillers | "like", "you know", "I mean", "basically", "actually", "sort of" per 100 words | Yes | Flag any single filler above about 3 per 100 words |
| Repair rate | Immediate word or phrase repetitions, restarts per 100 words | Yes | Trend indicator |
| Lexical diversity | MATTR (moving-average type-token ratio, 50-word window) or MTLD; plain TTR is biased by length | Yes | Compare a learner with their own history |
| Lexical sophistication | Share of words outside the most frequent 2,000 | Yes plus frequency list | Trend indicator; pair with a list of "upgrade" suggestions |
| Repetition of key words | Top repeated content words | Yes | Prompt a paraphrase exercise |
| Discourse-marker range | Distinct markers used / overuse of one ("and then", "so") | Yes | Encourage 4+ different markers in a Part 2 talk |
| Grammar-range proxies | Counts of subordinators ("because", "although", "if", "which"), conditionals, modal verbs, distinct tenses | Yes | Checklist, not a score |
| Talk length | Seconds spoken in Part 2 | No | Under 60 s: too short; 90-120 s: target |

Things software should **not** claim to measure reliably offline: a band score, pronunciation accuracy, coherence quality, or grammatical accuracy from an imperfect transcript.

---

## 9. What changed in 2024-2026

| Area | Finding | Tag |
|---|---|---|
| Speaking format | No change found to the three-part structure, timings or the four criteria. Official pages viewed in search results today still give 11-14 minutes and the same parts | [official] for current state; "no change" is an absence-of-evidence statement |
| Official documents | ielts.org hosts the Speaking band descriptors and a "key assessment criteria" PDF at several CDN paths; the copies differ slightly in detail (one adds examples of cohesive devices), and which is newest was not established. A "Guide to IELTS scores 2025" PDF exists | [official] |
| Video-call Speaking | Now a routine delivery mode at selected centres, with identical format; card shown on screen | [official] |
| Topic pools | Coaching sites publish 2026 lists by window (Jan-Apr, May-Aug, Sep-Dec); still unofficial | [secondary] |
| One Skill Retake (expanded in the fact-check pass) | A candidate can resit a single section, Speaking included, instead of the whole test. Rules recorded in the sibling briefs: the original full test must have been taken on computer at a participating centre; the retake must be booked within 60 days of the original test; one skill, once per original test; IELTS Online is not eligible; a new report is issued with the other three scores carried over. A Speaking retake uses the normal three-part Speaking format. Recognition is the receiving organisation's decision: Australian Home Affairs is reported to accept it, while Canada's IRCC is quoted as not accepting it for Express Entry | 60-day and computer-only rules [official] via `format.md` and `study-plans-requirements.md`; acceptance positions [secondary]; none opened in the fact-check pass |
| Delivery (corrected in the fact-check pass) | The earlier draft called this a "continuing shift" to computer delivery. It is further along than that: per the format brief, the IELTS partners announced that paper-based IELTS ends from mid-2026 and all tests are delivered on computer, with dates varying by market and a "Writing on Paper" hybrid in some countries. Speaking stays a live interview with a human examiner in every mode. Practical effects for Speaking: same-day Speaking is likely to be the norm, and almost every test-centre candidate now meets the "taken on computer" condition for One Skill Retake | [official] via `format.md` section 6 (search summaries of ielts.org and IDP announcements); the two practical effects are our inference, [unverified] |
| At-home testing (fact-check) | IELTS Online (Academic only, video-call Speaking with a live examiner) is listed by 2026 blogs as still available; not accepted for visas or migration | [secondary] via `format.md` section 8 |
| Public band descriptors (fact-check) | Appear to have been re-worded around 2023 without changing the levels; no later revision known to the reviewer | [recalled]; unverified |
| Rumoured Speaking changes (fact-check) | Coaching sites periodically announce "new Speaking rules" for the coming year. The reviewer knows of no official change to parts, timings or criteria up to mid-2026, and the sibling format brief (which did search 2026 changes) records none either | absence of evidence, [unverified] |

The dedicated "2025-2026 changes" search could not be run by either the original researcher or the fact-checker (budget exhausted both times). The delivery row above was corrected from the sibling format brief, not from a fresh search. Treat this section as the weakest in the brief.

---

## 10. Implications for the app

### 10.1 Content

1. **Three-frame Part 1 sets.** Author original sets as: one opening frame (work / study / hometown / home, with branching for workers and students) plus two topic frames of four questions each, following the question-shape mix in 5.2. With 115 topic areas, even 60 fully written areas gives hundreds of unique mock combinations.
2. **Cue-card bank by category.** At least 8-10 original cards per category in 5.3 (target 100+), each with three "say" bullets, one "explain" bullet, two rounding-off questions and 5-6 linked Part 3 questions tagged by function (6.3).
3. **Function-tagged Part 3.** Tag every Part 3 question with one function so the app can report "you have practised speculating 2 times, comparing 14 times".
4. **Model answers at two levels** (about Band 6 and Band 8) with highlights showing reason / example / concession moves, collocations and discourse markers. Label them "sample answers to study, not to memorise".
5. **Myth cards.** Section 4 becomes swipeable true/false cards; the six [official] ones (2, 3, 4, 5, 14, 18) can carry an "IELTS partners confirm" badge. Add the badge only after someone has opened the cited IDP and ielts.org pages: so far they have been seen through search summaries only.
6. **Phrase bank.** Tables in 6.3-6.7 as a searchable, audio-enabled phrase bank with a "natural / too formal for speech" marker.
7. **Pronunciation paths by first language.** Onboarding asks for first language and surfaces the matching row in 7.2 as a suggested focus list, with minimal-pair, word-stress and shadowing drills. Lead with endings, word stress and rhythm.
8. **Band ladder explainer** using our paraphrase (3.2) with a link to the official PDF. Never reproduce the official descriptor text.
9. **Topic rotation note.** State plainly that live questions change during the year and are not published, and that the app teaches topic areas and skills. Do not market "real exam questions" or "predicted questions".

### 10.2 Features

1. **Exam-faithful mock mode.** Timers from 1.2: fixed 60-second preparation with a notes pad, hard stop at 120 seconds, examiner prompts played as audio, no pausing, total 11-14 minutes. Add a "video-call mode" skin showing the card on screen beside an examiner tile.
2. **Recording first.** `MediaRecorder` plus Web Audio energy analysis work fully offline and already give talk length, phonation ratio, pause count and longest pause.
3. **Transcript-based analytics as an enhancement.** Browser speech recognition generally needs a network connection (on-device options exist in some recent browsers and via WebAssembly models, at a large download cost) [recalled; engineering to verify]. Design the analytics so the offline audio metrics stand alone and transcript metrics appear when available.
4. **Fluency dashboard.** Speech-rate comfort zone, pauses per minute, filler counts, lexical diversity trend, discourse-marker variety. Always labelled "practice indicators, not an IELTS score".
5. **Self-assessment checklist** per criterion after each recording (did I give a reason? use two tenses? paraphrase the question?), since reliable automatic band scoring is not possible offline.
6. **Part 2 note trainer.** A 60-second drill that rejects full sentences and rewards keyword notes, followed by the five-stage skeleton prompt.
7. **Answer-extension trainer.** Shows a one-line answer and asks the learner to add a reason, then an example, then a contrast, recording each step.
8. **Clarification and repair drills.** Short role-plays where the examiner audio uses an unfamiliar word, to practise 6.7 phrases.
9. **Shadowing player.** Slash-chunked transcripts with stress marks, variable speed, record-and-compare.
10. **Easy and interesting:** daily "topic spin" wheel across the 115 areas, streaks for speaking minutes, function badges, and two-minute "talk about anything" challenges.

### 10.3 Wording safeguards

- Say "estimated", "practice indicator", "our paraphrase". Never "your IELTS band is...".
- Mark any statement about question-bank rotation or examiner scripts as community-reported.
- Tell learners to confirm test-day logistics (date of Speaking, mode) in their booking confirmation.
- Describe the Part 2 note materials generically ("paper and something to write with"). The official wording recalled here is pencil and paper, but practice differs by centre and delivery mode and was not re-checked.
- Never describe the Speaking round-down rule as official, and never present Speaking as affected by the 2026 move to computer delivery: the interview itself did not change.

---

## 11. Open questions / uncertainty

| # | Question | Why it matters | How to close it |
|---|---|---|---|
| 1 | Exact current wording of the official pronunciation and grammar indicators | In-app criteria explainer | Open the ielts.org "key assessment criteria" PDF (three CDN copies were found; establish which is current) |
| 2 | Were the public Speaking band descriptors re-worded since 2023, and do our paraphrases in 3.2 still match? | Accuracy of the band ladder | Open the current ielts.org band-descriptor PDF |
| 3 | Rounding rule for the Speaking band (round down at .25 / .75) | Any score calculator | Only coaching sources support it, and the scoring brief reached the same conclusion; IELTS publishes the overall-band rule (which rounds up) but not this one. Present it as "commonly reported" and label calculator output an estimate |
| 4 | Is the January / May / September refresh officially acknowledged anywhere? | Honesty of topic messaging | No official source found; keep tagged as community-reported |
| 5 | Any 2025-2026 change to Speaking delivery (new VCS rules, remote or at-home options, One Skill Retake scope) | Currency of guide content | Run the searches that could not be completed; check ielts.org news |
| 6 | Whether the examiner may explain a word in Part 1 | Advice in 6.7 | Coaching consensus says repeat only; examiner instructions are confidential |
| 7 | Is every opening frame still work/study, hometown or home? | Mock realism | Coaching consensus; cannot be confirmed officially |
| 8 | Notes medium in video-call tests (paper vs on-screen) | Video-call mode UI | Check a current British Council or IDP video-call page |
| 9 | Thresholds in 8.2 | Dashboard credibility | Our defaults only; calibrate on real learner recordings and the cited research |
| 10 | Offline speech recognition feasibility and model size per browser | Architecture | Engineering spike |
| 11 | First-language tendencies in 7.2 | Avoid wrong or stereotyped advice | Review by a pronunciation specialist; cross-check with *Learner English* |
| 12 | Do the public descriptors really carry the two notes used in 1.4 ("average across all parts", "must fully fit the positive features")? | Wording of the scoring explainer | Open the band-descriptor PDF; the fact-checker could not confirm either note from memory |
| 13 | Does the newest "key assessment criteria" document list relevance as a coherence indicator (1.3)? | Criteria explainer | Compare the three CDN copies |
| 14 | Is in-person Speaking still offered in every market, and where is video call the only mode? | Mock-mode default and onboarding copy | Check British Council and IDP country pages |
| 15 | With paper-based IELTS withdrawn from mid-2026, is the "up to 7 days before or after" window still used, or is Speaking now always the same day? | Test-day logistics copy | British Council and IDP booking pages |
| 16 | Current status and country list for IELTS Online and for One Skill Retake (Speaking) | Guide content, FAQ | ielts.org One Skill Retake and IELTS Online pages; see `format.md` open questions 5 and 6 |
| 17 | Enquiry on Results: six-week deadline, fee refund, whether a band can go down | FAQ | ielts.org results pages |
| 18 | Examiner re-certification every two years | Trust-building copy | ielts.org examiner / quality-assurance page |

**Environment note:** to verify items 1, 2, 5, 8 and 12-18 directly, `ielts.org`, `ielts.idp.com` and `takeielts.britishcouncil.org` need to be allowed in the session's network settings, and the web-search budget needs to be available. The fact-check pass on 2026-11-27 hit both limits (search budget exhausted; `ielts.org` and `ielts.idp.com` did not resolve).

---

## 12. Sources

All URLs below appeared in this session's search results. Page contents were seen only through search-result summaries, not full-page reads.

### Official (IELTS partners)

- https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking
- https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-speaking
- https://ielts.org/organisations/ielts-for-organisations/test-types/ielts-academic-test/academic-test-format-in-detail
- https://ielts.org/news-and-insights/three-parts-of-ielts-speaking-and-what-to-look-out-for
- https://ielts.org/news-and-insights/demystifying-the-ielts-speaking-test
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-band-descriptors.pdf
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-key-assessment-criteria.pdf
- https://ielts.org/cdn/ielts-guides/ielts-speaking-key-assessment-criteria.pdf
- https://ielts.org/cdn/Guides/ielts-speaking-key-assessment-criteria.pdf
- https://ielts.org/cdn/ielts-guides/guide-to-ielts-scores-2025.pdf
- https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-for-teachers/ielts-teachers-guide.pdf
- https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-format/speaking
- https://takeielts.britishcouncil.org/take-ielts/test-format
- https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-english-practice-tests/speaking
- https://www.cambridgeenglish.org/exams-and-tests/ielts/test-format/
- https://ielts.idp.com/prepare/article-question-types-ielts-speaking
- https://ielts.idp.com/prepare/article-free-speaking-practice-questions
- https://ielts.idp.com/prepare/article-examiner-approved-tips-for-the-ielts-speaking-test
- https://ielts.idp.com/prepare/article-ielts-speaking-test-myths-debunk
- https://ielts.idp.com/prepare/article-tips-for-ielts-vcs-video-call-speaking
- https://ielts.idp.com/about/ielts-academic-preparation/ielts-academic-speaking
- https://ielts.idp.com/about/ielts-general-training-preparation/ielts-general-training-speaking
- https://ielts.idp.com/bangladesh/about/news-and-articles/article-ielts-speaking-topics
- https://ielts.idp.com/laos/prepare/article-understanding-the-ielts-speaking-band-descriptors
- https://ielts.com.au/results/scores/speaking
- https://ielts.com.au/australia/about/what-is-ielts/ielts-speaking-test/video-call-speaking
- https://www.britishcouncil.my/exam/ielts/better-ielts-test-experience-video-call-speaking
- https://www.britishcouncil.pk/better-ielts-test-experience-video-call-speaking
- https://britishcouncil.org.np/know-about-ielts-video-call-speaking-test
- https://www.britishcouncil.kr/en/exam/ielts/prepare/video-call-speaking
- https://kazakhstan.britishcouncil.org/exam/ielts/faq
- https://ielts.els.edu/?p=22439 (official test centre page)

### IELTS-published research (ielts.org)

- https://ielts.org/cdn/Research/candidate-discourse-in-revised-ielts-speaking-test-brown-2006.pdf
- https://ielts.org/cdn/Research/examination-of-rating-process-in-revised-ielts-speaking-test-brown-2006.pdf
- https://ielts.org/cdn/Research/investigation-of-lexical-dimension-of-ielts-speaking-test-read-et-al-2006.pdf
- https://ielts.org/cdn/Research/distinguishing-ielts-proficiency-levels-progression-over-time-kang-et-al-june-2023.pdf
- https://ielts.org/cdn/ielts-research-reports/development-of-ielts-video-call-speaking-test-lee-et-al-2021.pdf

### Secondary (coaching and third-party sites; used only for topic rotation and myths)

- https://www.ieltsliz.com/ielts-speaking-topics
- https://resources.cathoven.com/ielts-speaking/topics-2026
- https://terratern.com/blog/recent-ielts-speaking-topics
- https://smalltalk2.me/blog/tpost/xvpt1xhki1-top-10-popular-topics-for-ielts-speaking
- https://ielts-assistant.com/blog/your-ielts-speaking-progress-trackers-2026-are-ready-1784274755
- https://www.bestmytest.com/ielts/speaking-prediction
- https://www.talkdrill.com/blog/exams/ielts-speaking/ielts-speaking-topics-2026/
- https://www.italki.com/en/blog/ielts-speaking-topics
- https://www.pw.live/study-abroad/ielts/exams/ielts-speaking-myths

### Cited from memory, no URL checked today ([recalled])

- Tauroza, S. and Allison, D. (1990). Speech rates in British English. *Applied Linguistics* 11(1).
- Kormos, J. and Dénes, M. (2004). Exploring measures and perceptions of fluency in the speech of second language learners. *System* 32(2).
- Tavakoli, P. and Skehan, P. (2005). Strategic planning, task structure and performance testing (speed / breakdown / repair fluency).
- De Jong, N. and Bosker, H. (2013). Choosing a threshold for silent pauses to measure second language fluency.
- McCarthy, P. and Jarvis, S. (2010). MTLD, vocd-D and HD-D: a validation study of lexical diversity measures. Covington, M. and McFall, J. (2010) on MATTR.
- Swan, M. and Smith, B. (eds.) (2001). *Learner English*, 2nd ed. Cambridge University Press.
- Seedhouse, P. and Egbert, M. (2006). The interactional organisation of the IELTS Speaking Test. IELTS Research Reports vol. 6.
- Nakatsuhara, F., Inoue, C., Berry, V. and Galaczi, E. (2016, 2017). Face-to-face versus video-conferencing delivery of the IELTS Speaking Test, phases 1 and 2. IELTS Partnership Research Papers. (Added in the fact-check pass as the source of the score-comparability finding.)

### Carried over from sibling briefs in the fact-check pass (URLs not opened by the fact-checker)

- https://ielts.org/news-and-insights/updates-to-ielts-test-delivery (end of paper-based IELTS; source O1 in `format.md`)
- https://ielts.idp.com/about/news-and-articles/article-updates-to-ielts-test-delivery (same announcement, IDP; source O6 in `format.md`)
- https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail (overall-band rounding rule; cited in `scoring.md`)
- https://takeielts.britishcouncil.org/prepare-test/understand-test-format/speaking-test (format and seven-day window; source O16 in `format.md`)
- https://ielts.org/for-organisations/ielts-one-skill-retake and https://ielts.idp.com/about/ielts-one-skill-retake (One Skill Retake rules; cited in `study-plans-requirements.md`)

---

## Verification log

Fact-check pass by a second reviewer, 2026-11-27.

**What this log can and cannot claim.** The brief asked for each claim to be re-searched against official sources. That was not possible: every web search in this pass was refused because the workflow's shared search budget was already spent, and direct fetches of `ielts.org` and `ielts.idp.com` failed because those hosts are outside the session's allowed network domains (after two hosts failed the same way, no further hosts were tried). **No URL below was opened in this pass.** The "Where to check" column gives the page a later reviewer should open, not a page that was read.

How to read the verdicts. Agreement with memory lowers the chance of an error but is not verification, so it is labelled "unverified":

| Verdict | Meaning in this log |
|---|---|
| confirmed (computed) | A count or sum in this file that the reviewer re-did. The only kind of claim that could be fully confirmed in this pass |
| unverified (recall agrees) | No live source reached. The reviewer's independent memory of the named official document or published paper gives the same fact |
| unverified (sibling brief agrees) | No live source reached by this reviewer. A sibling brief recorded the same fact today from official-domain search summaries |
| unverified (no support) | No live source reached, and neither memory nor a sibling brief settles it. Flagged in the text |
| corrected | The text of the brief was changed; the note says how. Corrections rest on recall or on sibling briefs, as stated in each note |

| # | Claim checked | Verdict | Note | Where to check |
|---|---|---|---|---|
| 1 | Speaking lasts 11-14 minutes and has three parts | unverified (recall agrees; sibling brief agrees) | Matches the format brief's British Council finding | https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking ; https://takeielts.britishcouncil.org/prepare-test/understand-test-format/speaking-test |
| 2 | Part lengths: 4-5 min, 3-4 min (including preparation), 4-5 min | unverified (recall agrees) | | same pages as row 1 |
| 3 | Part 2: one minute to prepare, 1-2 minute talk, examiner stops the talk at two minutes, one or two follow-up questions, note materials supplied | unverified (recall agrees) | App copy for note materials made generic (10.3) | https://ielts.org/organisations/ielts-for-organisations/test-types/ielts-academic-test/academic-test-format-in-detail |
| 4 | Academic and General Training share the same Speaking test | unverified (recall agrees; sibling brief agrees) | | https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-speaking |
| 5 | One certificated human examiner, live; every test recorded; no machine-marked Speaking | unverified (recall agrees) | | same pages as row 1 |
| 6 | Speaking on the same day or up to 7 days before or after the other sections | unverified (sibling brief agrees) | Whether the window is still used now that tests are computer-only is open question 15 | https://takeielts.britishcouncil.org/prepare-test/understand-test-format |
| 7 | A regional British Council page (Kazakhstan) gives a narrower window of two days before to one day after | unverified (no support) | Left in place with its regional tag | https://kazakhstan.britishcouncil.org/exam/ielts/faq |
| 8 | Video-call Speaking: taken at a test centre, same content, timing and scoring, task card shown on screen | unverified (recall agrees) | | https://ielts.idp.com/prepare/article-tips-for-ielts-vcs-video-call-speaking ; https://www.britishcouncil.pk/better-ielts-test-experience-video-call-speaking |
| 9 | Video-call details: notes on paper, recording started by the invigilator | unverified (no support) | Tags left as the original researcher set them | same pages as row 8 |
| 10 | In-person Speaking is available "everywhere" | corrected | Softened to "most centres"; video call is reported as the standard mode in some markets | British Council and IDP country pages |
| 11 | Four criteria, equally weighted (25% each); Speaking band is their average | unverified (recall agrees) | | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-key-assessment-criteria.pdf |
| 12 | Key indicators for each criterion (rate and continuity; sequencing, stage marking, cohesive devices; variety, appropriacy, getting round a gap; sentence length and complexity, subordinate clauses, error density and effect; listener strain, unintelligible share, first-language influence) | unverified (recall agrees) | "Relevance" as a coherence indicator is the one item not recalled; added as open question 13 | same PDF as row 11 |
| 13 | Criteria scored in whole bands; Speaking reported in whole or half bands | unverified (recall agrees) | Added: half bands since July 2007; Band 0 and Band 1 meanings | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 14 | A criteria average ending in .25 or .75 is rounded down | unverified (no support; recall agrees only that IELTS does not publish the rule) | Not published by IELTS. Row reworded to say so, and a contrasting row added for the published overall-band rule, which rounds .25 and .75 up | https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail |
| 15 | Worked examples 6,6,6,7 gives 6.0 and 6,7,7,7 gives 6.5 | confirmed (computed) | 6.25 and 6.75, consistent with the round-down rule in row 14 if that rule holds | n/a |
| 16 | Public descriptors state that rating is across all parts and that a band needs a full fit to its positive features | unverified (no support) | Caveat added to both rows in 1.4; open question 12 | https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-band-descriptors.pdf |
| 17 | Band ladder paraphrases, Bands 9 to 2, all four criteria | unverified (recall agrees) | No conflict found in any cell | same PDF as row 16 |
| 18 | Band ladder covers the scale | corrected | Rows for Band 1 and Band 0 were missing and were added; note added on the 2023 re-wording and on the Band 6 "rapid speech rate" wording | same PDF as row 16 |
| 19 | Accent is not a criterion; descriptors mention accent only through intelligibility | unverified (recall agrees) | | same PDF as row 16 |
| 20 | Descriptors tie memorised utterances to the lowest bands | unverified (recall agrees) | Appears at Bands 3, 2 and 1 | same PDF as row 16 |
| 21 | Parts 1 and 2 are scripted; in Part 1 the examiner may repeat but not reword | corrected | Scripting of Part 1 is in the official format description, so that part of the tag was upgraded to recalled-official; the repeat-only rule stays secondary because examiner instructions are confidential | https://ielts.org/organisations/ielts-for-organisations/test-types/ielts-academic-test/academic-test-format-in-detail |
| 22 | Part 3 language functions | corrected | Official task focus (justify opinions; analyse, discuss, speculate) added and separated from the longer teaching list; task focus also added for Parts 1 and 2 | same page as row 21 |
| 23 | Examiners are "periodically" re-certified | corrected | Cycle stated as every two years, tagged recalled; open question 18 | ielts.org examiner and quality-assurance pages |
| 24 | Read and Nation: Band 8 vocabulary shows up as fluent formulaic language more than rare words | unverified (recall agrees) | | https://ielts.org/cdn/Research/investigation-of-lexical-dimension-of-ielts-speaking-test-read-et-al-2006.pdf |
| 25 | Brown 2006: measures rise with band but overlap; no single measure separates levels | unverified (recall agrees) | | https://ielts.org/cdn/Research/candidate-discourse-in-revised-ielts-speaking-test-brown-2006.pdf |
| 26 | Lee et al. 2021 is the source for video-call score comparability | corrected | The report exists and summarises the project, but the score comparison comes from the earlier phases (Nakatsuhara et al. 2016-2017); wording and source list updated | https://ielts.org/cdn/ielts-research-reports/development-of-ielts-video-call-speaking-test-lee-et-al-2021.pdf |
| 27 | Tauroza and Allison 1990: about 140, 160, 190 and 210 words per minute for lectures, radio, interviews and conversation | unverified (recall agrees) | | *Applied Linguistics* 11(1) |
| 28 | 250 ms as the silent-pause threshold (De Jong and Bosker 2013) | unverified (recall agrees) | | paper cited in section 12 |
| 29 | Question pool refreshed around January, May and September | unverified (no support) | Unofficial; the brief already says so | none official |
| 30 | No change to Speaking parts, timings or criteria in 2024-2026 | unverified (no support; absence of evidence) | Absence of evidence only; consistent with the reviewer's knowledge to mid-2026 and with the sibling format brief | https://ielts.org/news-and-insights |
| 31 | Delivery trend is a "continuing shift" to computer | corrected | Replaced with the format brief's finding that paper-based IELTS is withdrawn from mid-2026; stated that Speaking is unaffected; rows added to 1.1 and section 9 | https://ielts.org/news-and-insights/updates-to-ielts-test-delivery |
| 32 | One Skill Retake summary | corrected | Added the 60-day booking window, computer-only eligibility, once-per-test limit, IELTS Online exclusion and the reported acceptance positions, all from sibling briefs | https://ielts.org/for-organisations/ielts-one-skill-retake |
| 33 | Delivery modes are in person or video call at a test centre only | corrected | IELTS Online (at home, video-call Speaking) added as a third route, tagged secondary; Life Skills flagged as out of scope | https://ielts.org/take-a-test/why-choose-ielts/ways-to-take-ielts |
| 34 | 115 Part 1 topic areas and 111 Part 2 themes | confirmed (computed) | Every cluster and category recounted; totals and per-row counts are right | n/a |
| 35 | Simulator constants: Part 2 total 180-240 s, whole test 660-840 s | confirmed (computed) | Part ranges sum to 660 and 840 | n/a |
| 36 | A two-minute talk is about 220-300 words | confirmed (computed) | Equals 110-150 words per minute, inside the brief's comfort zone | n/a |
| 37 | Fluent articulation rate is about 3.5-5 syllables per second | corrected | Widened and split into native and second-language ranges; still from memory and still tagged as an uncalibrated default | fluency literature cited in section 12 |
| 38 | Six myth cards are tagged official | confirmed (computed) | Myths 2, 3, 4, 5, 14 and 18; caveat added that the badge should wait until the pages are opened | https://ielts.idp.com/prepare/article-ielts-speaking-test-myths-debunk |
| 39 | Candidates can ask the examiner to explain a word on the Part 2 card | corrected | Softened to "may ask, but be ready to carry on"; coaching sources disagree | none official |

Totals: 39 claims examined. 11 corrected; 5 confirmed by recomputation (rows 15, 34, 35, 36, 38); 17 unverified but in agreement with the reviewer's recall or a sibling brief; 6 unverified with no support (rows 7, 9, 14, 16, 29, 30). No claim was confirmed against a live official page. A further pass with `ielts.org`, `ielts.idp.com` and `takeielts.britishcouncil.org` allowed, and with search budget available, should start with rows 14, 16, 30, 31, 32 and 33.
