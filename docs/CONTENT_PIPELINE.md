# Content pipeline

How new practice content is written, independently reviewed and accepted into the bank. It runs at zero cost
inside Claude chat sessions: one agent writes, a different agent reviews without seeing the answers, and scripts
check everything a machine can. Counts in reports are the items that passed, never the target.

## Steps

1. **Write.** A writer agent follows `docs/CONTENT_GUIDE.md` and `docs/pipeline/writer.md` for its slice (ids,
   topics, types). It runs `npm run content:check -- <its files>` until every file prints a clean `✓`, then
   re-solves its own questions cold.
2. **Blind paper (Reading, Listening).** `npm run content:paper -- --out <dir> <files>` writes each set as a
   candidate paper with no answers, evidence or explanations, plus an empty answer sheet. The papers go to a
   scratch folder outside the repository.
3. **Independent review.** A second agent, which did not write the item, follows `docs/pipeline/reviewer.md`.
   - Reading and Listening: it sits the paper as a candidate, fills the answer sheet and notes every question it
     doubts. `npm run content:mark -- <set.json> <answers.json>` then lists each disagreement with the key and
     the evidence.
   - Writing, Speaking, vocabulary and grammar: it reads the file against a checklist (task fully answered, figures
     match the visual, bullets covered, natural spoken style, true facts, British English, a realistic band 6
     answer) and returns pass, fix (with the exact fix) or drop for every item. Grammar exercises are solved blind.
4. **Resolve.** Every disagreement or doubt goes back to the writer. The item is rewritten until a candidate who
   reads carefully can reach only the keyed answer, or it is dropped. A disagreement is never settled by changing
   the key to the reviewer's answer without checking the text.
5. **Accept.** `npm run content:check` again on the final files, then the full test suite (`npm test`, which
   validates the whole bank) and `npm run build`.

## Machine checks (`content:check`)

- The validator: schema, lengths, paragraph labels, question counts and order, verbatim evidence, typed answers
  that appear in the text within the word limit, answer letters spread across positions.
- House style: British spelling (a list of American forms and every -ize/-yze word), no em dashes, no stock filler
  ("In today's world", "delve" ...). Band 6 answers and band samples keep their deliberate slips. Notes that teach
  the contrast are not flagged: a spelling in a sentence that labels it American ("skilful (American: skillful)"),
  a `misspellings` list, and a stock phrase in quotes in a sentence that warns against it ("avoid stock openers
  such as 'In this day and age'").
- Originality: no run of eight words shared with any other file in the bank (common letter openings excepted), no
  item id used twice, warnings for near-duplicate titles and Task 2 questions.
- Writing Task 1: every number in the model answer is in the visual, or is a difference or sum of two of its values.

## What a person still checks

The scripts and the second reviewer catch mistakes; they do not prove quality. Each batch is sent to Ahsan to read
before the next, larger batch is written.
