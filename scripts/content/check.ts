/**
 * Step 1 and 4 of the content pipeline (docs/CONTENT_PIPELINE.md): everything a machine can check about new content,
 * on top of the validator.
 *
 *   npm run content:check -- src/content/data/writing/task2-16.json [...more files]
 *
 * - the validator (schema, lengths, verbatim evidence, answers in the text, question order ...)
 * - house style: British spelling, no em dashes, no stock filler phrases
 * - originality inside the bank: no long passages shared with any other content file, no near-duplicate titles
 *   or Task 2 questions
 * - Writing Task 1: every figure in the model answer can be found in the visual (or is a difference of two of its
 *   values), so the report never misquotes the chart
 *
 * Errors fail the run (exit 1); warnings are for the reviewer to judge.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ChartSpec } from '../../src/content/schema';
import { validateContent } from '../../src/content/validate';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dataDir = join(root, 'src/content/data');

/* ------------------------------------------------------------------ house style */

/** American spellings (and a few words) that British English writes differently. Matched as whole words. */
const AMERICAN: Record<string, string> = {
  color: 'colour', colors: 'colours', colored: 'coloured', colorful: 'colourful', favor: 'favour', favors: 'favours',
  favorite: 'favourite', favorites: 'favourites', favorable: 'favourable', honor: 'honour', honored: 'honoured',
  labor: 'labour', neighbor: 'neighbour', neighbors: 'neighbours', neighborhood: 'neighbourhood', neighborhoods: 'neighbourhoods',
  behavior: 'behaviour', behaviors: 'behaviours', behavioral: 'behavioural', flavor: 'flavour', flavors: 'flavours',
  humor: 'humour', rumor: 'rumour', harbor: 'harbour', vapor: 'vapour', endeavor: 'endeavour', savior: 'saviour',
  center: 'centre', centers: 'centres', centered: 'centred', theater: 'theatre', theaters: 'theatres', liter: 'litre',
  liters: 'litres', fiber: 'fibre', fibers: 'fibres', defense: 'defence', offense: 'offence', traveled: 'travelled',
  traveling: 'travelling', traveler: 'traveller', travelers: 'travellers', canceled: 'cancelled', canceling: 'cancelling',
  modeled: 'modelled', modeling: 'modelling', labeled: 'labelled', labeling: 'labelling', fueled: 'fuelled',
  enrollment: 'enrolment', fulfill: 'fulfil', skillful: 'skilful', catalog: 'catalogue', dialog: 'dialogue',
  gray: 'grey', jewelry: 'jewellery', aluminum: 'aluminium', cozy: 'cosy', plow: 'plough', math: 'maths',
  pajamas: 'pyjamas', mold: 'mould', moldy: 'mouldy', analog: 'analogue', judgment: 'judgement', aging: 'ageing',
  tumor: 'tumour', counseling: 'counselling', counselor: 'counsellor', jeweler: 'jeweller', marvelous: 'marvellous',
  woolen: 'woollen', practicing: 'practising', airplane: 'aeroplane', mom: 'mum', programs: 'programmes (or programs for software)',
  program: 'programme (or program for software)',
};
/** -ize / -yze words are written -ise / -yse in this bank. */
const IZE = /\b([a-z]+?)(iz|yz)(e|es|ed|ing|ation|ations|er|ers)\b/gi;
const IZE_OK = new Set(['size', 'sizes', 'sized', 'sizing', 'seize', 'seizes', 'seized', 'seizing', 'prize', 'prizes', 'prized', 'capsize', 'capsized', 'resize', 'resized', 'downsize', 'downsized', 'downsizing', 'oversized', 'bite-size', 'baize', 'maize', 'citizen', 'citizens', 'denizen', 'denizens', 'belize']); // denizen is -ize in British English too; Belize is a proper noun
const FILLER = [
  /in today'?s (?:world|society|modern world)/i, /in this day and age/i, /in the modern era/i, /\bas an ai\b/i, /\bdelve\b/i,
  /\btapestry\b/i, /it is important to note that/i, /plays? a pivotal role/i, /\bnavigat(?:e|ing) the complexities\b/i,
];

