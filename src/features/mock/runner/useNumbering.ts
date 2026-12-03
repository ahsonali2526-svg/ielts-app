import { useMemo } from 'react';
import type { QuestionGroup } from '@/content';
import type { Answers } from '@/engine/questions';
import { globalAnswers, globalGroups, numberSlots, partOffsets, type NumberSlot } from '../logic/plan';

export interface Numbering {
  offsets: number[];
  slots: NumberSlot[];
  /** All parts renumbered 1..40, for one QuestionNav. */
  groups: QuestionGroup[];
  /** Global groups of one part only. */
  groupsOf: (part: number) => QuestionGroup[];
  answers: Answers;
}

/** Test-wide numbering for a section's sets (listening parts or reading passages). */
export function useNumbering(sets: readonly { groups: readonly QuestionGroup[] }[], answers: readonly Answers[]): Numbering {
  const parts = useMemo(() => sets.map((s) => s.groups), [sets]);
  const base = useMemo(() => {
    const groups = globalGroups(parts);
    return {
      offsets: partOffsets(parts),
      slots: numberSlots(parts),
      groups,
      groupsOf: (part: number) => groups.filter((g) => g.id.startsWith(`p${part + 1}-`)),
    };
  }, [parts]);
  const merged = useMemo(() => globalAnswers(parts, answers), [parts, answers]);
  return { ...base, answers: merged };
}
