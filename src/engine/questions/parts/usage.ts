import type { QOption, QuestionGroup } from '@/content';
import { normalizeChoice } from '../kinds';
import type { Answers } from '../types';

export interface OptionUsage {
  /** Option key -> display numbers of every question that chose it. */
  byKey: Record<string, number[]>;
  /** For one question: option key -> display number of ANOTHER question that already uses it. */
  othersFor: (n: number) => Record<string, number>;
}

/** Which options are taken, so pickers can grey them when an option may only be used once. */
export function optionUsage(group: QuestionGroup, options: readonly QOption[], answers: Answers, offset: number): OptionUsage {
  const byKey: Record<string, number[]> = {};
  const owner = new Map<string, number[]>();
  for (const it of group.items) {
    const chosen = normalizeChoice(answers[it.n]);
    const option = options.find((o) => normalizeChoice(o.key) === chosen);
    if (!option) continue;
    (byKey[option.key] ??= []).push(it.n + offset);
    const list = owner.get(option.key) ?? [];
    list.push(it.n);
    owner.set(option.key, list);
  }
  const othersFor = (n: number) => {
    const out: Record<string, number> = {};
    for (const [key, ns] of owner) {
      const other = ns.find((x) => x !== n);
      if (other !== undefined) out[key] = other + offset;
    }
    return out;
  };
  return { byKey, othersFor };
}