type Prose = { path: string; text: string; learner: boolean; misspelling: boolean; siblings: string };

/**
 * Strings that are deliberately learner-like (band 6 answers, band samples) keep their slips: skip spelling there.
 * A `misspellings` list (spelling decks) holds wrong spellings on purpose: skip spelling there too.
 * `siblings` is the other text of the same object (a confused-words entry's meaning, for instance), used only to
 * tell whether "program" means software.
 */
function proseStrings(value: unknown, path: string, out: Prose[], siblings = '') {
  if (typeof value === 'string') {
    out.push({
      path, text: value, siblings,
      learner: /\.band6\.text$|\.samples\[\d+\]\.text$/.test(path),
      misspelling: /\.misspellings\[\d+\]$/.test(path),
    });
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => proseStrings(v, `${path}[${i}]`, out, siblings));
  } else if (value && typeof value === 'object') {
    const own = Object.values(value).filter((v): v is string => typeof v === 'string').join(' ');
    for (const [k, v] of Object.entries(value)) {
      if (k === 'id' || k === 'kind' || k === 'answer' || k === 'evidence') continue; // evidence repeats the text
      proseStrings(v, `${path}.${k}`, out, own);
    }
  }
}

/** The sentence of `text` around character `at` (split at . ! ? and line breaks). */
function sentenceAt(text: string, at: number): string {
  const before = text.slice(0, at).search(/[^.!?\n]*$/);
  const after = text.slice(at).search(/[.!?\n]/);
  return text.slice(before, after < 0 ? text.length : at + after);
}
/** A note that teaches the contrast names the other spelling as American in the same sentence: "skilful (American: skillful)". */
const LABELLED_AMERICAN = /\b(?:American|US|AmE)\b/;
/** A stock phrase quoted as an example of what not to write: "stock openers such as 'In this day and age'". */
const QUOTES = `'"‘’“”`;
const WARNED_OFF = /\b(?:stock|tired|clich[eé]s?|clich[eé]d|memori[sz]ed|formulaic|overused|avoid)\b/i;
function quotedAsBadExample(text: string, at: number, length: number): boolean {
  return QUOTES.includes(text[at - 1] ?? '') && QUOTES.includes(text[at + length] ?? '') && WARNED_OFF.test(sentenceAt(text, at));
}

/* ------------------------------------------------------------------ originality */

/** The long prose of a content file: passages, transcripts, model answers and samples. */
function longProse(d: Record<string, unknown>): string {
  const parts: string[] = [];
  const take = (s: unknown) => { if (typeof s === 'string' && s.split(/\s+/).length >= 25) parts.push(s); };
  const walk = (v: unknown, key = '') => {
    if (typeof v === 'string') { if (['text', 'modelAnswer', 'sample'].includes(key)) take(v); }
    else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'groups' && k !== 'evidence') walk(x, k);
  };
  walk(d);
  return parts.join('\n');
}

const SHINGLE = 8;
function shingles(s: string): Set<string> {
  const w = s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + SHINGLE <= w.length; i++) out.add(w.slice(i, i + SHINGLE).join(' '));
  return out;
}

const STOP = new Set('a an the of to in on for and or with by at from is are be your my their this that how why what which do does should some people'.split(' '));
function keywords(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z ]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
}
function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let both = 0;
  for (const x of a) if (b.has(x)) both += 1;
  return both / (a.size + b.size - both);
}

