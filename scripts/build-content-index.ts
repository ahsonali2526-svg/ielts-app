/**
 * Build src/content/generated/manifest.json from every valid file under src/content/data.
 *
 *   npm run content:index             -> invalid files are skipped with a warning
 *   npm run content:index -- --strict -> any invalid file (or duplicate id) fails the run
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Manifest, MockTestEntry } from '../src/content/manifest';
import { EMPTY_MANIFEST } from '../src/content/manifest';
import { KIND_FOLDER, type Accent, type QuestionType } from '../src/content/schema';
import { wordCount } from '../src/content/text';
import { validateContent } from '../src/content/validate';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/content/data');
const outFile = join(root, 'src/content/generated/manifest.json');
const strict = process.argv.includes('--strict');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

const m: Manifest = structuredClone(EMPTY_MANIFEST);
const c: Record<string, number> = {};
const add = (k: string, n = 1) => { c[k] = (c[k] ?? 0) + n; };
const problems: string[] = [];

for (const path of walk(dataDir)) {
  const file = relative(dataDir, path).split('\\').join('/');
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    problems.push(`${file}: not valid JSON (${(e as Error).message})`);
    continue;
  }
  const res = validateContent(raw, basename(path, '.json'));
  if (!res.ok || !res.data) {
    problems.push(`${file}: ${res.errors.length} error(s), first: ${res.errors[0]}`);
    continue;
  }
  const d = res.data;
  if (basename(dirname(path)) !== KIND_FOLDER[d.kind]) {
    problems.push(`${file}: kind "${d.kind}" belongs in ${KIND_FOLDER[d.kind]}/`);
    continue;
  }
  const base = { id: d.id, file };

  switch (d.kind) {
    case 'reading': {
      const questions = d.groups.reduce((a, g) => a + g.items.length, 0);
      const words = wordCount(d.texts.map((t) => t.paragraphs.map((p) => p.text).join(' ')).join(' '));
      m.reading.push({ ...base, module: d.module, test: d.test, part: d.part, title: d.title, blurb: d.blurb, topic: d.topic, difficulty: d.difficulty, questions, words, types: [...new Set(d.groups.map((g) => g.type))] as QuestionType[] });
      add('readingSets'); add('readingQuestions', questions); add('questions', questions); add('readingWords', words);
      break;
    }
    case 'listening': {
      const questions = d.groups.reduce((a, g) => a + g.items.length, 0);
      const words = wordCount(d.script.map((t) => t.text).join(' '));
      m.listening.push({ ...base, test: d.test, part: d.part, title: d.title, blurb: d.blurb, topic: d.topic, questions, words, seconds: Math.round((words / 150) * 60), types: [...new Set(d.groups.map((g) => g.type))] as QuestionType[], accents: [...new Set(d.speakers.map((s) => s.accent))] as Accent[], hasMap: d.groups.some((g) => !!g.map) });
      add('listeningSets'); add('listeningQuestions', questions); add('questions', questions); add('listeningMinutes', Math.round(words / 150));
      break;
    }
    case 'vocab-deck': {
      const bands: Record<string, number> = {};
      for (const it of d.items) bands[String(it.band)] = (bands[String(it.band)] ?? 0) + 1;
      m.vocabDecks.push({ ...base, title: d.title, description: d.description, category: d.category, ...(d.topic ? { topic: d.topic } : {}), count: d.items.length, bands });
      add('vocabDecks'); add('vocabItems', d.items.length);
      break;
    }
    case 'confused-words':
      m.confused.push({ ...base, title: d.title, count: d.items.length });
      add('confusedPairs', d.items.length); add('questions', d.items.reduce((a, it) => a + it.quiz.length, 0));
      break;
    case 'spelling':
      m.spelling.push({ ...base, title: d.title, count: d.items.length });
      add('spellingWords', d.items.length);
      break;
    case 'paraphrase':
      m.paraphrase.push({ ...base, title: d.title, count: d.items.length });
      add('paraphrases', d.items.length); add('questions', d.items.length);
      break;
    case 'grammar-lesson':
      m.grammar.push({ ...base, title: d.title, category: d.category, level: d.level, summary: d.summary, exercises: d.exercises.length });
      add('grammarLessons'); add('grammarExercises', d.exercises.length); add('questions', d.exercises.length);
      break;
    case 'mistakes':
      m.mistakes.push({ ...base, title: d.title, count: d.items.length });
      add('mistakes', d.items.length);
      break;
    case 'writing-task1':
      for (const it of d.items) m.task1.push({ id: it.id, file, visualType: it.visualType, topic: it.topic, title: it.title });
      add('task1', d.items.length); add('modelAnswers', d.items.length);
      break;
    case 'writing-letter':
      for (const it of d.items) m.letters.push({ id: it.id, file, tone: it.tone, purpose: it.purpose, topic: it.topic, title: it.title });
      add('letters', d.items.length); add('modelAnswers', d.items.length);
      break;
    case 'writing-task2':
      for (const it of d.items) m.task2.push({ id: it.id, file, essayType: it.essayType, topic: it.topic, title: it.title, prompt: it.prompt });
      add('task2', d.items.length); add('modelAnswers', d.items.length);
      break;
    case 'band-samples':
      for (const it of d.items) m.bandSamples.push({ id: it.id, file, task: it.task, topic: it.topic, title: it.title, bands: it.samples.map((s) => s.band) });
      add('bandSamples', d.items.length); add('modelAnswers', d.items.length * 3);
      break;
    case 'speaking-part1':
      for (const it of d.items) {
        m.part1.push({ id: it.id, file, topic: it.topic, frame: it.frame, questions: it.questions.length });
        add('part1Questions', it.questions.length); add('modelAnswers', it.questions.length);
      }
      add('part1Topics', d.items.length);
      break;
    case 'cue-cards':
      for (const it of d.items) {
        m.cueCards.push({ id: it.id, file, category: it.category, title: it.title });
        add('part3Questions', it.part3.length); add('modelAnswers', 1 + it.part3.length);
      }
      add('cueCards', d.items.length);
      break;
    case 'pronunciation': {
      const n = (d.minimalPairs?.length ?? 0) + (d.tongueTwisters?.length ?? 0) + (d.wordStress?.length ?? 0) + (d.shadowing?.length ?? 0);
      m.pronunciation.push({ ...base, title: d.title, count: n });
      add('pronunciationItems', n);
      break;
    }
    case 'articles':
      for (const it of d.items) m.articles.push({ id: it.id, file, section: it.section, title: it.title, summary: it.summary, minutes: it.minutes, ...(it.questionType ? { questionType: it.questionType } : {}) });
      add('articles', d.items.length);
      break;
    case 'faq':
      m.faq.push({ ...base, title: 'FAQ', count: d.items.length });
      add('faqs', d.items.length);
      break;
    case 'myths':
      m.myths.push({ ...base, title: 'Myths', count: d.items.length });
      add('myths', d.items.length);
      break;
    case 'tips':
      m.tips.push({ ...base, title: 'Tips', count: d.items.length });
      add('tips', d.items.length);
      break;
    case 'study-plans':
      for (const it of d.items) m.studyPlans.push({ id: it.id, file, title: it.title, summary: it.summary, days: it.days, minutesPerDay: it.minutesPerDay });
      add('studyPlans', d.items.length);
      break;
  }
}

/* ---- vocabulary terms that appear in more than one deck (allowed, but reviewed during QA) ---- */
{
  const seenTerm = new Map<string, string[]>();
  for (const e of m.vocabDecks) {
    const deck = JSON.parse(readFileSync(join(dataDir, e.file), 'utf8')) as { items: { term: string }[] };
    for (const it of deck.items) {
      const k = it.term.toLowerCase().trim();
      seenTerm.set(k, [...(seenTerm.get(k) ?? []), e.id]);
    }
  }
  const dupes = [...seenTerm.entries()].filter(([, decks]) => decks.length > 1);
  c.uniqueVocabTerms = seenTerm.size;
  if (dupes.length && process.argv.includes('--dupes')) {
    console.log(`\n${dupes.length} term(s) appear in more than one deck:`);
    for (const [term, decks] of dupes.sort()) console.log(`  ${term}: ${decks.join(', ')}`);
  } else if (dupes.length) {
    console.log(`(${dupes.length} vocabulary terms appear in more than one deck; run with --dupes to list them)`);
  }
}

