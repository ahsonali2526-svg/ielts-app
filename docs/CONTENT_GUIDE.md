# Content authoring guide

You are writing practice content for Cloud Nine IELTS. Learners will trust it the way they trust an official practice
book, so the bar is: **original, authentic, accurate, unambiguous.**

Schemas: `src/content/schema.ts` (read the kind you are writing: field comments are part of the spec).
Semantic rules: `src/content/validate.ts`. Validate every file you write:

```
npm run content:check -- src/content/data/<folder>/<file>.json
```

Fix **every error and every warning**, then re-run until the file prints a clean `✓` line. `content:check` runs the
validator plus house style (British spelling, no em dashes, no stock phrases), originality against the whole bank and
the Task 1 figure check. The full pipeline is in `docs/CONTENT_PIPELINE.md`. Do not edit the schema,
the validator or any file you were not asked to write. One JSON object per file, UTF-8, 2-space indent,
file name = the object's `id` + `.json`, in the folder for its kind (see `KIND_FOLDER` at the end of schema.ts).

## Rules for all content

1. **100% original.** Never reproduce or closely paraphrase real IELTS papers, Cambridge practice books, British
   Council / IDP samples, or any published prep material. Write new texts and new questions on the same kinds of
   topics. Familiar exam *formats* are required; familiar exam *content* is forbidden.
2. **Authentic exam feel.** Match the real test's register, length, difficulty curve, rubric wording style and
   distractor craft. A strong candidate should find it indistinguishable in style from the real thing.
