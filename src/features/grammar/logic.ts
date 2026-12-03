/**
 * Pure rules of the grammar feature: lesson order and status, hub numbers, the recommended lesson, the next lesson,
 * the common-mistakes bank (filters, quick-fire rounds, the speed bonus) and mistakes-log bookkeeping.
 * Everything is derived from the manifest and the progress store, so new content shows up without code changes.
 */
import type { GrammarEntry, GrammarLesson, MistakeItem, MistakePack } from '@/content';
import { GRAMMAR_CATEGORIES } from '@/content/constants';
import { rngFrom, shuffle, type Seed } from '@/lib/random';

export type Level = GrammarEntry['level'];
export type TipWhere = GrammarLesson['ieltsUse'][number]['where'];

export interface BestScore {
  pct: number;
  at: number;
  count: number;
}
export type BestMap = Readonly<Record<string, BestScore | undefined>>;
export type DoneMap = Readonly<Record<string, number | undefined>>;

/** The slice of a mistakes-log entry these rules read. */
export interface LogEntry {
  key: string;
  kind: string;
  refId: string;
  resolved: boolean;
}

/* ------------------------------------------------------------------ labels */

export const LEVELS: readonly { id: Level; label: string; blurb: string }[] = [
  { id: 'foundation', label: 'Foundation', blurb: 'The core rules every answer needs.' },
  { id: 'intermediate', label: 'Intermediate', blurb: 'Range and control for Band 6 to 7.' },
  { id: 'advanced', label: 'Advanced', blurb: 'Structures that lift you to Band 7 and above.' },
];

export function levelLabel(level: string): string {
  return LEVELS.find((l) => l.id === level)?.label ?? titleCase(level);
}

const CATEGORY_LABELS: Record<string, string> = {
  tenses: 'Tenses',
  'sentence-structure': 'Sentence structure',
  clauses: 'Clauses',
  'modals-conditionals': 'Modals and conditionals',
  'passive-reporting': 'Passive and reporting',
  'nouns-articles': 'Nouns and articles',
  'adjectives-adverbs': 'Adjectives and adverbs',
  prepositions: 'Prepositions',
  cohesion: 'Linking and cohesion',
  punctuation: 'Punctuation',
  'word-formation': 'Word formation',
  accuracy: 'Accuracy',
};

function titleCase(slug: string): string {
  const words = slug.replace(/[-_]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

/** "nouns-articles" -> "Nouns and articles"; unknown categories get a readable fallback. */
export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? titleCase(category);
}

export const TIP_META: Record<TipWhere, { label: string; detail: string }> = {
  'writing-task-1': { label: 'Writing Task 1', detail: 'Academic: charts, maps and processes' },
  letter: { label: 'Letter', detail: 'General Training Task 1' },
  'writing-task-2': { label: 'Writing Task 2', detail: 'The essay' },
  speaking: { label: 'Speaking', detail: 'All three parts' },
};

/** Tips in a sensible order for the learner's paper: the other paper's Task 1 goes last. */
export function sortTips<T extends { where: TipWhere }>(tips: readonly T[], module: 'academic' | 'general'): T[] {
  const order: TipWhere[] = module === 'general' ? ['letter', 'writing-task-2', 'speaking', 'writing-task-1'] : ['writing-task-1', 'writing-task-2', 'speaking', 'letter'];
  return tips
    .map((tip, i) => ({ tip, i }))
    .sort((a, b) => order.indexOf(a.tip.where) - order.indexOf(b.tip.where) || a.i - b.i)
    .map((x) => x.tip);
}

/* ------------------------------------------------------------------ lessons */

export const lessonKey = (id: string) => `grammar/${id}`;

const levelRank = (level: string) => {
  const i = LEVELS.findIndex((l) => l.id === level);
  return i < 0 ? LEVELS.length : i;
};

/** The learning path: Foundation, then Intermediate, then Advanced; manifest order within a level. */
export function lessonOrder<E extends Pick<GrammarEntry, 'level'>>(entries: readonly E[]): E[] {
  return entries
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => levelRank(a.entry.level) - levelRank(b.entry.level) || a.i - b.i)
    .map((x) => x.entry);
}

export type LessonState = 'new' | 'read' | 'practised';
export interface LessonStatus {
  state: LessonState;
  /** Best score as a fraction 0..1 once practised. */
  pct: number | null;
  attempts: number;
}

export function lessonStatus(id: string, best: BestMap, done: DoneMap): LessonStatus {
  const key = lessonKey(id);
  const b = best[key];
  if (b) return { state: 'practised', pct: clamp01(b.pct), attempts: b.count };
  return { state: done[key] !== undefined ? 'read' : 'new', pct: null, attempts: 0 };
}

export interface HubStats {
  total: number;
  /** Lessons practised at least once. */
  completed: number;
  /** Mean best score of the practised lessons (0..1), or null before the first. */
  avgPct: number | null;
  exercises: number;
  byLevel: Record<Level, { total: number; completed: number }>;
}

