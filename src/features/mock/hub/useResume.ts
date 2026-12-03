import { useMemo } from 'react';
import type { MockTestEntry } from '@/content';
import { useProgress } from '@/store';
import { SECTION_LABEL, type Scope } from '../logic/constants';
import { progressKey, resumeSummary, savedScope } from '../logic/persist';
import { sectionsFor } from '../logic/plan';

export interface Resume {
  scope: Scope;
  /** "Reading, 42 min left", "marking", or '' at a section intro. */
  where: string;
  at: number;
}

/** Saved, unfinished sittings of the given tests, by test id. */
export function useResume(tests: readonly MockTestEntry[]): Record<string, Resume> {
  const inProgress = useProgress((s) => s.inProgress);
  return useMemo(() => {
    const out: Record<string, Resume> = {};
    for (const t of tests) {
      const saved = inProgress[progressKey(t.id)];
      const scope = savedScope(saved, t.id);
      if (!saved || !scope) continue;
      const summary = resumeSummary(saved, t.id, sectionsFor(scope));
      let where = '';
      if (summary?.marking) where = 'marking';
      else if (summary?.section) where = summary.minutesLeft ? `${SECTION_LABEL[summary.section]}, ${summary.minutesLeft} min left` : SECTION_LABEL[summary.section];
      out[t.id] = { scope, where, at: saved.at };
    }
    return out;
  }, [tests, inProgress]);
}
