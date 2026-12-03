/**
 * Pure rules of the guide: shelves, search, reading order, practice links, table of contents and FAQ / myth
 * grouping. No React and no stores here, so everything is unit tested (logic.test.ts).
 */
import { slugify } from 'markdown-to-jsx/react';
import type { ArticleEntry, ListeningEntry, QuestionType, ReadingEntry } from '@/content';

/* ------------------------------------------------------------------ shelves */

export type ShelfId = 'overview' | 'listening' | 'reading' | 'writing' | 'speaking' | 'vocab-grammar' | 'study' | 'test-day';
/** Skill colour scope of a shelf (matches the `.skill-*` classes). */
export type ShelfSkill = 'guide' | 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock';

export interface ShelfDef {
  id: ShelfId;
  label: string;
  blurb: string;
  /** Article `section` values that live on this shelf, in display order. */
  sections: readonly string[];
  skill: ShelfSkill;
}

export const SHELVES: readonly ShelfDef[] = [
  { id: 'overview', label: 'Overview', blurb: 'What the test is and how it works', sections: ['overview'], skill: 'guide' },
  { id: 'listening', label: 'Listening', blurb: 'Four parts, one play, forty questions', sections: ['listening'], skill: 'listening' },
  { id: 'reading', label: 'Reading', blurb: 'Every question type, explained', sections: ['reading'], skill: 'reading' },
  { id: 'writing', label: 'Writing', blurb: 'Task 1, letters and essays', sections: ['writing'], skill: 'writing' },
  { id: 'speaking', label: 'Speaking', blurb: 'Three parts with a real examiner', sections: ['speaking'], skill: 'speaking' },
  { id: 'vocab-grammar', label: 'Vocabulary and Grammar', blurb: 'Words and structures that lift your band', sections: ['vocabulary', 'grammar'], skill: 'vocabulary' },
  { id: 'study', label: 'Study', blurb: 'Plans, habits and steady progress', sections: ['study'], skill: 'grammar' },
  { id: 'test-day', label: 'Test day', blurb: 'Arrive calm and ready', sections: ['test-day'], skill: 'mock' },
];

const SHELF_BY_ID = new Map(SHELVES.map((s) => [s.id, s]));

export function shelfDef(id: ShelfId): ShelfDef {
  return SHELF_BY_ID.get(id) ?? (SHELVES[0] as ShelfDef);
}

/** Which shelf an article section belongs to. Unknown sections (new content) land on Overview. */
export function shelfIdFor(section: string): ShelfId {
  for (const shelf of SHELVES) if (shelf.sections.includes(section)) return shelf.id;
  return 'overview';
}

export function isShelfId(value: unknown): value is ShelfId {
  return typeof value === 'string' && SHELF_BY_ID.has(value as ShelfId);
}

export interface Shelf extends ShelfDef {
  articles: ArticleEntry[];
  /** Total reading time in minutes. */
  minutes: number;
}

/** Articles grouped onto shelves in shelf order; empty shelves are left out. Order inside a shelf follows `sections`, then the manifest. */
export function buildShelves(articles: readonly ArticleEntry[]): Shelf[] {
  const out: Shelf[] = [];
  for (const def of SHELVES) {
    const list = articles
      .map((a, index) => ({ a, index }))
      .filter(({ a }) => shelfIdFor(a.section) === def.id)
      .sort((x, y) => sectionRank(def, x.a.section) - sectionRank(def, y.a.section) || x.index - y.index)
      .map(({ a }) => a);
    if (list.length > 0) out.push({ ...def, articles: list, minutes: list.reduce((sum, a) => sum + safeMinutes(a.minutes), 0) });
  }
  return out;
}

function sectionRank(def: ShelfDef, section: string): number {
  const i = def.sections.indexOf(section);
  return i < 0 ? def.sections.length : i;
}

