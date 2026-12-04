/**
 * Global search: a flat index of every screen, tool and content item in the bank (built from the light manifest,
 * never the content files), plus a small "fuzzy-ish" ranker. Pure, so it is unit-tested and cheap: a few hundred
 * entries, ranked in well under a millisecond per keystroke.
 */
import type { Manifest } from '@/content/manifest';
import type { SkillScopeKey } from '@/ui';
import { NAV_ITEMS } from '../nav';

export type SearchKind =
  | 'section' | 'tool' | 'reading' | 'listening' | 'task1' | 'essay' | 'letter' | 'sample'
  | 'part1' | 'cue' | 'deck' | 'grammar' | 'mock' | 'article' | 'plan';

export type SearchGroupId = 'go' | 'reading' | 'listening' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'guide' | 'plans';

export interface SearchItem {
  /** Unique within the index, e.g. "reading:ac-t01-p1". */
  id: string;
  kind: SearchKind;
  group: SearchGroupId;
  title: string;
  subtitle: string;
  route: string;
  /** Colour of the item's icon tile. */
  scope: SkillScopeKey;
  /** Normalised title and extra searchable words (topic, blurb, question types...). */
  nTitle: string;
  nKeywords: string;
  /** Small nudge for app sections so "reading" finds the Reading hub before a passage. */
  boost: number;
}

export interface SearchHit {
  item: SearchItem;
  score: number;
}

export interface SearchGroup {
  id: SearchGroupId;
  label: string;
  hits: SearchHit[];
}

export const GROUP_LABELS: Record<SearchGroupId, string> = {
  go: 'Go to',
  reading: 'Reading',
  listening: 'Listening',
  writing: 'Writing',
  speaking: 'Speaking',
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  mock: 'Mock tests',
  guide: 'Guide',
  plans: 'Study plans',
};

/** Lower case, accents and punctuation stripped, single spaces: "Café-culture!" -> "cafe culture". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const words = (slug: string | undefined) => (slug ? slug.replace(/[-_]+/g, ' ') : '');
const cap = (text: string) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Short names learners type for question types (forums and prep books use them all the time). */
const TYPE_ALIASES: Partial<Record<string, string>> = {
  'true-false-not-given': 'tfng',
  'yes-no-not-given': 'ynng',
  'multiple-choice': 'mcq',
  'multiple-select': 'mcq',
  'matching-headings': 'headings',
  'map-labelling': 'map plan',
};

/** Question-type slugs as searchable words, plus their common abbreviations. */
function typeWords(types: readonly string[] | undefined): string {
  return (types ?? []).map((t) => `${words(t)} ${TYPE_ALIASES[t] ?? ''}`).join(' ');
}

/**
 * Every content item also answers to its section's name, so "listening part 4" or "reading test 3" find sets
 * whose titles never say "listening" or "reading".
 */
const GROUP_WORDS: Record<SearchGroupId, string> = {
  go: '',
  reading: 'reading',
  listening: 'listening',
  writing: 'writing',
  speaking: 'speaking',
  vocabulary: 'vocabulary words',
  grammar: 'grammar',
  mock: 'mock',
  guide: 'guide',
  plans: 'plan',
};

interface Draft {
  id: string;
  kind: SearchKind;
  group: SearchGroupId;
  title: string;
  subtitle: string;
  route: string;
  scope: SkillScopeKey;
  keywords?: string;
  boost?: number;
}

function finish(draft: Draft): SearchItem {
  return {
    id: draft.id,
    kind: draft.kind,
    group: draft.group,
    title: draft.title,
    subtitle: draft.subtitle,
    route: draft.route,
    scope: draft.scope,
    nTitle: normalize(draft.title),
    nKeywords: normalize(`${draft.subtitle} ${draft.keywords ?? ''} ${GROUP_WORDS[draft.group]}`),
    boost: draft.boost ?? 0,
  };
}

