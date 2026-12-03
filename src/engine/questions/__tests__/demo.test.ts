import { describe, expect, it } from 'vitest';
import { normalizeChoice } from '../kinds';
import { markSet } from '../mark';
import { manifest } from '@/content';
import { DEMO_SETS, sampleAnswers } from '../demo/sets';
import { DIAGRAM_SET } from '../demo/fixtures';
import { QUESTION_TYPES } from '@/content/schema';
import { LISTENING, READING } from './content';

describe('demo sample answers', () => {
  const sets = [...READING, ...LISTENING];

  it('never give a one-use option to two questions (the real UI cannot do that either)', () => {
    for (const set of sets) {
      const answers = sampleAnswers(set.groups);
      for (const group of set.groups) {
        if (group.allowReuse || group.type === 'multiple-select' || !(group.options?.length || group.type === 'map-labelling')) continue;
        const picked = group.items.map((it) => normalizeChoice(answers[it.n])).filter(Boolean);
        expect(new Set(picked).size, `${set.id} ${group.id}`).toBe(picked.length);
      }
    }
  });

  it('look like a real learner: mostly right, some wrong, some blank', () => {
    for (const set of sets) {
      const result = markSet(set.groups, sampleAnswers(set.groups));
      expect(result.correct, set.id).toBeGreaterThan(0);
      expect(result.correct, set.id).toBeLessThan(result.total);
    }
  });

  it('chips are real, distinct sets that together show every question type', () => {
    const ids = DEMO_SETS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const shown = new Set<string>(DIAGRAM_SET.groups.map((g) => g.type));
    for (const chip of DEMO_SETS) {
      if (chip.kind === 'fixture') continue;
      const entry = (chip.kind === 'reading' ? manifest.reading : manifest.listening).find((e) => e.id === chip.id);
      expect(entry, chip.id).toBeTruthy();
      for (const t of entry?.types ?? []) shown.add(t);
    }
    expect([...QUESTION_TYPES].filter((t) => !shown.has(t))).toEqual([]);
  });
});
