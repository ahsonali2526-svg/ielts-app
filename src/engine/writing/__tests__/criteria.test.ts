import { describe, expect, it } from 'vitest';
import facts from '@/data/facts.json';
import { DESCRIPTOR_BANDS, criteriaFor, honestyCap, nextBandPlan, selfAssessBand, writingCriterionCode, writingCriterionLabel, type SelfAssessKind } from '../criteria';

const KINDS: SelfAssessKind[] = ['writing-task1', 'writing-letter', 'writing-task2', 'speaking'];

/** The facts.json descriptor for a criterion and band, or undefined when the file does not have it. */
function factsText(group: 'writing' | 'speaking', id: string, band: number): string | undefined {
  const root = facts as unknown as { criteria?: Record<string, { id: string; bands?: Record<string, string> }[]> };
  return root.criteria?.[group]?.find((c) => c.id === id)?.bands?.[String(band)];
}

describe('criteriaFor', () => {
  it.each(KINDS)('%s: four criteria, five descriptors each and three or four honesty checks', (kind) => {
    const list = criteriaFor(kind);
    expect(list).toHaveLength(4);
    for (const c of list) {
      for (const b of DESCRIPTOR_BANDS) expect(c.bands[b].length).toBeGreaterThan(20);
      expect(c.checks.length).toBeGreaterThanOrEqual(3);
      expect(c.checks.length).toBeLessThanOrEqual(4);
      for (const q of c.checks) {
        expect(q.text.endsWith('?')).toBe(true);
        expect(q.capIfNo).toBeGreaterThanOrEqual(4);
        expect(q.capIfNo).toBeLessThanOrEqual(6);
      }
      expect(new Set(c.checks.map((q) => q.id)).size).toBe(c.checks.length);
    }
  });

  it('names the writing and speaking criteria correctly', () => {
    expect(criteriaFor('writing-task1').map((c) => `${c.code} ${c.label}`)).toEqual([
      'TA Task Achievement', 'CC Coherence and Cohesion', 'LR Lexical Resource', 'GRA Grammatical Range and Accuracy',
    ]);
    expect(criteriaFor('writing-task2')[0]?.label).toBe('Task Response');
    expect(criteriaFor('speaking').map((c) => c.id)).toEqual(['fluency', 'lexical', 'grammar', 'pronunciation']);
    expect(criteriaFor('speaking').map((c) => c.code)).toEqual(['FC', 'LR', 'GRA', 'P']);
  });

  it('uses the descriptors from facts.json when it has them, and built-in text otherwise', () => {
    const tr7 = factsText('writing', 'TR', 7);
    const p8 = factsText('speaking', 'P', 8);
    const task2 = criteriaFor('writing-task2')[0];
    const pron = criteriaFor('speaking')[3];
    if (tr7) expect(task2?.bands[7]).toBe(tr7);
    else expect(task2?.bands[7]).toMatch(/clear view/);
    if (p8) expect(pron?.bands[8]).toBe(p8);
  });

  it('gives letters their own task checks (bullet points, purpose, tone)', () => {
    expect(criteriaFor('writing-letter')[0]?.checks.map((q) => q.id)).toEqual(['bullets', 'purpose', 'tone', 'length']);
    expect(criteriaFor('writing-letter')[0]?.checks[0]?.capIfNo).toBe(4);
  });
});

describe('selfAssessBand', () => {
  const writing = criteriaFor('writing-task2');
  const bands = (task: number, coherence: number, lexical: number, grammar: number) => ({ task, coherence, lexical, grammar });

  it.each([
    [bands(7, 7, 7, 7), 7],
    [bands(7, 7, 7, 6), 7], // 6.75
    [bands(7, 6, 6, 6), 6.5], // 6.25
    [bands(6, 6, 5, 5), 5.5],
    [bands(6, 6, 6, 5), 6], // 5.75
    [bands(9, 8, 8, 8), 8.5], // 8.25
    [bands(4, 5, 5, 5), 5], // 4.75
  ])('averages %j to %s', (input, expected) => {
    expect(selfAssessBand(input, writing)).toBe(expected);
  });

  it('waits until every criterion has a band', () => {
    expect(selfAssessBand({ task: 7, coherence: 6, lexical: 6 }, writing)).toBeNull();
    expect(selfAssessBand({ task: 7, coherence: 6, lexical: 6, grammar: Number.NaN }, writing)).toBeNull();
  });

  it('works for speaking criteria', () => {
    expect(selfAssessBand({ fluency: 6, lexical: 6, grammar: 6, pronunciation: 7 }, criteriaFor('speaking'))).toBe(6.5);
  });
});