/** Screens below the hubs that are worth jumping to directly. */
const SUB_PAGES: readonly Draft[] = [
  { id: 'page:vocab-review', kind: 'section', group: 'go', title: 'Flashcard review', subtitle: 'Vocabulary · words due today', route: '/vocabulary/review', scope: 'vocabulary', keywords: 'spaced repetition srs cards due revise' },
  { id: 'page:confused', kind: 'section', group: 'go', title: 'Confusing words', subtitle: 'Vocabulary · affect or effect, and more', route: '/vocabulary/confused', scope: 'vocabulary', keywords: 'commonly confused pairs' },
  { id: 'page:spelling', kind: 'section', group: 'go', title: 'Spelling practice', subtitle: 'Vocabulary · tricky spellings', route: '/vocabulary/spelling', scope: 'vocabulary', keywords: 'spell dictation' },
  { id: 'page:paraphrase', kind: 'section', group: 'go', title: 'Paraphrase practice', subtitle: 'Vocabulary · say it another way', route: '/vocabulary/paraphrase', scope: 'vocabulary', keywords: 'synonyms rewrite' },
  { id: 'page:grammar-mistakes', kind: 'section', group: 'go', title: 'Common grammar mistakes', subtitle: 'Grammar · spot and fix errors', route: '/grammar/mistakes', scope: 'grammar', keywords: 'errors accuracy correction' },
  { id: 'page:samples', kind: 'section', group: 'go', title: 'Model answers by band', subtitle: 'Writing · compare band 5 to band 8', route: '/writing/samples', scope: 'writing', keywords: 'band samples examples essays' },
  { id: 'page:pronunciation', kind: 'section', group: 'go', title: 'Pronunciation', subtitle: 'Speaking · word stress and rhythm', route: '/speaking/pronunciation', scope: 'speaking', keywords: 'stress sounds accent' },
  { id: 'page:simulator', kind: 'section', group: 'go', title: 'Speaking test simulator', subtitle: 'Speaking · all three parts, timed', route: '/speaking/simulator', scope: 'speaking', keywords: 'examiner interview mock part 1 2 3' },
  { id: 'page:faq', kind: 'section', group: 'go', title: 'Questions and answers', subtitle: 'Guide · FAQ about the test', route: '/guide/faq', scope: 'guide', keywords: 'faq help' },
  { id: 'page:myths', kind: 'section', group: 'go', title: 'IELTS myths', subtitle: 'Guide · what is true and what is not', route: '/guide/myths', scope: 'guide', keywords: 'facts misconceptions' },
];

const TOOLS: readonly Draft[] = [
  { id: 'tool:band', kind: 'tool', group: 'go', title: 'Band score calculator', subtitle: 'Tools · raw score to band, overall band', route: '/tools/band-calculator', scope: 'brand', keywords: 'score convert overall average' },
  { id: 'tool:plan', kind: 'tool', group: 'go', title: 'Study plan', subtitle: 'Tools · a plan that fits your test date', route: '/tools/study-plan', scope: 'brand', keywords: 'schedule timetable weeks' },
  { id: 'tool:requirements', kind: 'tool', group: 'go', title: 'Score requirements', subtitle: 'Tools · universities, visas and jobs', route: '/tools/requirements', scope: 'brand', keywords: 'university visa immigration ukvi cefr clb' },
  { id: 'tool:test-day', kind: 'tool', group: 'go', title: 'Test day checklist', subtitle: 'Tools · what to bring and expect', route: '/tools/test-day', scope: 'brand', keywords: 'exam day id passport' },
];

const SECTION_KEYWORDS: Partial<Record<string, string>> = {
  home: 'dashboard today start',
  path: 'journey route steps guided plan',
  learn: 'flashcards words grammar lessons strategy question types games study',
  listening: 'audio recordings accents',
  reading: 'passages academic general training',
  writing: 'essay task 1 task 2 letter report charts',
  speaking: 'cue cards interview part 1 part 2 part 3',
  vocabulary: 'words flashcards decks collocations',
  grammar: 'tenses lessons accuracy',
  mock: 'full test exam timed practice test',
  games: 'fun play quiz',
  guide: 'help tips strategy how it works',
  progress: 'stats history mistakes badges achievements level xp streak',
  settings: 'theme dark mode light sound font text size backup export import reset voice accent',
};

