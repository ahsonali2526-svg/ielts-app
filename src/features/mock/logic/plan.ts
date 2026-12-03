/**
 * Which tests exist, what a sitting contains, and how each part's own question numbers (1..10 inside a listening
 * part) map onto the test's numbers 1..40.
 */
import type { MockTestEntry, QuestionGroup } from '@/content';
import { manifest } from '@/content';
import type { Module } from '@/store';
import { MODULE_LABEL, SECTION_LABEL, SECTION_ORDER, isScope, type Scope, type SectionId } from './constants';

/** Everything the state machine needs to know about the loaded test. */
export interface MockPlan {
  testId: string;
  scope: Scope;
  sections: readonly SectionId[];
  listeningParts: number;
  readingPassages: number;
  part1Count: number;
  part3Count: number;
  /** Rounding-off questions after the Part 2 talk (0 skips that step). */
  followUps: number;
}

export function sectionsFor(scope: Scope): SectionId[] {
  return scope === 'full' ? [...SECTION_ORDER] : [scope];
}

export function parseScope(value: string | null | undefined): Scope {
  return isScope(value) ? value : 'full';
}

/** The tests of one module, in number order. Content arrives over time, so this can be empty. */
export function testsFor(module: Module, list: readonly MockTestEntry[] = manifest.mockTests ?? []): MockTestEntry[] {
  return list.filter((t) => t.module === module).sort((a, b) => a.number - b.number);
}

export function findTest(id: string | undefined, list: readonly MockTestEntry[] = manifest.mockTests ?? []): MockTestEntry | undefined {
  return id ? list.find((t) => t.id === id) : undefined;
}

/** "Academic mock test 3", or "Academic mock test 3 · Reading" for one section. */
export function testTitle(test: Pick<MockTestEntry, 'module' | 'number'>, scope: Scope = 'full'): string {
  const base = `${MODULE_LABEL[test.module]} mock test ${test.number}`;
  return scope === 'full' ? base : `${base} · ${SECTION_LABEL[scope]}`;
}

export function scopeLabel(scope: Scope): string {
  return scope === 'full' ? 'Full test' : `${SECTION_LABEL[scope]} only`;
}

/* ------------------------------------------------------------------ question numbering */

export interface NumberSlot {
  /** Number the learner sees (1..40). */
  global: number;
  /** Index of the part / passage. */
  part: number;
  /** The item's own number inside its set (`item.n`). */
  n: number;
}

function maxItem(groups: readonly QuestionGroup[]): number {
  let max = 0;
  for (const g of groups) for (const it of g.items) max = Math.max(max, it.n);
  return max;
}

/** Offset of each part: the highest item number of every earlier part added up (10, 20, 30 for listening). */
export function partOffsets(parts: readonly (readonly QuestionGroup[])[]): number[] {
  const out: number[] = [];
  let sum = 0;
  for (const groups of parts) {
    out.push(sum);
    sum += maxItem(groups);
  }
  return out;
}

/** Every question of a section with its global number, in order. */
export function numberSlots(parts: readonly (readonly QuestionGroup[])[]): NumberSlot[] {
  const offsets = partOffsets(parts);
  const slots: NumberSlot[] = [];
  parts.forEach((groups, part) => {
    const ns = [...new Set(groups.flatMap((g) => g.items.map((it) => it.n)))].sort((a, b) => a - b);
    for (const n of ns) slots.push({ global: (offsets[part] ?? 0) + n, part, n });
  });
  return slots;
}

/**
 * Groups renumbered to the test's numbers, so ONE QuestionNav can show 1-40 across parts. Group ids get a part
 * prefix to stay unique. For display and navigation only: mark each real set with its own groups.
 */
export function globalGroups(parts: readonly (readonly QuestionGroup[])[]): QuestionGroup[] {
  const offsets = partOffsets(parts);
  return parts.flatMap((groups, part) =>
    groups.map((g) => ({ ...g, id: `p${part + 1}-${g.id}`, items: g.items.map((it) => ({ ...it, n: it.n + (offsets[part] ?? 0) })) })),
  );
}

/** Answers of every part merged under the test's numbers (to feed the global QuestionNav). */
export function globalAnswers(parts: readonly (readonly QuestionGroup[])[], answers: readonly Record<number, string>[]): Record<number, string> {
  const offsets = partOffsets(parts);
  const out: Record<number, string> = {};
  answers.forEach((part, index) => {
    for (const [n, value] of Object.entries(part)) out[Number(n) + (offsets[index] ?? 0)] = value;
  });
  return out;
}

/** Where a test number lives: its part and the set's own item number. */
export function locate(slots: readonly NumberSlot[], global: number): NumberSlot | undefined {
  return slots.find((s) => s.global === global);
}