function safeMinutes(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/* ------------------------------------------------------------------ progress keys */

/** Progress key of a guide item (`guide/<id>`), as ARCHITECTURE.md section 8 asks. */
export function guideKey(refId: string): string {
  return `guide/${refId}`;
}

export function isRead(done: Readonly<Record<string, number>>, id: string): boolean {
  return done[guideKey(id)] !== undefined;
}

export function countRead(articles: readonly { id: string }[], done: Readonly<Record<string, number>>): number {
  return articles.reduce((n, a) => n + (isRead(done, a.id) ? 1 : 0), 0);
}

/** First article in the list the learner has not read yet. */
export function nextUnread<T extends { id: string }>(articles: readonly T[], done: Readonly<Record<string, number>>, exceptId?: string): T | undefined {
  return articles.find((a) => a.id !== exceptId && !isRead(done, a.id));
}

/* ------------------------------------------------------------------ start here */

/** Hand-picked first reads for a new learner. Missing ids are filled from the Overview shelf, then anything. */
export const STARTER_IDS = ['overview-what-is-ielts', 'overview-format', 'overview-scoring'] as const;

export function startHere(articles: readonly ArticleEntry[], count = 3): ArticleEntry[] {
  const picked: ArticleEntry[] = [];
  const add = (a: ArticleEntry | undefined) => {
    if (a && picked.length < count && !picked.some((p) => p.id === a.id)) picked.push(a);
  };
  for (const id of STARTER_IDS) add(articles.find((a) => a.id === id));
  for (const a of articles) if (shelfIdFor(a.section) === 'overview') add(a);
  for (const a of articles) add(a);
  return picked;
}

/* ------------------------------------------------------------------ reading order */

export interface Neighbours {
  shelf: Shelf;
  /** Zero-based position inside the shelf. */
  index: number;
  total: number;
  prev?: ArticleEntry;
  next?: ArticleEntry;
}

/** Previous and next article on the same shelf. */
export function neighbours(articles: readonly ArticleEntry[], id: string): Neighbours | undefined {
  for (const shelf of buildShelves(articles)) {
    const index = shelf.articles.findIndex((a) => a.id === id);
    if (index >= 0) return { shelf, index, total: shelf.articles.length, prev: shelf.articles[index - 1], next: shelf.articles[index + 1] };
  }
  return undefined;
}

/* ------------------------------------------------------------------ practise link */

export interface PractiseTarget {
  hub: 'reading' | 'listening';
  type: QuestionType;
  /** How many sets in that hub include the type (0 means the link opens the unfiltered hub). */
  count: number;
  to: string;
}

/** Where "Practise this question type" goes: the article's own hub when it has sets of that type, else the other one. */
export function practiseTarget(
  entry: Pick<ArticleEntry, 'section' | 'questionType'>,
  bank: { reading: readonly Pick<ReadingEntry, 'types'>[]; listening: readonly Pick<ListeningEntry, 'types'>[] },
): PractiseTarget | null {
  const type = entry.questionType;
  if (!type) return null;
  const counts = {
    reading: bank.reading.filter((s) => s.types.includes(type)).length,
    listening: bank.listening.filter((s) => s.types.includes(type)).length,
  };
  const preferred: 'reading' | 'listening' =
    entry.section === 'listening' ? 'listening' : entry.section === 'reading' ? 'reading' : counts.listening > counts.reading ? 'listening' : 'reading';
  const other = preferred === 'reading' ? 'listening' : 'reading';
  const hub = counts[preferred] === 0 && counts[other] > 0 ? other : preferred;
  const count = counts[hub];
  return { hub, type, count, to: count > 0 ? `/${hub}?type=${encodeURIComponent(type)}` : `/${hub}` };
}

/* ------------------------------------------------------------------ table of contents */

export interface TocEntry {
  id: string;
  text: string;
}

/** The `## ` headings of an article body, with the same ids the markdown renderer gives them. */
export function tableOfContents(md: string | null | undefined): TocEntry[] {
  const out: TocEntry[] = [];
  let fenced = false;
  for (const raw of (md ?? '').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const match = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (!match?.[1]) continue;
    const text = match[1].trim();
    const id = slugify(text);
    if (text && id) out.push({ id, text });
  }
  return out;
}

/* ------------------------------------------------------------------ search */

/** Lower case, accents removed, spaces collapsed. */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function queryWords(query: string): string[] {
  return [...new Set(normalise(query).split(' ').filter((w) => w.length > 0))];
}

function wordScore(word: string, hay: string, weightStart: number, weightAny: number): number {
  const at = hay.indexOf(word);
  if (at < 0) return 0;
  if (at === 0 || hay[at - 1] === ' ') return weightStart;
  // A later occurrence may still start a word ("mat" in "format matching").
  return hay.includes(` ${word}`) ? weightStart : weightAny;
}

/** Articles whose title, summary or shelf name contain every typed word; title hits rank first. */
export function searchArticles<T extends Pick<ArticleEntry, 'title' | 'summary' | 'section'>>(articles: readonly T[], query: string): T[] {
  const words = queryWords(query);
  if (words.length === 0) return [];
  const phrase = words.join(' ');
  const scored: { a: T; score: number; index: number }[] = [];
  articles.forEach((a, index) => {
    const title = normalise(a.title);
    const summary = normalise(a.summary);
    const shelf = normalise(shelfDef(shelfIdFor(a.section)).label);
    let score = 0;
    for (const w of words) {
      const s = Math.max(wordScore(w, title, 6, 4), wordScore(w, summary, 2, 1), wordScore(w, shelf, 1, 1));
      if (s === 0) return;
      score += s;
    }
    if (words.length > 1 && title.includes(phrase)) score += 5;
    if (title === phrase) score += 10;
    scored.push({ a, score, index });
  });
  return scored.sort((x, y) => y.score - x.score || x.index - y.index).map((s) => s.a);
}

export interface TextPart {
  text: string;
  hit: boolean;
}

/** Split text into plain and matching parts for highlighting the typed words (case-insensitive). */
export function highlightParts(text: string, query: string): TextPart[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
  const lower = text.toLowerCase();
  // Some characters change length when lower-cased; then positions would not line up, so skip highlighting.
  if (words.length === 0 || lower.length !== text.length) return [{ text, hit: false }];
  const marks = new Array<boolean>(text.length).fill(false);
  for (const w of words) {
    let from = 0;
    for (let at = lower.indexOf(w, from); at >= 0; at = lower.indexOf(w, from)) {
      marks.fill(true, at, at + w.length);
      from = at + w.length;
    }
  }
  const parts: TextPart[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const hit = marks[i] === true;
    const last = parts[parts.length - 1];
    if (last && last.hit === hit) last.text += text[i];
    else parts.push({ text: text[i] ?? '', hit });
  }
  return parts;
}

/* ------------------------------------------------------------------ FAQ and myths */

export interface CategoryDef {
  id: string;
  label: string;
}

export const FAQ_CATEGORIES: readonly CategoryDef[] = [
  { id: 'about', label: 'About IELTS' },
  { id: 'booking', label: 'Booking' },
  { id: 'format', label: 'Test format' },
  { id: 'scoring', label: 'Scores' },
  { id: 'listening', label: 'Listening' },
  { id: 'reading', label: 'Reading' },
  { id: 'writing', label: 'Writing' },
  { id: 'speaking', label: 'Speaking' },
  { id: 'results', label: 'Results' },
  { id: 'preparation', label: 'Preparing' },
];

export const MYTH_CATEGORIES: readonly CategoryDef[] = [
  { id: 'scoring', label: 'Scores' },
  { id: 'listening', label: 'Listening' },
  { id: 'reading', label: 'Reading' },
  { id: 'writing', label: 'Writing' },
  { id: 'speaking', label: 'Speaking' },
  { id: 'preparation', label: 'Preparing' },
  { id: 'test-day', label: 'Test day' },
];

/** "test-day" -> "Test day", for categories new content may add. */
export function categoryLabel(id: string, defs: readonly CategoryDef[]): string {
  const known = defs.find((d) => d.id === id);
  if (known) return known.label;
  const words = id.replace(/[-_]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Other';
}

export interface Group<T> {
  id: string;
  label: string;
  items: T[];
}

/** Group items by category in the order of `defs`; unknown categories follow in order of first appearance. */
export function groupByCategory<T extends { category: string }>(items: readonly T[], defs: readonly CategoryDef[]): Group<T>[] {
  const order = defs.map((d) => d.id);
  for (const it of items) if (!order.includes(it.category)) order.push(it.category);
  return order
    .map((id) => ({ id, label: categoryLabel(id, defs), items: items.filter((it) => it.category === id) }))
    .filter((g) => g.items.length > 0);
}

/** Count of items per category, for chip badges. */
export function categoryCounts<T extends { category: string }>(items: readonly T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const it of items) out[it.category] = (out[it.category] ?? 0) + 1;
  return out;
}

/** Items in `category` (or all when null) whose text fields contain every typed word. */
export function filterItems<T extends { category: string }>(items: readonly T[], fields: (item: T) => string, query: string, category: string | null): T[] {
  const words = queryWords(query);
  return items.filter((it) => {
    if (category && it.category !== category) return false;
    if (words.length === 0) return true;
    const hay = normalise(fields(it));
    return words.every((w) => hay.includes(w));
  });
}

/** Flatten loaded packs (`{ items }[]`) into one list, dropping duplicate ids from overlapping packs. */
export function flattenPacks<T extends { id: string }>(packs: readonly { items: readonly T[] }[] | undefined): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const pack of packs ?? []) {
    for (const it of pack.items) {
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
    }
  }
  return out;
}