/** Titles and Task 2 questions of every item, for near-duplicate checks. */
function titles(d: Record<string, unknown>): { id: string; title: string; prompt?: string }[] {
  if (Array.isArray(d.items)) {
    return (d.items as Record<string, unknown>[])
      .filter((it) => typeof it.title === 'string' || typeof it.topic === 'string')
      .map((it) => ({ id: String(it.id), title: String(it.title ?? it.topic), prompt: d.kind === 'writing-task2' ? String(it.prompt) : undefined }));
  }
  return typeof d.title === 'string' && (d.kind === 'reading' || d.kind === 'listening') ? [{ id: String(d.id), title: d.title }] : [];
}

/* ------------------------------------------------------------------ Writing Task 1 figures */

function numbersIn(s: string): number[] {
  return (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => Number(x.replace(/,/g, ''))).filter((n) => Number.isFinite(n));
}

function chartNumbers(c: ChartSpec): number[][] {
  switch (c.kind) {
    case 'line': case 'bar':
      return [...c.series.map((s) => s.values), c.categories.flatMap(numbersIn)];
    case 'pie':
      return c.pies.map((p) => [...p.slices.map((s) => s.value), ...numbersIn(p.title)]);
    case 'table':
      return [...c.rows.map((r) => r.flatMap((cell) => (typeof cell === 'number' ? [cell] : numbersIn(cell)))), c.columns.flatMap(numbersIn)];
    case 'process':
      return [c.steps.flatMap((s) => [...numbersIn(s.label), ...numbersIn(s.detail ?? '')])];
    case 'maps':
      return [c.maps.flatMap((m) => [...numbersIn(m.caption), ...m.spec.features.flatMap((f) => ('label' in f && f.label ? numbersIn(f.label) : 'text' in f ? numbersIn(f.text) : []))])];
  }
}

function unknownFigures(answer: string, visuals: ChartSpec[], prompt: string): number[] {
  const groups = visuals.flatMap(chartNumbers);
  const known = new Set<number>([...groups.flat(), ...numbersIn(prompt), ...visuals.flatMap((v) => numbersIn(v.title))]);
  const round = (n: number) => Math.round(n * 100) / 100;
  // Charts in thousands or millions: "620,000" in the report is 620 on the chart.
  const isKnown = (n: number) => known.has(round(n)) || known.has(round(n / 1000)) || known.has(round(n / 1_000_000));
  // A difference or sum of two values in the same series/row is a fair derived figure ("a rise of 12 points").
  for (const g of groups) for (const a of g) for (const b of g) { known.add(round(Math.abs(a - b))); known.add(round(a + b)); }
  const words = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  return [...new Set(numbersIn(answer))].filter((n) => !isKnown(n) && !words.has(n));
}

/* ------------------------------------------------------------------ run */

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

const files = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((f) => resolve(f));
if (!files.length) {
  console.error('usage: npm run content:check -- <file.json> [...]');
  process.exit(2);
}
const checked = new Set(files);
// Other writers may be mid-way through a file: skip anything that does not parse yet.
const bank = walk(dataDir).filter((f) => !checked.has(f)).flatMap((f) => {
  try {
    return [{ file: f, data: JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown> }];
  } catch {
    return [];
  }
});
const bankShingles = bank.map((b) => ({ file: b.file, set: shingles(longProse(b.data)) }));
// Formulae that many files share ("Dear Sir or Madam, I am writing to ...") are not copying: ignore runs found in 3+ files.
const df = new Map<string, number>();
for (const b of bankShingles) for (const s of b.set) df.set(s, (df.get(s) ?? 0) + 1);
const formulaic = (s: string) => (df.get(s) ?? 0) >= 3 || /^(?:dear |.*\byours (?:faithfully|sincerely)\b)/.test(s);
const bankTitles = bank.flatMap((b) => titles(b.data).map((t) => ({ ...t, file: b.file })));

let errorCount = 0;
let warnCount = 0;
const loaded = files.map((f) => ({ file: f, data: JSON.parse(readFileSync(f, 'utf8')) as Record<string, unknown> }));