export function hubStats(entries: readonly GrammarEntry[], best: BestMap): HubStats {
  const byLevel: HubStats['byLevel'] = { foundation: { total: 0, completed: 0 }, intermediate: { total: 0, completed: 0 }, advanced: { total: 0, completed: 0 } };
  const scores: number[] = [];
  let exercises = 0;
  for (const e of entries) {
    const b = best[lessonKey(e.id)];
    const bucket = byLevel[e.level] as { total: number; completed: number } | undefined;
    if (bucket) bucket.total += 1;
    exercises += Math.max(0, e.exercises);
    if (b) {
      scores.push(clamp01(b.pct));
      if (bucket) bucket.completed += 1;
    }
  }
  const avgPct = scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : null;
  return { total: entries.length, completed: scores.length, avgPct, exercises, byLevel };
}

export type RecommendReason = 'start' | 'practise' | 'continue' | 'improve' | 'refresh';
export interface Recommendation<E> {
  entry: E;
  reason: RecommendReason;
}

/** Scores below this are worth another go. */
export const RETRY_BELOW = 0.8;

/**
 * The one lesson to suggest: a lesson already read but not practised, else the next new lesson on the path, else the
 * weakest score under 80%, else the lesson practised longest ago.
 */
export function recommendNext<E extends GrammarEntry>(entries: readonly E[], best: BestMap, done: DoneMap): Recommendation<E> | null {
  const ordered = lessonOrder(entries);
  if (ordered.length === 0) return null;
  const status = (e: E) => lessonStatus(e.id, best, done);
  const anyPractised = ordered.some((e) => status(e).state === 'practised');
  const read = ordered.find((e) => status(e).state === 'read');
  if (read) return { entry: read, reason: 'practise' };
  const fresh = ordered.find((e) => status(e).state === 'new');
  if (fresh) return { entry: fresh, reason: anyPractised ? 'continue' : 'start' };
  const weakest = [...ordered].sort((a, b) => (status(a).pct ?? 0) - (status(b).pct ?? 0))[0];
  if (weakest && (status(weakest).pct ?? 0) < RETRY_BELOW) return { entry: weakest, reason: 'improve' };
  const oldest = [...ordered].sort((a, b) => (best[lessonKey(a.id)]?.at ?? 0) - (best[lessonKey(b.id)]?.at ?? 0))[0];
  return oldest ? { entry: oldest, reason: 'refresh' } : null;
}

export function recommendCopy(reason: RecommendReason, pct: number | null): string {
  switch (reason) {
    case 'start':
      return 'Start here. It is the first step on the grammar path.';
    case 'practise':
      return 'You have read this one. Practise it while it is fresh.';
    case 'continue':
      return 'Next on your path.';
    case 'improve':
      return `Your best so far is ${Math.round((pct ?? 0) * 100)}%. One more go will lift it.`;
    case 'refresh':
      return 'Every lesson done. This one is due a refresh.';
  }
}

/** The lesson after `id` on the path: the next one not practised yet (wrapping round), else the next one. */
export function nextLessonAfter<E extends GrammarEntry>(entries: readonly E[], id: string, best: BestMap): E | null {
  const ordered = lessonOrder(entries);
  const at = ordered.findIndex((e) => e.id === id);
  if (ordered.length < 2 || at < 0) return ordered.find((e) => e.id !== id) ?? null;
  const rotated = [...ordered.slice(at + 1), ...ordered.slice(0, at)];
  return rotated.find((e) => !best[lessonKey(e.id)]) ?? rotated[0] ?? null;
}

export interface CategoryOption {
  value: string;
  label: string;
  count: number;
}

