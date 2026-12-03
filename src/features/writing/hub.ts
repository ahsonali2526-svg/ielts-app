/** Pure helpers for the Writing hub: tabs, filters, per-item status and "what next". */
import type { Attempt } from '@/store';

export type HubTab = 'task1' | 'letters' | 'task2' | 'samples';
export const HUB_TABS: readonly HubTab[] = ['task1', 'letters', 'task2', 'samples'];
export const ALL = 'all';

export const isHubTab = (value: string | null | undefined): value is HubTab => HUB_TABS.includes(value as HubTab);

/** Academic learners start on Task 1 (charts); General Training learners on letters. */
export function defaultTab(module: string | null | undefined): HubTab {
  return module === 'general' ? 'letters' : 'task1';
}

/** How many entries share each value of `key`. */
export function countBy<T>(list: readonly T[], key: (item: T) => string): Map<string, number> {
  const out = new Map<string, number>();
  for (const item of list) out.set(key(item), (out.get(key(item)) ?? 0) + 1);
  return out;
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

/**
 * Options for a filter control: "All" first, then the values that occur, in the preferred order (unknown values
 * that arrive with new content go last, alphabetically). Values with no items are left out.
 */
export function filterOptions(counts: Map<string, number>, order: readonly string[], labelOf: (value: string) => string, allLabel = 'All'): FilterOption[] {
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const known = order.filter((v) => (counts.get(v) ?? 0) > 0);
  const extra = [...counts.keys()].filter((v) => !order.includes(v)).sort();
  return [{ value: ALL, label: allLabel, count: total }, ...[...known, ...extra].map((v) => ({ value: v, label: labelOf(v), count: counts.get(v) ?? 0 }))];
}

/** Keep the entries whose fields match every active filter (`all` or empty means no filter). */
export function applyFilters<T>(list: readonly T[], filters: Partial<Record<keyof T & string, string | null | undefined>>): T[] {
  const active = Object.entries(filters).filter((e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '' && e[1] !== ALL);
  if (!active.length) return [...list];
  return list.filter((item) => active.every(([field, value]) => String((item as Record<string, unknown>)[field]) === value));
}

/** A filter value from the URL, or `all` when it is missing or no longer offered. */
export function validFilter(value: string | null, options: readonly FilterOption[]): string {
  return value && options.some((o) => o.value === value) ? value : ALL;
}

export type ItemState = 'done' | 'draft' | 'new';

export interface ItemStatus {
  state: ItemState;
  /** Words in the saved draft. */
  words?: number;
  /** Latest self-assessed band. */
  band?: number;
}

export interface StatusSources {
  done: Record<string, number>;
  drafts: Record<string, { text: string; at: number }>;
  bands: ReadonlyMap<string, number>;
}

const wordsIn = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Done beats draft: a finished task with a newer draft still shows as done (with its band). */
export function itemStatus(id: string, { done, drafts, bands }: StatusSources): ItemStatus {
  const key = `writing/${id}`;
  const band = bands.get(id);
  if (done[key] !== undefined) return band === undefined ? { state: 'done' } : { state: 'done', band };
  const draft = drafts[key];
  if (draft && draft.text.trim()) return { state: 'draft', words: wordsIn(draft.text) };
  return { state: 'new' };
}

/** Latest self-assessed band per writing item id (attempts are newest first). */
export function latestBands(attempts: readonly Attempt[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const a of attempts) {
    if (a.kind !== 'writing' || out.has(a.refId)) continue;
    if (typeof a.band === 'number' && Number.isFinite(a.band)) out.set(a.refId, a.band);
  }
  return out;
}

/** The entry after `id` (wrapping round), or null when there is nothing else to go to. */
export function nextAfter<T extends { id: string }>(list: readonly T[], id: string): T | null {
  if (list.length < 2) return null;
  const i = list.findIndex((e) => e.id === id);
  return list[(i + 1) % list.length] ?? null;
}

/** What to suggest: the newest draft first, else the first task not started, else the first task. */
export function suggestNext<T extends { id: string }>(list: readonly T[], status: (id: string) => ItemStatus, drafts: Record<string, { at: number }>): { entry: T; reason: 'draft' | 'new' | 'again' } | null {
  const drafted = list
    .filter((e) => status(e.id).state === 'draft')
    .sort((a, b) => (drafts[`writing/${b.id}`]?.at ?? 0) - (drafts[`writing/${a.id}`]?.at ?? 0));
  if (drafted[0]) return { entry: drafted[0], reason: 'draft' };
  const fresh = list.find((e) => status(e.id).state === 'new');
  if (fresh) return { entry: fresh, reason: 'new' };
  return list[0] ? { entry: list[0], reason: 'again' } : null;
}

/** How many of the listed ids are done. */
export function doneCount(ids: readonly string[], done: Record<string, number>): number {
  return ids.reduce((n, id) => n + (done[`writing/${id}`] !== undefined ? 1 : 0), 0);
}
