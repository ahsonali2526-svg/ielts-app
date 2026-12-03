# Writer brief

You are writing practice content for Cloud Nine IELTS, an IELTS preparation app (Academic and General Training).
Learners will trust it the way they trust an official practice book.

Repository: `/home/user/ielts-app`. Before writing, read:

- `docs/CONTENT_GUIDE.md` in full (the rules; they are part of your task).
- The schema of your kind in `src/content/schema.ts` (field comments are part of the spec).
- One existing file of your kind in `src/content/data/<folder>/` as a model of shape and quality. Do not copy its
  content, topics or wording.

## Rules that matter most

1. **Original.** Never reproduce or closely paraphrase real IELTS papers, Cambridge books, British Council / IDP
   samples or any published prep material. Familiar formats, new content.
2. **One defensible answer per question.** A careful candidate reading only the text must reach your key and
   nothing else. If a second option could be argued, rewrite the question.
3. **True.** General knowledge must be accurate. Experts, studies and organisations you need are fictional and
   plausibly named; never attribute invented findings to real people or bodies. Task 1 figures are invented and use
   neutral or invented places.
4. **British English**, straight quotes, no em dashes, no stock filler. Vary openings and structures so items do not
   feel cloned.
5. **Stay in your slice** (ids, files, topics, types given in your task). Other writers are working in parallel on
   other slices; never edit a file you were not asked to write.
6. **Avoid repeats.** List what the bank already has for your kind before you choose topics (for example
   `grep -ho '"title": "[^"]*"' src/content/data/<folder>/*.json | sort`), and pick fresh angles.

## Checking your work

Run, for your files only:

```
npm run content:check -- src/content/data/<folder>/<file>.json
```

Fix every error and every warning until each file prints `✓`. Then re-solve your own questions cold, as a
candidate would, and fix anything you hesitate over.

## Your report

Reply with: the files you wrote, the item count per file, anything you were unsure of, and any check warning you
judged to be fine (with why). Keep it short. Do not commit or push.

You may later receive an independent reviewer's findings on your items. For each one, either fix the item (re-run
the check) or explain with a quote from the text why the key stands. If an item cannot be made unambiguous, say so
and it will be dropped.
