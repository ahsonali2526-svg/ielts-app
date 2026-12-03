/**
 * Marking for Reading, Listening and Mock question sets. Pure and synchronous.
 *
 * - Typed answers (completion, short answer) use `matchesAnswer`: forgiving about case, punctuation, hyphens,
 *   currency symbols, a leading article, number formats and am/pm.
 * - Choice answers (letters, option keys, TRUE/FALSE/NOT GIVEN) compare case-insensitively.
 * - Multiple-select groups are marked as a SET across the group's items: every chosen letter that is in the key
 *   earns one mark, wherever it is stored, and a letter chosen twice counts once.
 */
import type { QuestionGroup } from '@/content';
import { matchesAnswer } from '@/content/text';
import { isAnswered, isTypedGroup, normalizeChoice, questionNumbers, sortedItems } from './kinds';
import type { Answers, ItemResult, MarkResult } from './types';

function markMultiSelect(group: QuestionGroup, answers: Answers, out: Record<number, ItemResult>) {
  const items = sortedItems(group);
  const chosen = [...new Set(items.map((it) => normalizeChoice(answers[it.n])).filter(Boolean))].sort();
  const accepts = items.map((it) => new Set(it.answer.map(normalizeChoice)));
  // Each item is one mark and each chosen letter pays at most one item. A maximum matching (augmenting paths) makes
  // sure an item that accepts several letters never takes the only letter another item could use.
  const owner = new Map<string, number>();
  const claim = (i: number, seen: Set<string>): boolean => {
    for (const letter of chosen) {
      if (seen.has(letter) || !accepts[i]?.has(letter)) continue;
      seen.add(letter);
      const holder = owner.get(letter);
      if (holder === undefined || claim(holder, seen)) {
        owner.set(letter, i);
        return true;
      }
    }
    return false;
  };
  items.forEach((_, i) => claim(i, new Set()));
  const hitFor = new Map([...owner].map(([letter, i]) => [i, letter] as const));
  // Chosen letters that earned nothing, handed out to the items that missed (so review can say "You: A").
  const extras = chosen.filter((letter) => !owner.has(letter));
  let spare = 0;
  items.forEach((it, i) => {
    const hit = hitFor.get(i);
    const given = hit ?? extras[spare++] ?? '';
    out[it.n] = { ok: hit !== undefined, given, expected: [...it.answer], type: group.type, groupId: group.id };
  });
}

/** Mark every item of every group. Unanswered items count as wrong. */
export function markSet(groups: readonly QuestionGroup[], answers: Answers): MarkResult {
  const items: Record<number, ItemResult> = {};
  for (const group of groups) {
    if (group.type === 'multiple-select') {
      markMultiSelect(group, answers, items);
      continue;
    }
    const typed = isTypedGroup(group);
    for (const it of group.items) {
      const given = (answers[it.n] ?? '').trim();
      const ok = isAnswered(given) && (typed ? matchesAnswer(given, it.answer) : it.answer.some((a) => normalizeChoice(a) === normalizeChoice(given)));
      items[it.n] = { ok, given, expected: [...it.answer], type: group.type, groupId: group.id };
    }
  }

  const result: MarkResult = { total: 0, correct: 0, items, byType: {} };
  for (const entry of Object.values(items)) {
    result.total += 1;
    if (entry.ok) result.correct += 1;
    const tally = (result.byType[entry.type] ??= { correct: 0, total: 0 });
    tally.total += 1;
    if (entry.ok) tally.correct += 1;
  }
  return result;
}

/** Number of marks in the groups (one per item). */
export function countQuestions(groups: readonly QuestionGroup[]): number {
  return groups.reduce((sum, g) => sum + g.items.length, 0);
}

/** Item numbers that have a response. */
export function countAnswered(groups: readonly QuestionGroup[], answers: Answers): number {
  return questionNumbers(groups).filter((n) => isAnswered(answers[n])).length;
}

/** The lowest item number with no response, or null when everything is answered. */
export function firstUnanswered(groups: readonly QuestionGroup[], answers: Answers): number | null {
  return questionNumbers(groups).find((n) => !isAnswered(answers[n])) ?? null;
}
