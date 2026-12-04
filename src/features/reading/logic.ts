/**
 * Pure rules of the Reading feature: hub filters, grouping, stats, "what next" picks, band maths and guide links.
 * Everything is derived from the manifest and the progress store passed in, so new content needs no code changes.
 */
import type { ArticleEntry, QuestionType, ReadingEntry } from '@/content';
import { rawToBand, type BandKind } from '@/lib/scoring';

export type ReadingModule = 'academic' | 'general';
export type SetStatus = 'new' | 'started' | 'done';
export type Part = 1 | 2 | 3;
export type Difficulty = 1 | 2 | 3;

/** The time IELTS suggests per passage (and the length of a timed run). */
export const SUGGESTED_MINUTES = 20;
export const TIMED_SECONDS = SUGGESTED_MINUTES * 60;

/**
 * The mode a saved run resumes in. A timed run whose 20 minutes are already used up would be marked the moment it
 * opened, so it carries on without the clock instead.
 */
export function resumeMode(mode: 'timed' | 'relaxed', elapsed: number): 'timed' | 'relaxed' {
  return mode === 'timed' && elapsed >= TIMED_SECONDS ? 'relaxed' : mode;
}

/** The slice of the progress store this feature reads. */
export interface ProgressView {
  best: Readonly<Record<string, { pct: number; at: number; count: number }>>;
  inProgress: Readonly<Record<string, { answers: Readonly<Record<number, string>>; elapsed: number; at: number }>>;
}

/** The slice of an attempt this feature reads. */
export interface AttemptView {
  kind: string;
  refId: string;
  at: number;
  seconds: number;
  correct?: number;
  total?: number;
}

export interface HubFilters {
  module: ReadingModule;
  test: number | null;
  part: Part | null;
  difficulty: Difficulty | null;
  type: QuestionType | null;
  status: SetStatus | null;
}

/* ------------------------------------------------------------------ labels */

export const progressKey = (id: string) => `reading/${id}`;
export const moduleLabel = (module: ReadingModule) => (module === 'academic' ? 'Academic' : 'General Training');
/** Academic papers have passages; General Training papers have sections. */
export const partNoun = (module: ReadingModule) => (module === 'academic' ? 'Passage' : 'Section');
export const partLabel = (module: ReadingModule, part: number) => `${partNoun(module)} ${part}`;
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { 1: 'Easier', 2: 'Medium', 3: 'Harder' };
export const STATUS_LABELS: Record<SetStatus, string> = { new: 'Not started', started: 'In progress', done: 'Done' };
export const bandKindFor = (module: ReadingModule): BandKind => (module === 'academic' ? 'readingAcademic' : 'readingGeneral');

export function eyebrowFor(entry: Pick<ReadingEntry, 'module' | 'test' | 'part'>): string {
  return `${moduleLabel(entry.module)} · Test ${entry.test} · ${partLabel(entry.module, entry.part)}`;
}

/** Reading time at a calm 200 words a minute, at least one minute. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 200));
}

/* ------------------------------------------------------------------ status, sort, filter */

export function setStatus(id: string, progress: ProgressView): SetStatus {
  const key = progressKey(id);
  if (progress.inProgress[key]) return 'started';
  if (progress.best[key]) return 'done';
  return 'new';
}

/** Exam order: test, then passage / section. */
export function sortSets<E extends Pick<ReadingEntry, 'test' | 'part' | 'id'>>(entries: readonly E[]): E[] {
  return [...entries].sort((a, b) => a.test - b.test || a.part - b.part || a.id.localeCompare(b.id));
}

export function setsForModule(entries: readonly ReadingEntry[], module: ReadingModule): ReadingEntry[] {
  return sortSets(entries.filter((e) => e.module === module));
}

export function filterSets(entries: readonly ReadingEntry[], filters: HubFilters, progress: ProgressView): ReadingEntry[] {
  return setsForModule(entries, filters.module).filter(
    (e) =>
      (filters.test === null || e.test === filters.test) &&
      (filters.part === null || e.part === filters.part) &&
      (filters.difficulty === null || e.difficulty === filters.difficulty) &&
      (filters.type === null || e.types.includes(filters.type)) &&
      (filters.status === null || setStatus(e.id, progress) === filters.status),
  );
}

/** Filters other than the module switch that are switched on. */
export function activeFilterCount(filters: HubFilters): number {
  return [filters.test, filters.part, filters.difficulty, filters.type, filters.status].filter((v) => v !== null).length;
}

export function clearFilters(filters: HubFilters): HubFilters {
  return { module: filters.module, test: null, part: null, difficulty: null, type: null, status: null };
}

export interface TestGroup {
  test: number;
  sets: ReadingEntry[];
}

