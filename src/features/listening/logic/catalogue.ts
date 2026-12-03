/**
 * Pure helpers for the listening hub: part descriptions, ordering, grouping by test, filters (kept in the URL),
 * "what next" suggestions and the learner's listening numbers. No React, no store access: everything takes plain
 * data so it can be unit tested against the real manifest.
 */
import type { ListeningEntry, QuestionType } from '@/content';

export type PartNo = 1 | 2 | 3 | 4;
export type StatusFilter = 'all' | 'new' | 'done';

/** What each part of the Listening test is, in plain words (docs/research/format.md). */
export const PART_META: Record<PartNo, { label: string; short: string; about: string }> = {
  1: { label: 'Part 1', short: 'Everyday conversation', about: 'Two people talk about an everyday task, such as booking or enquiring.' },
  2: { label: 'Part 2', short: 'Everyday talk', about: 'One person talks about a local place, event or service.' },
  3: { label: 'Part 3', short: 'Study discussion', about: 'Students and a tutor discuss a course, project or assignment.' },
  4: { label: 'Part 4', short: 'Academic lecture', about: 'A speaker gives a short talk on an academic subject.' },
};

/** Seconds to look at the questions before an exam-mode recording starts (coaching sources say 30 to 45). */
export const READING_SECONDS = 30;
/** Computer test: 2 minutes at the end of Listening to check answers. */
export const CHECK_SECONDS = 120;

export const listeningKey = (id: string): string => `listening/${id}`;

/** Test order, then part order. Stable for equal keys. */
export function sortEntries<E extends Pick<ListeningEntry, 'test' | 'part'>>(entries: readonly E[]): E[] {
  return [...entries].sort((a, b) => a.test - b.test || a.part - b.part);
}

export interface TestGroup {
  test: number;
  entries: ListeningEntry[];
  /** Parts 1-4 are all present, so the test can be played as a full test. */
  complete: boolean;
  /** Ids of parts 1-4 in order (only meaningful when `complete`). */
  partIds: string[];
  seconds: number;
  questions: number;
}

/** Group entries by test number, each group sorted by part. */
export function groupByTest(entries: readonly ListeningEntry[]): TestGroup[] {
  const map = new Map<number, ListeningEntry[]>();
  for (const e of sortEntries(entries)) {
    const list = map.get(e.test);
    if (list) list.push(e);
    else map.set(e.test, [e]);
  }
  return [...map.entries()].map(([test, list]) => {
    const parts = ([1, 2, 3, 4] as const).map((p) => list.find((e) => e.part === p));
    const complete = parts.every((e) => e !== undefined);
    return {
      test,
      entries: list,
      complete,
      partIds: parts.flatMap((e) => (e ? [e.id] : [])),
      seconds: list.reduce((sum, e) => sum + e.seconds, 0),
      questions: list.reduce((sum, e) => sum + e.questions, 0),
    };
  });
}

/* ------------------------------------------------------------------ filters */

export interface HubFilters {
  test: number | null;
  part: PartNo | null;
  type: QuestionType | null;
  status: StatusFilter;
}

export const NO_FILTERS: HubFilters = { test: null, part: null, type: null, status: 'all' };

function toInt(value: string | null): number | null {
  if (value === null || !/^\d{1,3}$/.test(value)) return null;
  return Number(value);
}

/** Read filters from the query string. Anything unknown is ignored (a bad link never breaks the screen). */
export function parseFilters(params: URLSearchParams, types: readonly string[] = []): HubFilters {
  const test = toInt(params.get('test'));
  const partRaw = toInt(params.get('part'));
  const part = partRaw !== null && partRaw >= 1 && partRaw <= 4 ? (partRaw as PartNo) : null;
  const typeRaw = params.get('type');
  const type = typeRaw && types.includes(typeRaw) ? (typeRaw as QuestionType) : null;
  const statusRaw = params.get('status');
  const status: StatusFilter = statusRaw === 'new' || statusRaw === 'done' ? statusRaw : 'all';
  return { test, part, type, status };
}

/** Filters as query-string pairs (defaults are left out, so a clean hub has a clean URL). */
export function filtersToParams(filters: HubFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.test !== null) out.test = String(filters.test);
  if (filters.part !== null) out.part = String(filters.part);
  if (filters.type !== null) out.type = filters.type;
  if (filters.status !== 'all') out.status = filters.status;
  return out;
}

export function activeFilterCount(filters: HubFilters): number {
  return (filters.test !== null ? 1 : 0) + (filters.part !== null ? 1 : 0) + (filters.type !== null ? 1 : 0) + (filters.status !== 'all' ? 1 : 0);
}

/** Entries matching every filter. `isDone(id)` says whether the learner has finished a set. */
export function applyFilters(entries: readonly ListeningEntry[], filters: HubFilters, isDone: (id: string) => boolean): ListeningEntry[] {
  return sortEntries(entries).filter(
    (e) =>
      (filters.test === null || e.test === filters.test) &&
      (filters.part === null || e.part === filters.part) &&
      (filters.type === null || e.types.includes(filters.type)) &&
      (filters.status === 'all' || (filters.status === 'done') === isDone(e.id)),
  );
}