/** Plain-text answers are stored with blank-line paragraphs; single line breaks stay inside a paragraph. */
export function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter((p) => p.length > 0);
}

/** Total minutes of a list of articles, as "1 h 5 min" or "45 min". */
export function formatMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

/** Seconds to record for reading an article: real time on the page, capped at twice the estimate. */
export function readingSeconds(elapsedMs: number, minutes: number): number {
  const cap = Math.max(60, safeMinutes(minutes) * 120);
  const secs = Number.isFinite(elapsedMs) ? Math.round(elapsedMs / 1000) : 0;
  return Math.min(cap, Math.max(0, secs));
}

/* ------------------------------------------------------------------ myths progress */

/** `refId` recorded (once, via recordAttempt kind `guide`) when the learner has busted every myth. */
export const MYTHS_REF_ID = 'myths-all';

/** Read a stored JSON list of ids. Anything malformed gives an empty list; duplicates and non-strings are dropped. */
export function parseIdList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((v): v is string => typeof v === 'string' && v.length > 0))];
  } catch {
    return [];
  }
}

/** How many of `items` are in the busted list. Ids of myths no longer in the bank are ignored. */
export function bustedCount(items: readonly { id: string }[], busted: readonly string[]): number {
  const set = new Set(busted);
  return items.reduce((n, it) => n + (set.has(it.id) ? 1 : 0), 0);
}

