/**
 * Print a reading / listening set or a grammar lesson WITHOUT the answer key, for a blind solve.
 *   npx tsx scripts/quiz-view.ts src/content/data/reading/ac-t01-p1.json
 * Then write your answers as JSON ({ "1": "B", "2": "NOT GIVEN", "3": "clay jars", ... }; for grammar exercises use
 * the exercise id as the key) and compare with:  npx tsx scripts/quiz-check.ts <file> <answers.json>
 */
import { readFileSync } from 'node:fs';
import type { Exercise, GrammarLesson, ListeningSet, QuestionGroup, ReadingSet } from '../src/content/schema';

const file = process.argv[2];
if (!file) { console.error('usage: quiz-view <content.json>'); process.exit(1); }
const d = JSON.parse(readFileSync(file, 'utf8')) as ReadingSet | ListeningSet | GrammarLesson;
const out: string[] = [];

function groups(gs: QuestionGroup[]) {
  for (const g of gs) {
    out.push(`\n--- ${g.type} ---`, g.instructions);
    if (g.wordLimit) out.push(`[${g.wordLimit}]`);
    if (g.prompt) out.push(g.prompt);
    if (g.options) out.push(`${g.optionsTitle ?? 'Options'}${g.allowReuse ? ' (may be reused)' : ''}:`, ...g.options.map((o) => `  ${o.key}  ${o.text}`));
    if (g.body) {
      if (g.body.title) out.push(`# ${g.body.title}`);
      if (g.body.kind === 'text') out.push(g.body.text);
      else if (g.body.kind === 'flow') out.push(...g.body.steps.map((s, i) => `  ${i + 1}. ${s}`));
      else out.push(g.body.headers.join(' | '), ...g.body.rows.map((r) => r.join(' | ')));
    }
    if (g.map) out.push('MAP features (x 0-100, y 0-' + g.map.height + ', north is up):', ...g.map.features.map((f) => '  ' + JSON.stringify(f)));
    for (const it of g.items) {
      out.push(`Q${it.n}. ${it.prompt ?? '(gap in the text above)'}`);
      if (it.choices) out.push(...it.choices.map((c, i) => `     ${'ABCDE'[i]}  ${c}`));
    }
  }
}

function exercises(list: Exercise[]) {
  for (const e of list) {
    if (e.kind === 'mcq') out.push(`\n[${e.id}] mcq: ${e.prompt}`, ...e.options.map((o, i) => `     ${i}  ${o}`), '   (answer with the option index)');
    else if (e.kind === 'gap') out.push(`\n[${e.id}] gap: ${e.prompt}${e.hint ? `   (hint: ${e.hint})` : ''}`);
    else if (e.kind === 'order') out.push(`\n[${e.id}] order: ${e.prompt ?? 'Build the sentence'}`, `     tokens (alphabetical): ${[...e.tokens].sort((a, b) => a.localeCompare(b)).join(' | ')}`, '   (answer with the full sentence)');
    else if (e.kind === 'spot') out.push(`\n[${e.id}] spot the error: ${e.segments.map((s, i) => `(${i}) ${s}`).join('  ')}`, '   (answer with the index of the wrong segment, or -1 if the sentence is correct)');
    else out.push(`\n[${e.id}] match: ${e.prompt}`, `     left: ${e.pairs.map((p) => p[0]).join(' | ')}`, `     right (alphabetical): ${e.pairs.map((p) => p[1]).sort((a, b) => a.localeCompare(b)).join(' | ')}`, '   (answer with "left=right; left=right; ...")');
  }
}

if (d.kind === 'reading') {
  out.push(`READING ${d.id}: ${d.title}`);
  for (const t of d.texts) {
    out.push('', t.title ? `## ${t.title}${t.format ? ` (${t.format})` : ''}` : '##');
    for (const p of t.paragraphs) out.push(`${p.label ? p.label + '  ' : ''}${p.text}`, '');
  }
  groups(d.groups);
} else if (d.kind === 'listening') {
  out.push(`LISTENING ${d.id}: ${d.title}`, d.scenario, '', 'SPEAKERS: ' + d.speakers.map((s) => `${s.id}=${s.name} (${s.role})`).join(', '), '');
  for (const t of d.script) out.push(`${t.speaker}: ${t.text}`);
  groups(d.groups);
} else if (d.kind === 'grammar-lesson') {
  out.push(`GRAMMAR ${d.id}: ${d.title}`);
  exercises(d.exercises);
} else {
  console.error('quiz-view supports reading, listening and grammar-lesson files');
  process.exit(1);
}
console.log(out.join('\n'));