3. **True to the real world.** General knowledge in passages must be accurate. When you need named experts, studies
   or organisations for viewpoints (e.g. matching features), invent plausible fictional ones ("Dr Elena Marsh, a
   marine biologist at a coastal research institute"). Never attribute invented quotes or findings to real named
   people or real organisations. No current politics, religion-vs-religion, graphic violence, or adult content.
4. **International and inclusive.** Mix settings and names from many countries and cultures; balance genders; avoid
   stereotypes and culture-specific knowledge the learner needs in order to answer.
5. **British spelling and punctuation** (colour, organise, programme, travelled). American forms may appear only as
   accepted answer variants. Use straight quotes `'` and `"`. **Do not use em dashes**: use commas, colons,
   semicolons or brackets. Avoid filler openings such as "In today's world" or "In the modern era" in model answers.
6. **Model answers sound human.** Natural, varied, specific. No template phrases stacked together ("It is widely
   believed that ... This essay will discuss ..." is fine once, not everywhere). Vary openings, structures and
   vocabulary across items so that no two model answers feel cloned. Never mention being an AI.
7. **Ids** are kebab-case and unique. Follow the id pattern given in your task exactly.
8. **Variety across the bank.** You will be given your slice (topics, types). Stay inside it so that parallel
   writers do not duplicate each other.

## Question sets (reading and listening): the answer key must be bulletproof

- Every answer must be **provable from the text alone** and have **exactly one defensible answer**. If a second
  option could be argued, rewrite the question.
- `evidence` is a **verbatim quote** (copy and paste, 3-500 characters) from the passage or script that proves the
  answer. Required for every item except NOT GIVEN.
- `explanation` teaches: say where the answer is, which words are paraphrased by which, and why the most tempting
  wrong option is wrong. Two to four sentences, friendly.
- **Typed answers** (completion, short answer) must be **words taken exactly from the text**, within the word
  limit. List every acceptable variant in `answer` (e.g. `["15", "fifteen"]`, `["car park", "parking area"]` only if
  both appear and both are right). The gap sentence must be grammatical when the answer is inserted, and must
  **paraphrase** the text rather than copy its sentence.
- **TRUE / FALSE / NOT GIVEN**: TRUE = the text says the same; FALSE = the text says the opposite / contradicts it;
  NOT GIVEN = the text does not say, even if it is true in real life. Make NOT GIVEN items genuinely on-topic and
  tempting. Use all three answers in a group. Statements follow the order of the text.
- **Multiple choice**: Reading uses four options (A-D); Listening uses three (A-C). One correct option; the wrong options are each tempting for a different reason
  (mentioned but not the answer, opposite, true but irrelevant, over-generalised). Similar length and grammar.
  Vary the position of the correct letter.
- **Matching headings**: headings capture the main idea of a whole paragraph, not a detail; include 2-3 extra
  headings. Item prompts are exactly `"Paragraph B"`; option keys are roman numerals `i, ii, iii, ...`.
- **Matching information**: option keys are the paragraph letters; set `allowReuse: true` when a letter repeats.
- **Order**: questions inside a group follow the order of the text for completion, T/F/NG, multiple choice and
  short answer (matching types need not). Listening questions always follow the recording.
- **Instructions** use the real rubric style but never contain question numbers (the app adds "Questions 1-5").
  Examples: "Do the following statements agree with the information given in the passage? Choose TRUE if the
  statement agrees with the information, FALSE if the statement contradicts the information, or NOT GIVEN if there is
  no information on this." / "Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each
  answer."
- After writing, **re-solve your own questions cold**, as a candidate would, reading only the text. If you hesitate
  on any item, fix it.

### Group shapes (see `QuestionGroup` in schema.ts)

```jsonc
// multiple-choice: per-item choices, answer is the letter
{ "id": "g1", "type": "multiple-choice", "instructions": "Choose the correct letter, A, B, C or D.",
  "items": [{ "n": 1, "prompt": "What first attracted the researcher to ...?", "choices": ["...", "...", "...", "..."],
              "answer": ["C"], "explanation": "...", "evidence": "verbatim quote" }] }

// multiple-select: shared options, one item per correct letter (two marks = two items)
{ "id": "g2", "type": "multiple-select", "instructions": "Choose TWO letters, A-E.",
  "prompt": "Which TWO benefits of the scheme are mentioned?",
  "options": [{ "key": "A", "text": "..." }, { "key": "B", "text": "..." }, { "key": "C", "text": "..." }, { "key": "D", "text": "..." }, { "key": "E", "text": "..." }],
  "items": [{ "n": 2, "answer": ["B"], "explanation": "...", "evidence": "..." }, { "n": 3, "answer": ["E"], "explanation": "...", "evidence": "..." }] }

// true-false-not-given / yes-no-not-given
{ "id": "g3", "type": "true-false-not-given", "instructions": "Do the following statements agree with ...",
  "items": [{ "n": 4, "prompt": "The first trials took place in winter.", "answer": ["FALSE"], "explanation": "...", "evidence": "..." },
            { "n": 5, "prompt": "...", "answer": ["NOT GIVEN"], "explanation": "The passage mentions X but never says ..." }] }

// matching-headings
{ "id": "g4", "type": "matching-headings", "instructions": "The passage has seven paragraphs, A-G. Choose the correct heading for each paragraph from the list of headings below.",
  "optionsTitle": "List of Headings", "options": [{ "key": "i", "text": "A costly misunderstanding" }, { "key": "ii", "text": "..." }],
  "items": [{ "n": 6, "prompt": "Paragraph B", "answer": ["iv"], "explanation": "...", "evidence": "..." }] }

// matching-features / matching-information / matching-sentence-endings / matching (listening)
{ "id": "g5", "type": "matching-features", "instructions": "Look at the following statements and the list of researchers below. Match each statement with the correct researcher, A, B, C or D. You may use any letter more than once.",
  "optionsTitle": "List of Researchers", "allowReuse": true,
  "options": [{ "key": "A", "text": "Elena Marsh" }, { "key": "B", "text": "Tomas Okafor" }],
  "items": [{ "n": 9, "prompt": "Early results were misleading.", "answer": ["B"], "explanation": "...", "evidence": "..." }] }

// sentence-completion (one ____ per prompt) and short-answer (a question)
{ "id": "g6", "type": "sentence-completion", "instructions": "Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
  "wordLimit": "NO MORE THAN TWO WORDS",
  "items": [{ "n": 10, "prompt": "The seeds are stored in ____ until spring.", "answer": ["clay jars"], "explanation": "...", "evidence": "..." }] }

// summary / note / table / flow-chart / form completion: gaps [[n]] live in the body
{ "id": "g7", "type": "summary-completion", "instructions": "Complete the summary below. Choose ONE WORD ONLY from the passage for each answer.",
  "wordLimit": "ONE WORD ONLY",
  "body": { "kind": "text", "title": "The decline of the river trade", "text": "Barges once carried [[11]] to the coast. After the railway opened, the [[12]] of transport fell sharply." },
  "items": [{ "n": 11, "answer": ["timber"], "explanation": "...", "evidence": "..." }, { "n": 12, "answer": ["cost"], "explanation": "...", "evidence": "..." }] }
// body kinds: { "kind": "text", "text": "# Sub-heading\n- bullet with [[3]] gap\nLabel: [[4]]" }
//             { "kind": "table", "headers": ["Course", "Day", "Cost"], "rows": [["Pottery", "[[5]]", "£40"], ...] }
//             { "kind": "flow", "steps": ["Beans are harvested by [[6]].", "They are left to [[7]] for a week."] }
// with a word bank: add "options": [{ "key": "A", "text": "habitat" }, ...] and answer with the key: ["C"]

// map-labelling (listening part 2): letters on the map are candidate positions; some are distractors
{ "id": "g8", "type": "map-labelling", "instructions": "Label the map below. Choose the correct letter, A-H, for each place.",
  "map": { "height": 70, "compass": true, "features": [
      { "kind": "road", "points": [[0, 35], [100, 35]], "label": "Mill Road" },
      { "kind": "river", "points": [[0, 62], [45, 58], [100, 66]] },
      { "kind": "building", "x": 8, "y": 8, "w": 18, "h": 14, "label": "Reception" },
      { "kind": "building", "x": 40, "y": 8, "w": 16, "h": 14, "letter": "A" },
      { "kind": "area", "fill": "park", "x": 62, "y": 6, "w": 30, "h": 22, "letter": "B" },
      { "kind": "point", "icon": "entrance", "x": 50, "y": 38, "label": "Main gate" },
      { "kind": "you-are-here", "x": 50, "y": 44 } ] },
  "items": [{ "n": 13, "prompt": "Cafe", "answer": ["A"], "explanation": "...", "evidence": "..." }] }
```

Map canvas: x 0-100 (left to right), y 0-height (top to bottom). Lettered positions must look alike so the drawing
does not give answers away: use plain `building` boxes or one neutral `area` fill (`park`) for every lettered
position, never a telling fill such as `forest` or `water`. Line labels are drawn near the middle of the line. Keep features 4+ units from the edges, avoid
overlaps, give roads/rivers labels the speaker can refer to, and make the spoken directions sufficient to find each
answer uniquely (use compass points only if `compass: true`).

## Reading

- **Academic** (`ac-tNN-pN`): one text of **750-950 words**, 6-9 labelled paragraphs (A, B, C ...), magazine /
  journal / book-extract style for an educated non-specialist. Passage 1 is descriptive and factual (difficulty 1),
  passage 2 is discursive (2), passage 3 is argumentative with opinion and abstraction (3). Passages 1 and 2 have
  **13** questions, passage 3 has **14**. Use 2-4 question types per passage; cover the full range across a test.
- **General Training** (`gt-tNN-sN`): section 1 = two or three short everyday texts (notices, adverts, timetables,
  leaflets; 500-850 words total, **14** questions); section 2 = two work-related texts (job descriptions, policies,
  training info; 550-850 words total, **13** questions); section 3 = one longer general-interest text (750-950 words,
  **13** questions). Give each text a `title` and `format`. Write everyday documents as realistic blocks: one
  `paragraphs` entry per block, with `"style": "heading"` for sub-headings, `"style": "bullet"` for list items and
  `"style": "note"` for small print or a sign-off (plain paragraphs need no style). Keep each block on one line.
  General Training uses True/False/Not Given (not Yes/No/Not Given) and does not use matching sentence endings.
- Include a short `glossary` (3-8 terms) only for genuinely specialised words.

## Listening (`ls-tNN-pN`)

- Part 1: everyday transactional conversation (booking, enquiry); form/note/table completion dominates; include
  spelled-out names, numbers, dates, prices, corrections ("no, sorry, the fifteenth"). Part 2: everyday monologue
  (tour, facility, local radio); multiple choice + map labelling or matching. Part 3: academic discussion between
  2-3 speakers (tutor + students); multiple choice, matching, multiple-select. Part 4: academic lecture monologue;
  note/summary completion, usually ONE WORD ONLY.
- Script **700-1000 words** (about 5-7 minutes), natural spoken English with hesitations, signposting and
  **distractors**: an option is mentioned then rejected; a number is given then corrected. Exactly **10** questions.
  Answers come **in order** and at a fair pace (not two answers in one sentence).
- The script is performed by **text-to-speech**: write what should be heard. Spell names aloud as letters separated
  by hyphens ("that's H-A-R-T-L-E-Y"), write numbers the way they are said when ambiguity matters ("oh seven seven
  double two"), keep each turn under ~90 words (split long monologues into several consecutive turns by the same
  speaker), and avoid stage directions, sound effects and bracketed notes. Do not write "Question 1" in the script.
- Give each speaker a `gender` and an `accent` (the real test uses British, Australian, New Zealand and North
  American voices: mix british, australian, new-zealand, american and canadian across the bank). Typed answers must be spelled as heard; list sensible variants that fit the word limit.
- Numbers, times and names in scripts: write times as `6:30` and prices as `£96` (voices read these well); the
  marker already treats `6.30`, `6:30`, `6.30pm` and `6:30 pm` alike, so one variant is enough (add `18.30` only
  if it is also right). Phone numbers are said digit by digit in the script ("oh seven seven double oh ...") and
  keyed as digits (`["07700 900146"]`). A spelt name is written `D-E-V-E-R-I-L-L` in the script and keyed as the
  word. If a name is an answer, do not put it in that speaker's `name` field (use the first name only): the
  player shows speaker names.

## Vocabulary decks

- Choose words that genuinely raise a band: precise, topic-useful, collocating words at B2-C1, not obscure rarities.
  Mix parts of speech. `band` = level at which the word is typical (5 = B1, 6 = B2, 7 = C1, 8 = C2); aim for mostly
  6-7 with some 5 and 8.
- `definition`: clear learner definition in simple words (do not use the word itself). `example`: one natural
  sentence in an IELTS context (essay / report / speaking) that uses the exact term or an inflection of it.
- `collocations`: real, frequent partners. `synonyms`: true near-synonyms in the same register. `family`: other
  forms with part of speech. `ipa`: British IPA in slashes only when you are confident; otherwise omit.
- `note`: a usage trap or tip when there is one (countability, preposition, formality, common learner error).
- IPA style: Oxford learner's dictionary conventions (British), e.g. `/ˈlɪtə(r)/`, `/səˈsteɪnəbl/`. Multi-word
  nouns are `noun`; verb + preposition/particle items are `phrasal verb`.

## Grammar lessons

- Teach the way a great teacher does: short explanation, pattern, examples that could appear in an IELTS answer,
  typical learner mistakes (wrong / right / why), then how to use it in Writing and Speaking.
- 12-20 exercises per lesson mixing at least three kinds (`mcq`, `gap`, `order`, `spot`, `match`). Every exercise
  has exactly one correct answer (for `gap`, list all acceptable forms incl. contractions) and an explanation that
  names the rule. `order`: tokens in the correct order, one unambiguous correct sentence (avoid movable adverbs);
  tiles are shown exactly as written, so capitalise the first token and attach the final punctuation to the last one. `spot`: split the sentence
  into 4-7 segments; `errorIndex` -1 means the sentence is correct (use that sometimes).

## Writing

- Prompts keep their line breaks: put a blank line between the task description and the instruction sentence.
- Places in Task 1 data: the figures are invented, so do not present them as statistics about real countries or
  cities. Use categories that need no real place (age groups, products, sectors), neutral labels ("City A", "the
  northern region") or plainly invented place names.
- **Task 1 Academic**: design a realistic data set first (plausible numbers, clear trends, something to compare),
  encode it as `visuals`, then write the report from the data. Every figure in the model answer must match the
  visual exactly. Structure: introduction (paraphrase), clear **overview** paragraph, two detail paragraphs. No
  opinions, no conclusions beyond the data. 165-200 words.
- **Letters (General Training)**: cover all three bullets fully, consistent tone, correct opening/closing for the
  tone (Dear Sir or Madam ... Yours faithfully; Dear Mr Khan ... Yours sincerely; Dear Anna ... Best wishes).
  160-200 words.
- **Task 2**: an original question in authentic exam style; a model essay of 270-310 words with a clear position,
  two developed body paragraphs (idea, explanation, specific example), natural cohesion, precise vocabulary. Vary
  the stance and structure across essays. `highlights` quote phrases verbatim from the model.
- **Task 2 `band6`** (new items): a second answer to the same question at band 6 or 6.5, 250-310 words, 4-5
  paragraphs. It answers the question and has a position, but shows what really holds a band 6 writer back:
  less precise vocabulary with some repetition, mechanical linking ("Firstly", "Moreover" on every paragraph), a
  generalised or thinly developed example, a few grammar slips and a less clear conclusion. It must stay
  believable (no caricature, no spelling errors in every line). `comments` say what holds it at that band for each
  criterion; 3-6 `annotations` quote it verbatim (mostly weaknesses with a `fix`, at least one strength).
- **Band samples**: the same question answered at three levels. Lower bands must contain *realistic* learner
  errors (grammar slips, repetition, memorised phrases, thin development, weak cohesion), not caricature.
  Annotations quote the sample verbatim.

## Speaking

- Sample answers are **spoken English**: contractions, natural fillers used sparingly ("well", "to be honest",
  "I suppose"), idiomatic but not showy, clear structure (answer, reason, example). Never essay-like.
- Part 1 answers 40-70 words; Part 2 long turn 210-270 words covering every bullet; Part 3 answers 60-110 words
  showing the stated function (compare, speculate, evaluate ...).
- Speakers in samples come from many backgrounds; avoid one fixed persona. Keep personal details generic enough
  for learners to adapt.

- Band samples: the lower-band `samples[].text` deliberately contains learner errors and misspellings; house style
  rules apply to comments, notes and fixes, not to those texts. Annotation quotes must be unique within the sample.
- Pronunciation: word-stress `syllables` are spoken beats that spell the word when joined; give `pos` when the
  same spelling appears twice (noun/verb pairs); British reference accent; mention common alternatives in `note`.

## Guide articles, FAQ, myths, tips

- Facts must come from `docs/research/*.md` and `docs/research/facts.json` (already fact-checked). Do not state a
  number, date, fee or rule that is not in the research. When rules vary by country or change over time, say so and
  point the learner to the official IELTS website.
- Articles are practical and skimmable: `##` sections, short paragraphs, numbered steps, a worked mini-example
  where it helps, a "common traps" list. No H1. 500-1100 words unless told otherwise.
