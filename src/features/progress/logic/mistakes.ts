/** Mistakes tab: filter the log, group it by skill and tag, and rank the trickiest tags. Pure. */
import { ACTIVITY_KINDS, type ActivityKind } from '@/lib/gamification';
import { mistakeSummary, type MistakeEntry } from '@/store';
import { tagLabel } from './format';
import type { KindFilter } from './history';

export type MistakeView = 'open' | 'resolved' | 'all';

export function parseView(value: string | null | undefined): MistakeView {
  return value === 'resolved' || value === 'all' ? value : 'open';
}

export function filterMistakes(mistakes: readonly MistakeEntry[], view: MistakeView, kind: KindFilter): MistakeEntry[] {
  return mistakes.filter((m) => (view === 'all' || (view === 'open') === !m.resolved) && (kind === 'all' || m.kind === kind));
}

export interface TagGroup {
  tag: string;
  label: string;
  items: MistakeEntry[];
}

export interface KindGroup {
  kind: ActivityKind;
  count: number;
  tags: TagGroup[];
}

const kindOrder = (kind: ActivityKind) => ACTIVITY_KINDS.indexOf(kind);

/**
 * Skill groups (most mistakes first, ties in the usual skill order), each split by tag (most first, untagged
 * last). Entries keep their order inside a tag: the store keeps the log newest first.
 */
export function groupMistakes(list: readonly MistakeEntry[]): KindGroup[] {
  const kinds = new Map<ActivityKind, Map<string, MistakeEntry[]>>();
  for (const m of list) {
    const tags = kinds.get(m.kind) ?? new Map<string, MistakeEntry[]>();
    const key = m.tag?.trim() ?? '';
    const items = tags.get(key) ?? [];
    items.push(m);
    tags.set(key, items);
    kinds.set(m.kind, tags);
  }
  return [...kinds]
    .map(([kind, tags]) => {
      const groups = [...tags]
        .map(([tag, items]) => ({ tag, label: tagLabel(tag), items }))
        .sort((a, b) => (a.tag === '' ? 1 : 0) - (b.tag === '' ? 1 : 0) || b.items.length - a.items.length || a.label.localeCompare(b.label));
      return { kind, count: groups.reduce((sum, g) => sum + g.items.length, 0), tags: groups };
    })
    .sort((a, b) => b.count - a.count || kindOrder(a.kind) - kindOrder(b.kind));
}

/** The tags that catch the learner most (open mistakes), for a bar list. */
export function trickiestTags(mistakes: readonly MistakeEntry[], limit = 5): { tag: string; label: string; open: number; total: number }[] {
  return mistakeSummary(mistakes)
    .byTag.filter((t) => t.open > 0)
    .slice(0, Math.max(0, limit))
    .map((t) => ({ ...t, label: tagLabel(t.tag) }));
}

/** The log with every resolved entry removed ("Clear resolved"). */
export function withoutResolved(mistakes: readonly MistakeEntry[]): MistakeEntry[] {
  return mistakes.filter((m) => !m.resolved);
}

/** The log with one entry opened again (the undo after "Got it"). */
export function reopened(mistakes: readonly MistakeEntry[], key: string): MistakeEntry[] {
  return mistakes.map((m) => (m.key === key && m.resolved ? { ...m, resolved: false } : m));
}