/* ---- ids must be unique within each list ---- */
for (const [name, list] of Object.entries(m)) {
  if (!Array.isArray(list)) continue;
  const seen = new Map<string, string>();
  for (const e of list as { id: string; file?: string }[]) {
    const prev = seen.get(e.id);
    if (prev !== undefined) problems.push(`duplicate id "${e.id}" in ${name}: ${prev} and ${e.file ?? ''}`);
    seen.set(e.id, e.file ?? '');
  }
}

/* ---- stable ordering ---- */
m.reading.sort((a, b) => a.module.localeCompare(b.module) || a.test - b.test || a.part - b.part);
m.listening.sort((a, b) => a.test - b.test || a.part - b.part);
m.vocabDecks.sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));
const LEVELS = ['foundation', 'intermediate', 'advanced'];
m.grammar.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.category.localeCompare(b.category) || a.id.localeCompare(b.id));

/* ---- full mock tests ---- */
function completeTests<T extends { test: number; part: number; id: string }>(sets: T[], parts: number): string[][] {
  const byTest = new Map<number, T[]>();
  for (const s of sets) byTest.set(s.test, [...(byTest.get(s.test) ?? []), s]);
  return [...byTest.entries()]
    .sort((a, b) => a[0] - b[0])
    .filter(([, list]) => list.length === parts && new Set(list.map((s) => s.part)).size === parts)
    .map(([, list]) => list.sort((a, b) => a.part - b.part).map((s) => s.id));
}
const at = <T,>(list: T[], i: number): T => list[((i % list.length) + list.length) % list.length] as T;

