/**
 * Step 3 of the content pipeline (docs/CONTENT_PIPELINE.md): mark the independent reviewer's blind answers against
 * the writer's key, with the app's own marker, so "correct" means exactly what it means for a learner.
 *
 *   npm run content:mark -- src/content/data/reading/ac-t09-p1.json <dir>/ac-t09-p1.answers.json [--json]
 *
 * Every disagreement, and every question the reviewer marked as doubtful, is listed with the key and evidence.
 * Exit code 1 when anything needs a decision (fix the item or drop the set).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ListeningSet, ReadingSet } from '../../src/content/schema';
import { markSet } from '../../src/engine/questions/mark';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const asJson = process.argv.includes('--json');
const [setFile, answersFile] = args;
if (!setFile || !answersFile) {
  console.error('usage: npm run content:mark -- <set.json> <answers.json> [--json]');
  process.exit(2);
}
const set = JSON.parse(readFileSync(resolve(setFile), 'utf8')) as ReadingSet | ListeningSet;
const sheet = JSON.parse(readFileSync(resolve(answersFile), 'utf8')) as { answers?: Record<string, string>; doubts?: Record<string, string> };
const answers = Object.fromEntries(Object.entries(sheet.answers ?? {}).map(([n, a]) => [Number(n), String(a ?? '')]));
const result = markSet(set.groups, answers);
const items = new Map(set.groups.flatMap((g) => g.items.map((it) => [it.n, it] as const)));

const issues = Object.entries(result.items)
  .map(([n, r]) => ({ n: Number(n), ...r }))
  .filter((r) => !r.ok || sheet.doubts?.[String(r.n)])
  .sort((a, b) => a.n - b.n)
  .map((r) => ({
    n: r.n,
    type: r.type,
    reviewer: r.given || '(blank)',
    key: r.expected.join(' / '),
    agrees: r.ok,
    doubt: sheet.doubts?.[String(r.n)] ?? null,
    evidence: items.get(r.n)?.evidence ?? '(none: NOT GIVEN)',
  }));

if (asJson) {
  console.log(JSON.stringify({ id: set.id, correct: result.correct, total: result.total, issues }, null, 2));
} else {
  console.log(`${set.id}: reviewer agrees with the key on ${result.correct} of ${result.total}`);
  for (const i of issues) {
    console.log(`\n  Q${i.n} [${i.type}] ${i.agrees ? 'agrees, but doubtful' : 'DISAGREES'}`);
    console.log(`    reviewer: ${i.reviewer}`);
    console.log(`    key:      ${i.key}`);
    if (i.doubt) console.log(`    doubt:    ${i.doubt}`);
    console.log(`    evidence: ${i.evidence}`);
  }
}
process.exit(issues.length ? 1 : 0);