describe('honestyCap', () => {
  const tr = criteriaFor('writing-task2')[0];

  it('returns the lowest cap among the checks answered No', () => {
    if (!tr) throw new Error('missing criterion');
    expect(honestyCap(tr, {})).toBeNull();
    expect(honestyCap(tr, { 'task.parts': true, 'task.position': true })).toBeNull();
    expect(honestyCap(tr, { 'task.position': false })?.cap).toBe(6);
    const both = honestyCap(tr, { 'task.position': false, 'task.parts': false });
    expect(both?.cap).toBe(5);
    expect(both?.check.id).toBe('parts');
  });
});

describe('criterion labels', () => {
  it('switches between Task Achievement and Task Response', () => {
    expect(writingCriterionLabel('task', 'task1')).toBe('Task Achievement');
    expect(writingCriterionLabel('task', 'letter')).toBe('Task Achievement');
    expect(writingCriterionLabel('task', 'task2')).toBe('Task Response');
    expect(writingCriterionCode('task', 'task2')).toBe('TR');
    expect(writingCriterionCode('grammar', 'task1')).toBe('GRA');
    expect(writingCriterionLabel('coherence', 'task2')).toBe('Coherence and Cohesion');
  });
});

describe('nextBandPlan', () => {
  const task2 = criteriaFor('writing-task2');

  it('is empty until every criterion has a band', () => {
    expect(nextBandPlan(task2, { task: 6, coherence: 6 })).toEqual([]);
  });

  it('puts the weakest criterion first and names the next band, its descriptor and two tips', () => {
    const plan = nextBandPlan(task2, { task: 7, coherence: 6, lexical: 6, grammar: 5 });
    expect(plan.map((s) => s.id)).toEqual(['grammar', 'coherence', 'lexical', 'task']);
    const first = plan[0]!;
    expect(first.target).toBe(6);
    expect(first.descriptor).toBe(task2[3]!.bands[6]);
    expect(first.tips).toEqual(task2[3]!.tips.low);
    expect(plan[3]!.target).toBe(8);
    expect(plan[3]!.tips).toEqual(task2[0]!.tips.high);
  });

  it('says when one step up changes the overall band, and leaves out criteria already at 9', () => {
    // 6, 6, 6, 5 averages 5.75 -> 6; grammar to 6 gives 6.0 (no change); 6,6,6,6 -> one criterion to 7 gives 6.25 -> 6.5.
    const plan = nextBandPlan(task2, { task: 6, coherence: 6, lexical: 6, grammar: 5 });
    expect(plan[0]).toMatchObject({ id: 'grammar', liftsTo: null });
    const even = nextBandPlan(task2, { task: 6, coherence: 6, lexical: 6, grammar: 6 });
    expect(even[0]).toMatchObject({ id: 'task', target: 7, liftsTo: 6.5 });
    expect(nextBandPlan(task2, { task: 9, coherence: 9, lexical: 9, grammar: 8 }).map((s) => s.id)).toEqual(['grammar']);
  });

  it('aims a mark below 5 at band 5', () => {
    expect(nextBandPlan(task2, { task: 4, coherence: 5, lexical: 5, grammar: 5 })[0]).toMatchObject({ id: 'task', current: 4, target: 5 });
  });

  it.each(KINDS)('%s: every criterion has two low and two high tips in British English with no dashes', (kind) => {
    for (const c of criteriaFor(kind)) {
      for (const t of [...c.tips.low, ...c.tips.high]) {
        expect(t.length).toBeGreaterThan(20);
        expect(t).not.toMatch(/[—–]|\b\w{3,}iz(?:e|es|ed|ing)\b|\bcolor\b|\bcenter\b/);
      }
    }
  });
});