for (const [i, { file, data }] of loaded.entries()) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const res = validateContent(data, basename(file, '.json'));
  errors.push(...res.errors);
  warnings.push(...res.warnings);

  const strings: Prose[] = [];
  proseStrings(data, '', strings);
  for (const s of strings) {
    if (/—/.test(s.text)) errors.push(`${s.path}: em dash; use a comma, colon, semicolon or brackets`);
    for (const f of FILLER) {
      for (const m of s.text.matchAll(new RegExp(f.source, 'gi'))) {
        if (!quotedAsBadExample(s.text, m.index, m[0].length)) errors.push(`${s.path}: stock phrase "${m[0]}"`);
      }
    }
    if (s.learner || s.misspelling) continue;
    const labelled = (at: number) => LABELLED_AMERICAN.test(sentenceAt(s.text, at));
    for (const m of s.text.matchAll(/\b[A-Za-z]+\b/g)) {
      const w = m[0].toLowerCase();
      const software = w.startsWith('program') && /computer|software|app\b|coding/i.test(`${s.text} ${s.siblings}`);
      if (AMERICAN[w] && !software && !labelled(m.index)) errors.push(`${s.path}: American spelling "${m[0]}" (British: ${AMERICAN[w]})`);
    }
    for (const m of s.text.matchAll(IZE)) {
      if (!IZE_OK.has(m[0].toLowerCase()) && !labelled(m.index)) errors.push(`${s.path}: "-ize/-yze" spelling "${m[0]}"; this bank uses -ise/-yse`);
    }
  }

  // Originality: long prose shared with any other file (bank or this batch).
  const mine = shingles(longProse(data));
  const others = [...bankShingles, ...loaded.filter((_, j) => j !== i).map((o) => ({ file: o.file, set: shingles(longProse(o.data)) }))];
  for (const o of others) {
    let shared = 0;
    for (const s of mine) if (o.set.has(s) && !formulaic(s)) shared += 1;
    if (shared >= 3) errors.push(`shares ${shared} eight-word runs with ${relative(root, o.file)}; rewrite so the text is original`);
  }
  for (const t of titles(data)) {
    for (const b of [...bankTitles, ...loaded.filter((_, j) => j !== i).flatMap((o) => titles(o.data).map((x) => ({ ...x, file: o.file })))]) {
      if (b.id === t.id && b.file !== file) errors.push(`item id "${t.id}" already used in ${relative(root, b.file)}`);
      const sim = jaccard(keywords(t.title), keywords(b.title));
      if (sim >= 0.6 && b.id !== t.id) warnings.push(`"${t.title}" looks like "${b.title}" (${relative(root, b.file)}); check it is not a repeat`);
      if (t.prompt && b.prompt && jaccard(keywords(t.prompt), keywords(b.prompt)) >= 0.45) warnings.push(`Task 2 question "${t.id}" is close to "${b.id}" (${relative(root, b.file)})`);
    }
  }

  // Writing Task 1: figures in the model answer must come from the visual.
  if (data.kind === 'writing-task1') {
    for (const it of data.items as { id: string; modelAnswer: string; visuals: ChartSpec[]; prompt: string }[]) {
      const stray = unknownFigures(it.modelAnswer, it.visuals, it.prompt);
      if (stray.length) warnings.push(`task "${it.id}": figures ${stray.join(', ')} in the model answer are not in the visual; check each one`);
    }
  }

  const rel = relative(root, file);
  errorCount += errors.length;
  warnCount += warnings.length;
  if (!errors.length && !warnings.length) console.log(`✓ ${rel}`);
  else {
    console.log(`\n${errors.length ? '✗' : '⚠'} ${rel}`);
    for (const e of [...new Set(errors)]) console.log(`  ERROR  ${e}`);
    for (const w of [...new Set(warnings)]) console.log(`  warn   ${w}`);
  }
}
console.log(`\n${files.length} file(s): ${errorCount} error(s), ${warnCount} warning(s)`);
process.exit(errorCount ? 1 : 0);