export function groupByTest(entries: readonly ReadingEntry[]): TestGroup[] {
  const groups = new Map<number, ReadingEntry[]>();
  for (const e of sortSets(entries)) groups.set(e.test, [...(groups.get(e.test) ?? []), e]);
  return [...groups.entries()].map(([test, sets]) => ({ test, sets }));
}

export interface FilterChoices {
  tests: number[];
  parts: Part[];
  difficulties: Difficulty[];
  /** Question types found in the module, most common first, with how many sets contain each. */
  types: { type: QuestionType; count: number }[];
}

/** What each filter can offer for one module: only values that exist in the content bank. */
export function filterChoices(entries: readonly ReadingEntry[], module: ReadingModule): FilterChoices {
  const mine = setsForModule(entries, module);
  const uniq = <T extends number>(values: T[]) => [...new Set(values)].sort((a, b) => a - b);
  const typeCounts = new Map<QuestionType, number>();
  for (const e of mine) for (const t of new Set(e.types)) typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
  return {
    tests: uniq(mine.map((e) => e.test)),
    parts: uniq(mine.map((e) => e.part)),
    difficulties: uniq(mine.map((e) => e.difficulty)),
    types: [...typeCounts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || a.type.localeCompare(b.type)),
  };
}

/* ------------------------------------------------------------------ query string */

const STATUSES: readonly SetStatus[] = ['new', 'started', 'done'];

function intParam(value: string | null, allowed?: readonly number[]): number | null {
  if (value === null || !/^\d{1,3}$/.test(value)) return null;
  const n = Number(value);
  return allowed && !allowed.includes(n) ? null : n;
}

/** Filters live in the query string, so the back button returns to the same filtered list. */
export function parseFilters(params: URLSearchParams, defaultModule: ReadingModule, knownTypes: readonly string[]): HubFilters {
  const m = params.get('m');
  const type = params.get('type');
  const status = params.get('status');
  return {
    module: m === 'academic' || m === 'general' ? m : defaultModule,
    test: intParam(params.get('test')),
    part: intParam(params.get('part'), [1, 2, 3]) as Part | null,
    difficulty: intParam(params.get('level'), [1, 2, 3]) as Difficulty | null,
    type: type !== null && knownTypes.includes(type) ? (type as QuestionType) : null,
    status: STATUSES.includes(status as SetStatus) ? (status as SetStatus) : null,
  };
}

export function filtersToParams(filters: HubFilters, defaultModule: ReadingModule): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.module !== defaultModule) out.m = filters.module;
  if (filters.test !== null) out.test = String(filters.test);
  if (filters.part !== null) out.part = String(filters.part);
  if (filters.difficulty !== null) out.level = String(filters.difficulty);
  if (filters.type !== null) out.type = filters.type;
  if (filters.status !== null) out.status = filters.status;
  return out;
}

/* ------------------------------------------------------------------ stats and picks */

export interface HubStats {
  total: number;
  done: number;
  started: number;
  /** Mean score of the marked attempts on this module's sets, 0..1. */
  avgPct: number | null;
  /** Approximate band from the last five marked sets, pooled and scaled to 40. */
  band: number | null;
  minutes: number;
  attempts: number;
}

export function hubStats(entries: readonly ReadingEntry[], module: ReadingModule, attempts: readonly AttemptView[], progress: ProgressView): HubStats {
  const mine = setsForModule(entries, module);
  const ids = new Set(mine.map((e) => e.id));
  const relevant = attempts.filter((a) => a.kind === 'reading' && ids.has(a.refId));
  const marked = relevant.filter((a) => typeof a.total === 'number' && a.total > 0 && typeof a.correct === 'number');
  const recent = [...marked].sort((a, b) => b.at - a.at).slice(0, 5);
  const sum = (list: readonly AttemptView[], pick: (a: AttemptView) => number) => list.reduce((s, a) => s + pick(a), 0);
  const recentTotal = sum(recent, (a) => a.total ?? 0);
  return {
    total: mine.length,
    done: mine.filter((e) => progress.best[progressKey(e.id)]).length,
    started: mine.filter((e) => progress.inProgress[progressKey(e.id)]).length,
    avgPct: marked.length ? sum(marked, (a) => (a.correct ?? 0) / (a.total ?? 1)) / marked.length : null,
    band: recentTotal > 0 ? rawToBand(bandKindFor(module), sum(recent, (a) => a.correct ?? 0), recentTotal) : null,
    minutes: Math.round(sum(relevant, (a) => a.seconds) / 60),
    attempts: relevant.length,
  };
}

export interface NextUp {
  entry: ReadingEntry;
  reason: 'resume' | 'next' | 'again';
}

