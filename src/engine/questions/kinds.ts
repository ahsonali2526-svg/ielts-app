/** How each question type is answered and drawn. Pure: shared by marking, the views and the palette. */
import type { QOption, QuestionGroup, QuestionItem, QuestionType } from '@/content';

export const MATCHING_TYPES: ReadonlySet<QuestionType> = new Set([
  'matching-headings', 'matching-information', 'matching-features', 'matching-sentence-endings', 'matching',
]);

/** Types whose gaps live in the group `body` ([[n]]). */
const BODY_TYPES: ReadonlySet<QuestionType> = new Set([
  'summary-completion', 'note-completion', 'table-completion', 'flow-chart-completion', 'form-completion', 'diagram-labelling',
]);

export const JUDGEMENT_VALUES = {
  'true-false-not-given': ['TRUE', 'FALSE', 'NOT GIVEN'],
  'yes-no-not-given': ['YES', 'NO', 'NOT GIVEN'],
} as const;

export type JudgementType = keyof typeof JUDGEMENT_VALUES;

export function isJudgement(type: QuestionType): type is JudgementType {
  return type === 'true-false-not-given' || type === 'yes-no-not-given';
}

/** A completion group that offers a word bank: answers are option keys, picked rather than typed. */
export function hasWordBank(group: QuestionGroup): boolean {
  return (BODY_TYPES.has(group.type) || group.type === 'sentence-completion') && (group.options?.length ?? 0) > 0;
}

/** True when the answer is typed text (marked with matchesAnswer); false for every pick-a-letter / pick-a-key type. */
export function isTypedGroup(group: QuestionGroup): boolean {
  if (hasWordBank(group)) return false;
  if (BODY_TYPES.has(group.type) || group.type === 'sentence-completion' || group.type === 'short-answer') return true;
  // A matching group without options has nothing to pick from: fall back to typing.
  if (MATCHING_TYPES.has(group.type) && !(group.options?.length)) return true;
  return false;
}

const LETTERS = 'ABCDEFGHIJKLMNOP';

/** Letter for a zero-based choice index ("A", "B", ...). */
export function letterFor(index: number): string {
  return LETTERS[index] ?? String(index + 1);
}

/** Items in question-number order (content is usually ordered already; this makes it certain). */
export function sortedItems(group: QuestionGroup): QuestionItem[] {
  return [...group.items].sort((a, b) => a.n - b.n);
}

/** Every item number across the groups, ascending. */
export function questionNumbers(groups: readonly QuestionGroup[]): number[] {
  return groups.flatMap((g) => g.items.map((it) => it.n)).sort((a, b) => a - b);
}

/** [first, last] item number of a group ([0, 0] for a group with no items). */
export function groupRange(group: QuestionGroup): [number, number] {
  const ns = group.items.map((it) => it.n);
  if (!ns.length) return [0, 0];
  return [Math.min(...ns), Math.max(...ns)];
}

/** "Questions 14-18" / "Question 7" with the offset applied ('' for a group with no items). */
export function rangeLabel(group: QuestionGroup, offset = 0): string {
  if (!group.items.length) return '';
  const [a, b] = groupRange(group);
  return a === b ? `Question ${a + offset}` : `Questions ${a + offset}-${b + offset}`;
}

/** Groups that have at least one question (content in progress can hold an empty group; it is never drawn). */
export function withItems<G extends QuestionGroup>(groups: readonly G[]): G[] {
  return groups.filter((g) => g.items.length > 0);
}

/** Answer positions on a map: lettered features in letter order, else the group's options, else A-H. */
export function mapLetters(group: QuestionGroup): QOption[] {
  const fromMap = (group.map?.features ?? [])
    .flatMap((f) => ('letter' in f && f.letter ? [f.letter] : []))
    .filter((l, i, all) => all.indexOf(l) === i)
    .sort();
  if (fromMap.length) return fromMap.map((key) => ({ key, text: '' }));
  if (group.options?.length) return group.options;
  return [...LETTERS.slice(0, 8)].map((key) => ({ key, text: '' }));
}

/** The options the learner picks from in a group (matching lists, word banks, map letters, multiple-select). */
export function pickOptions(group: QuestionGroup, paragraphLabels?: readonly string[]): QOption[] {
  if (group.type === 'map-labelling') return mapLetters(group);
  if (group.options?.length) return group.options;
  if (group.type === 'matching-information' && paragraphLabels?.length) return paragraphLabels.map((key) => ({ key, text: `Paragraph ${key}` }));
  return [];
}

/** Choice values compare case-insensitively with whitespace collapsed ("not  given" = "NOT GIVEN", "iv" = "IV"). */
export function normalizeChoice(value: string | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function isAnswered(value: string | undefined): boolean {
  return (value ?? '').trim().length > 0;
}