/** FAQ panels to open for a search: every match when there are three or fewer, else none (the list stays scannable). */
export function faqAutoOpen(results: readonly { id: string }[], query: string): string[] {
  if (queryWords(query).length === 0 || results.length > 3) return [];
  return results.map((r) => r.id);
}

/**
 * A short excerpt of `text` around the first typed word, with "…" where it was cut, for showing why a closed FAQ
 * answer matched. Null when there is no query or no word occurs in the text. Cuts fall on spaces where possible.
 */
export function matchSnippet(text: string, query: string, radius = 60): string | null {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2);
  if (words.length === 0) return null;
  const flat = text.replace(/\s+/g, ' ').trim();
  const lower = flat.toLowerCase();
  if (lower.length !== flat.length) return null;
  let at = -1;
  let len = 0;
  for (const w of words) {
    const i = lower.indexOf(w);
    if (i >= 0 && (at < 0 || i < at)) {
      at = i;
      len = w.length;
    }
  }
  if (at < 0) return null;
  let start = Math.max(0, at - radius);
  let end = Math.min(flat.length, at + len + radius);
  if (start > 0) {
    const space = flat.indexOf(' ', start);
    if (space >= 0 && space < at) start = space + 1;
  }
  if (end < flat.length) {
    const space = flat.lastIndexOf(' ', end);
    if (space > at + len) end = space;
  }
  return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`;
}