/** The one passage to suggest: a half-finished one, else the next new one in exam order, else the weakest score. */
export function nextUp(entries: readonly ReadingEntry[], module: ReadingModule, progress: ProgressView): NextUp | null {
  const mine = setsForModule(entries, module);
  const started = mine
    .map((entry) => ({ entry, at: progress.inProgress[progressKey(entry.id)]?.at }))
    .filter((x): x is { entry: ReadingEntry; at: number } => typeof x.at === 'number')
    .sort((a, b) => b.at - a.at)[0];
  if (started) return { entry: started.entry, reason: 'resume' };
  const fresh = mine.find((e) => !progress.best[progressKey(e.id)]);
  if (fresh) return { entry: fresh, reason: 'next' };
  const weakest = [...mine].sort((a, b) => (progress.best[progressKey(a.id)]?.pct ?? 0) - (progress.best[progressKey(b.id)]?.pct ?? 0))[0];
  return weakest ? { entry: weakest, reason: 'again' } : null;
}

/** The passage after this one in the same module: the next unfinished one if any, else simply the next (wrapping). */
export function nextSetId(entries: readonly ReadingEntry[], currentId: string, progress: ProgressView): string | null {
  const current = entries.find((e) => e.id === currentId);
  if (!current) return null;
  const mine = setsForModule(entries, current.module);
  const at = mine.findIndex((e) => e.id === currentId);
  const rotated = [...mine.slice(at + 1), ...mine.slice(0, at)];
  if (!rotated.length) return null;
  const unfinished = rotated.find((e) => !progress.best[progressKey(e.id)]);
  return (unfinished ?? rotated[0])?.id ?? null;
}

/* ------------------------------------------------------------------ results */

/** A score on a partial set expressed as marks out of 40, the scale of the real paper. */
export function scaledTo40(correct: number, total: number): number {
  if (!(total > 0) || !Number.isFinite(correct)) return 0;
  return Math.round((Math.min(Math.max(correct, 0), total) / total) * 40);
}

export function bandFor(module: ReadingModule, correct: number, total: number): number {
  return rawToBand(bandKindFor(module), correct, total);
}

export interface Verdict {
  title: string;
  message: string;
  mood: 'cheer' | 'proud' | 'happy' | 'think';
}

export function verdictFor(correct: number, total: number): Verdict {
  const pct = total > 0 ? correct / total : 0;
  if (total > 0 && correct === total) return { title: 'Perfect score!', message: 'Every answer right. That is test-day form.', mood: 'cheer' };
  if (pct >= 0.85) return { title: 'Brilliant work!', message: 'Check the few you missed, then try a harder passage.', mood: 'proud' };
  if (pct >= 0.6) return { title: 'Good effort!', message: 'Each explanation shows where the answer sits in the text.', mood: 'happy' };
  return { title: 'A useful practice run', message: 'Look at the evidence for each answer. That is how the marks come.', mood: 'think' };
}

/* ------------------------------------------------------------------ guide links */

/**
 * Closest relatives of each question type, nearest first. A type's own strategy article always wins; these are the
 * fallbacks when its own article is missing, or when only the other skill teaches it (a Reading set with a
 * note-completion task should reach the Reading completion lesson, not the Listening Part 4 lesson).
 */
export const FAMILY: Partial<Record<QuestionType, readonly QuestionType[]>> = {
  'multiple-select': ['multiple-choice'],
  'matching-sentence-endings': ['matching-features'],
  matching: ['matching-features', 'matching-information'],
  'sentence-completion': ['summary-completion', 'short-answer'],
  'note-completion': ['summary-completion', 'form-completion'],
  'table-completion': ['summary-completion', 'form-completion'],
  'flow-chart-completion': ['table-completion', 'summary-completion'],
  'form-completion': ['note-completion', 'table-completion'],
  'diagram-labelling': ['map-labelling', 'flow-chart-completion', 'summary-completion'],
  'map-labelling': ['diagram-labelling'],
  'short-answer': ['sentence-completion', 'summary-completion'],
};

/**
 * The guide article that teaches a question type; `undefined` when there is none. The type itself is tried first,
 * then its family, nearest first, all within the preferred skill (Reading unless asked otherwise); only when that
 * skill has nothing does any article for the type or its family do.
 */
export function guideArticleFor(type: QuestionType, articles: readonly ArticleEntry[], prefer: 'reading' | 'listening' = 'reading'): ArticleEntry | undefined {
  const chain = [type, ...(FAMILY[type] ?? [])];
  for (const wanted of chain) {
    const hit = articles.find((a) => a.questionType === wanted && a.section === prefer);
    if (hit) return hit;
  }
  for (const wanted of chain) {
    const hit = articles.find((a) => a.questionType === wanted);
    if (hit) return hit;
  }
  return undefined;
}
