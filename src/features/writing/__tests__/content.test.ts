/** Bank-wide checks: every task and band sample in the manifest works with the feature's models and guides. */
import { describe, expect, it } from 'vitest';
import { loadAllBandSamples, loadAllLetters, loadAllTask1, loadAllTask2, manifest } from '@/content';
import { guideArticleFor, markingGuideRoute, structureFor, thinkFirst, TONE_GUIDE } from '../guides';
import { essayLabel, humanise, sampleRoute, taskRoute, toneLabel, visualLabel } from '../labels';
import { annotate, commentRows, countTypes, levelFromParam, levelName, splitTakeaway } from '../samples';
import { analyzeOptionsOf, eyebrowFor, hintsFor, promptTextOf, selfAssessKindOf, subtypeOf, tipsFor, type LoadedTask } from '../taskModel';

describe('labels', () => {
  it('humanises slugs and builds routes', () => {
    expect(humanise('car-park')).toBe('Car park');
    expect(toneLabel('semi-formal')).toBe('Semi-formal');
    expect(humanise('')).toBe('');
    expect(visualLabel('bar')).toBe('Bar chart');
    expect(visualLabel('radar')).toBe('Radar');
    expect(essayLabel('two-part')).toBe('Two-part question');
    expect(taskRoute('letter', 'a b')).toBe('/writing/letter/a%20b');
    expect(sampleRoute('bs-1')).toBe('/writing/samples/bs-1');
  });
});

describe('every task in the bank', async () => {
  const [p1, pl, p2] = await Promise.all([loadAllTask1(), loadAllLetters(), loadAllTask2()]);
  const t1 = p1.flatMap((p) => p.items);
  const letters = pl.flatMap((p) => p.items);
  const t2 = p2.flatMap((p) => p.items);
  const tasks: LoadedTask[] = [
    ...t1.map((item) => ({ kind: 'task1' as const, item })),
    ...letters.map((item) => ({ kind: 'letter' as const, item })),
    ...t2.map((item) => ({ kind: 'task2' as const, item })),
  ];

  it('matches the manifest', () => {
    expect(t1).toHaveLength(manifest.task1.length);
    expect(letters).toHaveLength(manifest.letters.length);
    expect(t2).toHaveLength(manifest.task2.length);
  });

  it.each(tasks.map((t) => [t.item.id, t] as const))('%s has hints, tips, a structure and think-first questions', (_id, t) => {
    const hints = hintsFor(t);
    expect(hints.length).toBeGreaterThanOrEqual(3);
    expect(new Set(hints.map((h) => h.id)).size).toBe(hints.length);
    for (const h of hints) expect(Boolean(h.body?.trim()) || Boolean(h.points?.length)).toBe(true);
    expect(tipsFor(t).items.length).toBeGreaterThan(0);
    expect(structureFor(t.kind, subtypeOf(t)).length).toBeGreaterThanOrEqual(4);
    expect(thinkFirst(t.kind, subtypeOf(t)).every((q) => q.trim().length > 0)).toBe(true);
    expect(eyebrowFor(t)).not.toMatch(/undefined/);
    expect(promptTextOf(t).length).toBeGreaterThan(20);
    expect(analyzeOptionsOf(t).prompt).toBeTruthy();
    if (t.kind === 'letter') expect(TONE_GUIDE[t.item.tone]).toBeDefined();
  });

  it('maps task kinds to self-assessment kinds', () => {
    expect(selfAssessKindOf('task1')).toBe('writing-task1');
    expect(selfAssessKindOf('letter')).toBe('writing-letter');
    expect(selfAssessKindOf('task2')).toBe('writing-task2');
  });

  it('links to guide articles that exist', () => {
    const ids = new Set(manifest.articles.map((a) => a.id));
    for (const t of tasks) {
      const a = guideArticleFor(t.kind, subtypeOf(t));
      if (a) expect(ids.has(a.id)).toBe(true);
    }
    expect(markingGuideRoute()).toMatch(/^\/guide/);
  });
});

describe('band samples', async () => {
  const sets = (await loadAllBandSamples()).flatMap((p) => p.items);

  it('finds every annotation quote in its answer', () => {
    for (const set of sets) {
      for (const s of set.samples) {
        const { paragraphs, missing } = annotate(s.text, s.annotations);
        expect(missing, `${set.id} band ${s.band}`).toEqual([]);
        // Paragraph pieces rebuild the text, so nothing is lost or duplicated.
        const rebuilt = paragraphs.map((p) => p.pieces.map((x) => x.text).join('')).join('\n\n');
        expect(rebuilt.replace(/\s+/g, ' ').trim()).toBe(s.text.replace(/\s+/g, ' ').trim());
        const c = countTypes(s.annotations);
        expect(c.strength + c.weakness).toBe(s.annotations.length);
      }
    }
  });

  it('keeps unmatched quotes as notes under the answer', () => {
    const out = annotate('First paragraph here.\n\nSecond one.', [
      { quote: 'Second one', type: 'strength', note: 'n' },
      { quote: 'not in the text', type: 'weakness', note: 'n', fix: 'f' },
    ]);
    expect(out.missing).toEqual([1]);
    expect(out.paragraphs).toHaveLength(2);
    expect(out.paragraphs[1]?.notes).toEqual([0]);
    expect(out.paragraphs[1]?.pieces.find((p) => p.note === 0)?.text).toBe('Second one');
  });

  it('chooses the level from the link safely', () => {
    expect(levelFromParam('2', 3)).toBe(2);
    expect(levelFromParam('3', 3)).toBe(0);
    expect(levelFromParam('-1', 3)).toBe(0);
    expect(levelFromParam('x', 3)).toBe(0);
    expect(levelFromParam(null, 3)).toBe(0);
    expect(levelName(0, 3)).toBe('Lower');
    expect(levelName(2, 3)).toBe('Higher');
    expect(levelName(1, 2)).toBe('Level 2');
  });

  it('names criteria per task', () => {
    expect(commentRows('letter')[0]).toMatchObject({ code: 'TA', label: 'Task Achievement' });
    expect(commentRows('task2')[0]).toMatchObject({ code: 'TR', label: 'Task Response' });
    expect(commentRows('task2').map((r) => r.key)).toEqual(['task', 'coherence', 'lexical', 'grammar']);
  });

  it('splits takeaways into the band step and the lesson', () => {
    expect(splitTakeaway('5.5 to 6.5: answer the exact question.')).toEqual({ step: '5.5 to 6.5', text: 'Answer the exact question.' });
    expect(splitTakeaway('6 -> 7: link ideas')).toEqual({ step: '6 to 7', text: 'Link ideas' });
    expect(splitTakeaway('Plain lesson')).toEqual({ step: null, text: 'Plain lesson' });
    for (const set of sets) for (const t of set.takeaways) expect(splitTakeaway(t).text.length).toBeGreaterThan(0);
  });
});