/** Build the whole index from the manifest. Missing or empty sections are fine (content arrives over time). */
export function buildSearchIndex(manifest: Partial<Manifest>): SearchItem[] {
  const out: Draft[] = [];

  for (const item of NAV_ITEMS) {
    out.push({ id: `nav:${item.id}`, kind: 'section', group: 'go', title: item.label, subtitle: item.blurb, route: item.to, scope: item.scope, keywords: SECTION_KEYWORDS[item.id], boost: 60 });
  }
  out.push(...SUB_PAGES.map((page) => ({ ...page, boost: 30 })), ...TOOLS.map((tool) => ({ ...tool, boost: 30 })));

  for (const r of manifest.reading ?? []) {
    const academic = r.module !== 'general';
    out.push({
      id: `reading:${r.id}`, kind: 'reading', group: 'reading', title: r.title, route: `/reading/${r.id}`, scope: 'reading',
      subtitle: `${academic ? 'Academic' : 'General Training'} · Test ${r.test} · ${academic ? 'Passage' : 'Section'} ${r.part}`,
      keywords: `${r.blurb} ${words(r.topic)} ${typeWords(r.types)} passage`,
    });
  }
  for (const l of manifest.listening ?? []) {
    out.push({
      id: `listening:${l.id}`, kind: 'listening', group: 'listening', title: l.title, route: `/listening/${l.id}`, scope: 'listening',
      subtitle: `Test ${l.test} · Part ${l.part} · ${plural(l.questions, 'question')}`,
      keywords: `${l.blurb} ${words(l.topic)} ${typeWords(l.types)} ${(l.accents ?? []).map(words).join(' ')} ${l.hasMap ? 'map plan' : ''} audio recording`,
    });
  }
  for (const t of manifest.task2 ?? []) {
    out.push({ id: `essay:${t.id}`, kind: 'essay', group: 'writing', title: t.title, route: `/writing/task2/${t.id}`, scope: 'writing', subtitle: `Task 2 essay · ${cap(words(t.essayType))}`, keywords: `${words(t.essayType)} essay ${t.prompt} ${words(t.topic)}` });
  }
  for (const t of manifest.task1 ?? []) {
    out.push({ id: `task1:${t.id}`, kind: 'task1', group: 'writing', title: t.title, route: `/writing/task1/${t.id}`, scope: 'writing', subtitle: `Task 1 · ${cap(words(t.visualType))} ${t.visualType === 'map' || t.visualType === 'process' ? 'diagram' : 'chart'}`, keywords: `${words(t.topic)} report graph describe` });
  }
  for (const t of manifest.letters ?? []) {
    out.push({ id: `letter:${t.id}`, kind: 'letter', group: 'writing', title: t.title, route: `/writing/letter/${t.id}`, scope: 'writing', subtitle: `Letter · ${cap(t.tone)} · ${words(t.purpose)}`, keywords: `${words(t.topic)} general training task 1` });
  }
  for (const t of manifest.bandSamples ?? []) {
    out.push({ id: `sample:${t.id}`, kind: 'sample', group: 'writing', title: t.title, route: `/writing/samples/${t.id}`, scope: 'writing', subtitle: `Model answers · bands ${(t.bands ?? []).join(', ')}`, keywords: `${words(t.topic)} sample band compare` });
  }
  for (const c of manifest.cueCards ?? []) {
    out.push({ id: `cue:${c.id}`, kind: 'cue', group: 'speaking', title: c.title, route: `/speaking/cue/${c.id}`, scope: 'speaking', subtitle: `Part 2 cue card · ${cap(words(c.category))}`, keywords: 'long turn describe part 3' });
  }
  for (const p of manifest.part1 ?? []) {
    out.push({ id: `part1:${p.id}`, kind: 'part1', group: 'speaking', title: p.topic, route: `/speaking/part1/${p.id}`, scope: 'speaking', subtitle: `Part 1 topic · ${plural(p.questions, 'question')}`, keywords: 'interview speaking topic' });
  }
  for (const d of manifest.vocabDecks ?? []) {
    out.push({ id: `deck:${d.id}`, kind: 'deck', group: 'vocabulary', title: d.title, route: `/vocabulary/deck/${d.id}`, scope: 'vocabulary', subtitle: `Word deck · ${plural(d.count, 'word')}`, keywords: `${d.description} ${words(d.category)} ${words(d.topic)} flashcards` });
  }
  for (const g of manifest.grammar ?? []) {
    out.push({ id: `grammar:${g.id}`, kind: 'grammar', group: 'grammar', title: g.title, route: `/grammar/${g.id}`, scope: 'grammar', subtitle: `${cap(g.level)} lesson · ${plural(g.exercises, 'exercise')}`, keywords: `${g.summary} ${words(g.category)}` });
  }
  for (const m of manifest.mockTests ?? []) {
    const general = m.module === 'general';
    out.push({ id: `mock:${m.id}`, kind: 'mock', group: 'mock', title: `${general ? 'General Training' : 'Academic'} mock test ${m.number}`, route: `/mock/${m.id}`, scope: 'mock', subtitle: 'Full test · Listening, Reading, Writing, Speaking', keywords: 'exam timed practice test' });
  }
  for (const a of manifest.articles ?? []) {
    out.push({ id: `article:${a.id}`, kind: 'article', group: 'guide', title: a.title, route: `/guide/article/${a.id}`, scope: 'guide', subtitle: `Guide · ${cap(words(a.section))} · ${a.minutes} min read`, keywords: `${a.summary} ${typeWords(a.questionType ? [a.questionType] : [])}` });
  }
  for (const p of manifest.studyPlans ?? []) {
    out.push({ id: `plan:${p.id}`, kind: 'plan', group: 'plans', title: p.title, route: `/tools/study-plan?plan=${encodeURIComponent(p.id)}`, scope: 'brand', subtitle: `${plural(p.days, 'day')} · ${p.minutesPerDay} min a day`, keywords: `${p.summary} study plan schedule` });
  }

  const seen = new Set<string>();
  return out.filter((draft) => (seen.has(draft.id) ? false : (seen.add(draft.id), true))).map(finish);
}