/** Question types present in the bank, most common first (ties by name), with how many sets use each. */
export function typeCounts(entries: readonly ListeningEntry[]): { type: QuestionType; count: number }[] {
  const counts = new Map<QuestionType, number>();
  for (const e of entries) for (const t of new Set(e.types)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));
}

export function testNumbers(entries: readonly ListeningEntry[]): number[] {
  return [...new Set(entries.map((e) => e.test))].sort((a, b) => a - b);
}

/* ------------------------------------------------------------------ what next */

export type Suggestion =
  | { reason: 'resume'; id: string; answered: number }
  | { reason: 'next'; id: string }
  | { reason: 'improve'; id: string; pct: number };

interface BestLike {
  pct: number;
}
interface InProgressLike {
  answers: Record<number, string>;
  at: number;
}

/**
 * The one set to offer first on the hub: a half-finished set (newest), else the first set never finished, else the
 * weakest finished one. Null for an empty bank.
 */
export function suggestNext(
  entries: readonly ListeningEntry[],
  best: Readonly<Record<string, BestLike>>,
  inProgress: Readonly<Record<string, InProgressLike>>,
): Suggestion | null {
  const ordered = sortEntries(entries);
  const resumable = ordered
    .map((e) => ({ e, saved: inProgress[listeningKey(e.id)] }))
    .filter((x): x is { e: ListeningEntry; saved: InProgressLike } => x.saved !== undefined && answeredCount(x.saved.answers) > 0)
    .sort((a, b) => b.saved.at - a.saved.at)[0];
  if (resumable) return { reason: 'resume', id: resumable.e.id, answered: answeredCount(resumable.saved.answers) };
  const fresh = ordered.find((e) => best[listeningKey(e.id)] === undefined);
  if (fresh) return { reason: 'next', id: fresh.id };
  let weakest: { id: string; pct: number } | null = null;
  for (const e of ordered) {
    const pct = best[listeningKey(e.id)]?.pct ?? 1;
    if (weakest === null || pct < weakest.pct) weakest = { id: e.id, pct };
  }
  return weakest ? { reason: 'improve', id: weakest.id, pct: weakest.pct } : null;
}

export function answeredCount(answers: Readonly<Record<number, string>>): number {
  return Object.values(answers).filter((v) => typeof v === 'string' && v.trim() !== '').length;
}

/**
 * The set after `currentId` in test / part order, preferring one not finished yet (searching forward and wrapping
 * round). Falls back to the very next set when every set is done. Null when there is no other set.
 */
export function nextSetId(entries: readonly ListeningEntry[], currentId: string, isDone: (id: string) => boolean): string | null {
  const ordered = sortEntries(entries);
  const at = ordered.findIndex((e) => e.id === currentId);
  const rotated = at >= 0 ? [...ordered.slice(at + 1), ...ordered.slice(0, at)] : ordered;
  return (rotated.find((e) => !isDone(e.id)) ?? rotated[0])?.id ?? null;
}

/* ------------------------------------------------------------------ numbers */

export interface ListeningNumbers {
  /** Distinct sets finished at least once. */
  done: number;
  total: number;
  attempts: number;
  /** Whole minutes spent on listening sets. */
  minutes: number;
  /** Mean score 0..1 over marked attempts, null before the first. */
  avgPct: number | null;
  /** Up to 12 most recent scores (0..1), oldest first, for a sparkline. */
  recent: number[];
}

interface AttemptLike {
  kind: string;
  refId: string;
  seconds: number;
  correct?: number;
  total?: number;
}

export function listeningNumbers(attempts: readonly AttemptLike[], best: Readonly<Record<string, BestLike>>, entries: readonly ListeningEntry[]): ListeningNumbers {
  const mine = attempts.filter((a) => a.kind === 'listening');
  const scores = mine.flatMap((a) => (a.total && a.total > 0 && typeof a.correct === 'number' ? [Math.min(1, Math.max(0, a.correct / a.total))] : []));
  const done = entries.filter((e) => best[listeningKey(e.id)] !== undefined).length;
  const seconds = mine.reduce((sum, a) => sum + (Number.isFinite(a.seconds) ? Math.max(0, a.seconds) : 0), 0);
  return {
    done,
    total: entries.length,
    attempts: mine.length,
    minutes: Math.round(seconds / 60),
    avgPct: scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null,
    // Attempts are stored newest first.
    recent: scores.slice(0, 12).reverse(),
  };
}

/** "Best 8/10" style score from a stored fraction. */
export function bestScore(pct: number, questions: number): string {
  const total = Math.max(0, Math.round(questions));
  const right = Math.round(Math.min(1, Math.max(0, pct)) * total);
  return `${right}/${total}`;
}

/** "1 speaker" / "3 speakers". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Oxford-free list for UI copy: "A", "A and B", "A, B and C". */
export function listText(items: readonly string[]): string {
  const clean = items.filter((s) => s.trim() !== '');
  if (clean.length <= 1) return clean[0] ?? '';
  return `${clean.slice(0, -1).join(', ')} and ${clean[clean.length - 1] ?? ''}`;
}
