/**
 * Step 2 of the content pipeline (docs/CONTENT_PIPELINE.md): turn Reading or Listening sets into a blind candidate
 * paper for the independent reviewer. The paper holds the text (or transcript) and the questions, never the
 * answers, evidence or explanations. An empty answer sheet is written next to it.
 *
 *   npm run content:paper -- --out <dir> src/content/data/reading/ac-t09-p1.json [...more files]
 *
 * Writes <dir>/<id>.paper.md and <dir>/<id>.answers.json ({ "answers": { "1": "" ... }, "doubts": {} }).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ListeningSet, MapFeature, QuestionGroup, ReadingSet } from '../../src/content/schema';
import { validateContent } from '../../src/content/validate';

const LETTERS = 'ABCDEFGHIJKLMNOP';

function gaps(s: string): string {
  return s.replace(/\[\[(\d+)\]\]/g, '($1) ________');
}

function feature(f: MapFeature): string {
  const tag = 'letter' in f || 'label' in f ? [('letter' in f && f.letter) ? `letter ${f.letter}` : '', ('label' in f && f.label) ? `"${f.label}"` : ''].filter(Boolean).join(', ') : '';
  const named = tag ? ` (${tag})` : '';
  switch (f.kind) {
    case 'road': case 'path': case 'railway': case 'river':
      return `- ${f.kind}${named} through ${f.points.map(([x, y]) => `(${x}, ${y})`).join(' to ')}`;
    case 'area':
      return `- ${f.fill} area${named}, ${f.shape ?? 'rect'} from x ${f.x} to ${f.x + f.w}, y ${f.y} to ${f.y + f.h}`;
    case 'building':
      return `- building${named}, x ${f.x} to ${f.x + f.w}, y ${f.y} to ${f.y + f.h}`;
    case 'point':
      return `- ${f.icon}${named} at (${f.x}, ${f.y})`;
    case 'label':
      return `- text "${f.text}" at (${f.x}, ${f.y})`;
    case 'you-are-here':
      return `- YOU ARE HERE at (${f.x}, ${f.y})`;
  }
}

function group(g: QuestionGroup): string {
  const ns = g.items.map((it) => it.n);
  const out: string[] = [`### Questions ${Math.min(...ns)}-${Math.max(...ns)}`, '', g.instructions];
  if (g.wordLimit) out.push('', `Word limit: ${g.wordLimit}`);
  if (g.prompt) out.push('', g.prompt);
  if (g.map) {
    out.push('', `Map (x runs 0-100 left to right, y runs 0-${g.map.height} top to bottom${g.map.compass ? '; north is up' : ''}):`);
    for (const f of g.map.features) out.push(feature(f));
  }
  if (g.options?.length) {
    out.push('', g.optionsTitle ? `${g.optionsTitle}:` : 'Options:');
    for (const o of g.options) out.push(`${o.key}. ${o.text}`);
  }
  if (g.body) {
    out.push('');
    if (g.body.title) out.push(`**${g.body.title}**`);
    if (g.body.kind === 'text') out.push(gaps(g.body.text));
    if (g.body.kind === 'flow') g.body.steps.forEach((s, i) => out.push(`${i + 1}. ${gaps(s)}`));
    if (g.body.kind === 'table') {
      out.push(`| ${g.body.headers.join(' | ')} |`, `| ${g.body.headers.map(() => '---').join(' | ')} |`);
      for (const row of g.body.rows) out.push(`| ${row.map(gaps).join(' | ')} |`);
    }
  }
  out.push('');
  for (const it of g.items) {
    if (!it.prompt && !it.choices) continue;
    out.push(`${it.n}. ${it.prompt ? it.prompt.replace(/____/g, '________') : ''}`.trimEnd());
    it.choices?.forEach((c, i) => out.push(`   ${LETTERS[i]}. ${c}`));
  }
  if (g.type === 'multiple-select') out.push(`(Give one letter for each of questions ${ns.join(', ')}.)`);
  return out.join('\n');
}

function reading(d: ReadingSet): string {
  const out = [`# ${d.title}`, '', `Reading, ${d.module === 'academic' ? 'Academic passage' : 'General Training section'} ${d.part}`, ''];
  for (const t of d.texts) {
    if (t.title) out.push(`## ${t.title}`, '');
    for (const p of t.paragraphs) out.push(`${p.label ? `${p.label}  ` : ''}${p.style === 'bullet' ? '- ' : ''}${p.text}`, '');
  }
  if (d.glossary?.length) out.push('Glossary:', ...d.glossary.map((g) => `- ${g.term}: ${g.meaning}`), '');
  return out.join('\n');
}

function listening(d: ListeningSet): string {
  const out = [`# ${d.title}`, '', `Listening, part ${d.part}. ${d.scenario}`, '', '## Transcript (heard once, in this order)', ''];
  const name = new Map(d.speakers.map((s) => [s.id, `${s.name} (${s.role})`]));
  for (const t of d.script) out.push(`${name.get(t.speaker) ?? t.speaker}: ${t.text}`, '');
  return out.join('\n');
}

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
if (outAt < 0 || !args[outAt + 1]) {
  console.error('usage: npm run content:paper -- --out <dir> <set.json> [...]');
  process.exit(2);
}
const outDir = resolve(args[outAt + 1]!);
const files = args.filter((_, i) => i !== outAt && i !== outAt + 1);
mkdirSync(outDir, { recursive: true });
let failed = false;
for (const file of files) {
  const raw: unknown = JSON.parse(readFileSync(resolve(file), 'utf8'));
  const res = validateContent(raw);
  const d = raw as ReadingSet | ListeningSet;
  if (!res.ok || (d.kind !== 'reading' && d.kind !== 'listening')) {
    console.error(`✗ ${file}: ${res.ok ? 'not a reading or listening set' : 'fails validation; fix it before review'}`);
    failed = true;
    continue;
  }
  const body = d.kind === 'reading' ? reading(d) : listening(d);
  const paper = `${body}\n## Questions\n\n${d.groups.map(group).join('\n\n')}\n`;
  const numbers = d.groups.flatMap((g) => g.items.map((it) => it.n)).sort((a, b) => a - b);
  writeFileSync(join(outDir, `${d.id}.paper.md`), paper);
  writeFileSync(join(outDir, `${d.id}.answers.json`), JSON.stringify({ answers: Object.fromEntries(numbers.map((n) => [String(n), ''])), doubts: {} }, null, 2) + '\n');
  console.log(`✓ ${d.id}: ${numbers.length} questions`);
}
process.exit(failed ? 1 : 0);