/** 0..1: how tightly `needle`'s letters appear in order inside `hay` (0 when they do not). Catches small typos. */
export function subsequenceScore(needle: string, hay: string): number {
  if (!needle) return 0;
  let from = 0;
  let start = -1;
  for (const ch of needle) {
    const at = hay.indexOf(ch, from);
    if (at < 0) return 0;
    if (start < 0) start = at;
    from = at + 1;
  }
  return needle.length / (from - start);
}

function tokenScore(token: string, titleWords: readonly string[], item: SearchItem): number {
  if (titleWords.some((w) => w === token)) return 140;
  if (titleWords.some((w) => w.startsWith(token))) return 120;
  if (token.length >= 3 && item.nTitle.includes(token)) return 70;
  const keywordWords = item.nKeywords.split(' ');
  if (keywordWords.some((w) => w.startsWith(token))) return 40;
  if (token.length >= 3 && item.nKeywords.includes(token)) return 25;
  if (token.length >= 4) {
    // A typo or a missing letter: accept only a tight in-order match against one title word.
    const best = Math.max(0, ...titleWords.map((w) => (Math.abs(w.length - token.length) <= 2 ? subsequenceScore(token, w) : 0)));
    if (best >= 0.75) return 30 * best;
    const loose = subsequenceScore(token, item.nTitle);
    if (loose >= 0.8) return 15 * loose;
  }
  return 0;
}

/** Score one item for an already-normalised query. 0 means "not a match". */
export function scoreItem(item: SearchItem, query: string): number {
  const tokens = query.split(' ').filter(Boolean);
  if (tokens.length === 0) return 0;
  const titleWords = item.nTitle.split(' ');
  let total = 0;
  for (const token of tokens) {
    const s = tokenScore(token, titleWords, item);
    if (s === 0) return 0; // every word typed must match somewhere
    total += s;
  }
  // Words typed together should be found together: "part 4" prefers "Part 4" over "Test 4 · Part 1".
  for (let i = 1; i < tokens.length; i += 1) {
    const pair = ` ${tokens[i - 1]} ${tokens[i]}`;
    if (` ${item.nTitle}`.includes(pair) || ` ${item.nKeywords}`.includes(pair)) total += 50;
  }
  const t = item.nTitle;
  if (t === query) total += 400;
  else if (t.startsWith(query)) total += 260;
  else if (` ${t}`.includes(` ${query}`)) total += 180;
  else if (t.includes(query)) total += 100;
  // Shorter titles win ties: "Reading" before "Reading for gist".
  return total + item.boost - Math.min(t.length, 90) * 0.4;
}

/** Ranked hits for a raw query, best first. Ties go to the shorter title, then alphabetical. */
export function searchItems(index: readonly SearchItem[], rawQuery: string, limit = 40): SearchHit[] {
  const query = normalize(rawQuery);
  if (!query) return [];
  const hits: SearchHit[] = [];
  for (const item of index) {
    const score = scoreItem(item, query);
    if (score > 0) hits.push({ item, score });
  }
  hits.sort((a, b) => b.score - a.score || a.item.title.length - b.item.title.length || a.item.title.localeCompare(b.item.title));
  return hits.slice(0, limit);
}

/**
 * Group ranked hits for display. Groups are ordered by their best hit (so the top result is always first in the
 * list and the keyboard starts on it); each group keeps at most `perGroup` hits.
 */
export function groupHits(hits: readonly SearchHit[], perGroup = 6): SearchGroup[] {
  const groups = new Map<SearchGroupId, SearchGroup>();
  for (const hit of hits) {
    const id = hit.item.group;
    let group = groups.get(id);
    if (!group) {
      group = { id, label: GROUP_LABELS[id], hits: [] };
      groups.set(id, group);
    }
    if (group.hits.length < perGroup) group.hits.push(hit);
  }
  return [...groups.values()];
}

/**
 * Where to bold the query inside a title: `[start, end)` ranges of each typed word found at a word start
 * (or anywhere, for words of 3+ letters). Ranges are merged and sorted.
 */
export function highlightRanges(title: string, rawQuery: string): [number, number][] {
  const lower = title.toLowerCase();
  const tokens = normalize(rawQuery).split(' ').filter(Boolean);
  const ranges: [number, number][] = [];
  for (const token of tokens) {
    let found = -1;
    let from = 0;
    while (from <= lower.length) {
      const at = lower.indexOf(token, from);
      if (at < 0) break;
      const prev = at > 0 ? lower.charAt(at - 1) : ' ';
      if (!/[a-z0-9]/.test(prev)) {
        found = at;
        break;
      }
      if (found < 0 && token.length >= 3) found = at;
      from = at + 1;
    }
    if (found >= 0) ranges.push([found, found + token.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([range[0], range[1]]);
  }
  return merged;
}