const listeningTests = completeTests(m.listening, 4);
const core = m.part1.filter((p) => p.frame === 'core');
const general = m.part1.filter((p) => p.frame === 'general');
const mock: MockTestEntry[] = [];
for (const module of ['academic', 'general'] as const) {
  const readingTests = completeTests(m.reading.filter((r) => r.module === module), 3);
  const t1: { id: string }[] = module === 'academic' ? m.task1 : m.letters;
  if (!readingTests.length || !listeningTests.length || !t1.length || !m.task2.length || !m.cueCards.length || !m.part1.length) continue;
  const shift = module === 'general' ? 3 : 0;
  readingTests.forEach((reading, i) => {
    mock.push({
      id: `${module}-${i + 1}`,
      module,
      number: i + 1,
      listening: at(listeningTests, i + shift),
      reading,
      writingTask1: at(t1, i * 5 + 2).id,
      writingTask2: at(m.task2, i * 7 + shift * 11 + 3).id,
      speakingPart1: [at(core.length ? core : m.part1, i + shift).id, at(general.length ? general : m.part1, i * 2 + shift).id, at(general.length ? general : m.part1, i * 2 + 1 + shift + 5).id],
      cueCard: at(m.cueCards, i * 3 + shift * 7 + 1).id,
    });
  });
}
m.mockTests = mock;
add('mockTests', mock.length);
m.counts = Object.fromEntries(Object.entries(c).sort(([a], [b]) => a.localeCompare(b)));

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(m, null, 1) + '\n');

const summary = Object.entries(m.counts).map(([k, v]) => `${k}=${v}`).join('  ');
console.log(`manifest written: ${relative(root, outFile)}\n${summary || '(no content yet)'}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  - ${p}`);
  if (strict) process.exit(1);
}
