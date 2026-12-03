/**
 * Compare a blind solve with the answer key.
 *   npx tsx scripts/quiz-check.ts <content.json> <answers.json>
 * answers.json: { "1": "B", "2": "NOT GIVEN", ... } (question number -> answer) or, for grammar, { "<exercise id>": answer }.
 */
import { readFileSync } from 'node:fs';
import type { GrammarLesson, ListeningSet, ReadingSet } from '../src/content/schema';
import { matchesAnswer, normalizeAnswer } from '../src/content/text';

const [file, answersFile] = process.argv.slice(2);
if (!file || !answersFile) { console.error('usage: quiz-check <content.json> <answers.json>'); process.exit(1); }
const d = JSON.parse(readFileSync(file, 'utf8')) as ReadingSet | ListeningSet | GrammarLesson;
const given = JSON.parse(readFileSync(answersFile, 'utf8')) as Record<string, string | number>;
let ok = 0;
let total = 0;
const miss: string[] = [];

if (d.kind === 'reading' || d.kind === 'listening') {
  for (const g of d.groups) {
    if (g.type === 'multiple-select') {
      const want = new Set(g.items.map((it) => it.answer[0]));
      const got = new Set(g.items.map((it) => String(given[String(it.n)] ?? '').trim().toUpperCase()));
      for (const it of g.items) {
        total += 1;
        const mine = String(given[String(it.n)] ?? '').trim().toUpperCase();
        if (want.has(mine)) ok += 1;
        else miss.push(`Q${it.n} [${g.type}] you: "${mine}"  key set: ${[...want].join('+')}  (your set: ${[...got].join('+')})\n     key explanation: ${it.explanation}`);
      }
      continue;
    }
    const typed = g.type === 'sentence-completion' || g.type === 'short-answer' || (!!g.body && !g.options);
    for (const it of g.items) {
      total += 1;
      const mine = String(given[String(it.n)] ?? '');
      const good = typed ? matchesAnswer(mine, it.answer) : normalizeAnswer(mine) === normalizeAnswer(it.answer[0] ?? '');
      if (good) ok += 1;
      else miss.push(`Q${it.n} [${g.type}] you: "${mine}"  key: ${it.answer.join(' / ')}\n     key explanation: ${it.explanation}\n     key evidence: ${it.evidence ?? '(none)'}`);
    }
  }
} else if (d.kind === 'grammar-lesson') {
  for (const e of d.exercises) {
    total += 1;
    const mine = given[e.id];
    let good = false;
    let key = '';
    if (e.kind === 'mcq') { key = `${e.answer} (${e.options[e.answer]})`; good = Number(mine) === e.answer; }
    else if (e.kind === 'gap') { key = e.answers.join(' / '); good = matchesAnswer(String(mine ?? ''), e.answers); }
    else if (e.kind === 'order') { key = e.tokens.join(' '); good = normalizeAnswer(String(mine ?? '')) === normalizeAnswer(e.tokens.join(' ')); }
    else if (e.kind === 'spot') { key = `${e.errorIndex}${e.correction ? ` -> ${e.correction}` : ''}`; good = Number(mine) === e.errorIndex; }
    else {
      key = e.pairs.map((p) => `${p[0]}=${p[1]}`).join('; ');
      const mineMap = new Map(String(mine ?? '').split(';').map((s) => s.split('=').map((x) => normalizeAnswer(x)) as [string, string]));
      good = e.pairs.every((p) => mineMap.get(normalizeAnswer(p[0])) === normalizeAnswer(p[1]));
    }
    if (good) ok += 1;
    else miss.push(`[${e.id}] (${e.kind}) you: "${String(mine)}"  key: ${key}\n     key explanation: ${'explanation' in e ? e.explanation ?? '' : ''}`);
  }
} else {
  console.error('quiz-check supports reading, listening and grammar-lesson files');
  process.exit(1);
}

console.log(`${ok}/${total} of your answers match the key.`);
if (miss.length) console.log(`\nMISMATCHES (decide for each: was the solver wrong, or is the key / question flawed?):\n\n${miss.join('\n\n')}`);