/** Categories that actually have items, in the schema's order (unknown ones last), with counts. */
export function categoryOptions(items: readonly { category: string }[]): CategoryOption[] {
  const counts = new Map<string, number>();
  for (const it of items) counts.set(it.category, (counts.get(it.category) ?? 0) + 1);
  const known: readonly string[] = GRAMMAR_CATEGORIES;
  const rank = (c: string) => (known.includes(c) ? known.indexOf(c) : known.length);
  return [...counts.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
    .map(([value, count]) => ({ value, label: categoryLabel(value), count }));
}

export function groupByLevel<E extends Pick<GrammarEntry, 'level'>>(entries: readonly E[]): { level: Level; label: string; blurb: string; entries: E[] }[] {
  return LEVELS.map((l) => ({ level: l.id, label: l.label, blurb: l.blurb, entries: entries.filter((e) => e.level === l.id) })).filter((g) => g.entries.length > 0);
}

/** About 30 seconds an exercise, never less than a minute. */
export const practiseMinutes = (exercises: number) => Math.max(1, Math.round(Math.max(0, exercises) * 0.5));

const WORDS_PER_MINUTE = 180;
function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Reading time of a lesson's explanation, examples, mistakes and tips, in whole minutes (at least 1). */
export function readingMinutes(lesson: Pick<GrammarLesson, 'whyItMatters' | 'sections' | 'mistakes' | 'ieltsUse'>): number {
  let n = words(lesson.whyItMatters);
  for (const s of lesson.sections) {
    n += words(s.heading) + words(s.body.replace(/[|*_#-]+/g, ' '));
    for (const ex of s.examples ?? []) n += words(ex.en) + words(ex.note ?? '');
  }
  for (const m of lesson.mistakes) n += words(m.wrong) + words(m.right) + words(m.why);
  for (const t of lesson.ieltsUse) n += words(t.tip) + words(t.example);
  return Math.max(1, Math.round(n / WORDS_PER_MINUTE));
}

/** A stable, URL-safe id for a lesson section heading. */
export function sectionId(index: number): string {
  return `lesson-part-${index + 1}`;
}

/* ------------------------------------------------------------------ common mistakes bank */

/** Every item of every mistakes pack, first copy of an id wins. */
export function flattenMistakes(packs: readonly Pick<MistakePack, 'items'>[]): MistakeItem[] {
  const seen = new Set<string>();
  const out: MistakeItem[] = [];
  for (const pack of packs) {
    for (const item of pack.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

const fold = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();

export function filterMistakes(items: readonly MistakeItem[], category: string | null, query = ''): MistakeItem[] {
  const q = fold(query);
  return items.filter((it) => (category === null || it.category === category) && (q === '' || fold(`${it.wrong} ${it.right} ${it.why}`).includes(q)));
}

export const QUIZ_COUNT = 10;
/** Seconds allowed per question for the speed bonus (feedback time included). */
export const SECONDS_PER_QUESTION = 12;
export const quizLimit = (count: number) => Math.max(1, count) * SECONDS_PER_QUESTION;

/** refId of quick-fire attempts and their mistakes-log entries (`grammar/mistakes#mistake-<id>`). */
export const MISTAKES_REF = 'mistakes';
/** fromMistakes() names its exercises `mistake-<item id>`. */
export const MISTAKE_EXERCISE_PREFIX = 'mistake-';

/** Mistake-bank item ids the learner got wrong in a quick-fire round and has not put right yet. */
export function openMistakeIds(log: readonly LogEntry[]): Set<string> {
  const out = new Set<string>();
  const marker = `#${MISTAKE_EXERCISE_PREFIX}`;
  for (const m of log) {
    if (m.resolved || m.kind !== 'grammar' || m.refId !== MISTAKES_REF) continue;
    const at = m.key.indexOf(marker);
    if (at >= 0) out.add(m.key.slice(at + marker.length));
  }
  return out;
}

/** Most items a round brings back from the learner's own earlier slips, so every round still has new material. */
const MAX_RETRY = 3;

/**
 * Pick one quick-fire round: up to three items the learner got wrong before (spaced retrieval), the rest fresh,
 * all from `category` when one is given, in a seeded order.
 */
export function pickRound(items: readonly MistakeItem[], options: { count?: number; seed?: Seed; category?: string | null; retry?: ReadonlySet<string> } = {}): MistakeItem[] {
  const count = Math.max(0, Math.floor(options.count ?? QUIZ_COUNT));
  const rng = rngFrom(options.seed);
  const pool = options.category ? items.filter((it) => it.category === options.category) : [...items];
  const mixed = shuffle(pool, rng);
  const retry = options.retry ?? new Set<string>();
  const again = mixed.filter((it) => retry.has(it.id)).slice(0, Math.min(MAX_RETRY, count));
  const rest = mixed.filter((it) => !again.includes(it));
  // A second shuffle so the retried items are not always first.
  return shuffle([...again, ...rest.slice(0, count - again.length)], rng);
}

/**
 * Speed bonus for a quick-fire round: nothing below 70% or over the time limit, otherwise 10 XP plus 1 XP for every
 * 4 seconds to spare, at most 30.
 */
export function speedBonus(r: { seconds: number; correct: number; total: number }, limit: number): number {
  if (r.total <= 0 || r.correct / r.total < 0.7 || !Number.isFinite(r.seconds) || r.seconds > limit) return 0;
  return Math.min(30, 10 + Math.floor((limit - Math.max(0, r.seconds)) / 4));
}

/* ------------------------------------------------------------------ mistakes log */

/**
 * Open log entries this session put right: answered correctly first time in the main round. (A wrong answer is
 * re-logged by recordSession, so it never appears here.)
 */
export function fixedKeys(
  answers: readonly { exercise: { id: string }; round: string; correct: boolean }[],
  ctx: { kind: string; refId: string },
  log: readonly LogEntry[],
): string[] {
  const open = new Set(log.filter((m) => !m.resolved).map((m) => m.key));
  const out = new Set<string>();
  for (const a of answers) {
    if (a.round !== 'main' || !a.correct) continue;
    const key = `${ctx.kind}/${ctx.refId}#${a.exercise.id}`;
    if (open.has(key)) out.add(key);
  }
  return [...out];
}

/** Open grammar entries in the mistakes log (lessons and quick-fire rounds). */
export function openGrammarMistakes(log: readonly LogEntry[]): number {
  return log.filter((m) => m.kind === 'grammar' && !m.resolved).length;
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
}

/** A round is a new best when it scores and beats the earlier best (any score beats no earlier round). */
export function isNewBest(pct: number, prevBest: number | null): boolean {
  if (pct <= 0) return false;
  return prevBest === null || Math.round(pct * 100) > Math.round(prevBest * 100);
}
