import { describe, expect, it } from 'vitest';
import { manifest } from '@/content';
import { allNodes, buildPath, MAX_NODES, MIN_NODES, type PathManifest } from './buildPath';
import {
  altitudeFor, altitudeLabel, isNodeDone, pathStatus, stageCounterKey, stagesToCelebrate, SUMMIT_METRES, trailOffset,
} from './progress';

const ROUTE = /^\/(guide\/article|tools|vocabulary\/deck|grammar|speaking\/(part1|cue|pronunciation|simulator)|listening|reading|writing\/(task1|task2|letter|samples)|mock)(\/[\w-]+)?(\?mode=exam)?$/;

describe('buildPath with the real content bank', () => {
  for (const module of ['academic', 'general'] as const) {
    const stages = buildPath(manifest, module);
    const nodes = allNodes(stages);

    it(`${module}: 8 to 10 stages of 5 to 8 steps`, () => {
      expect(stages.length).toBeGreaterThanOrEqual(8);
      expect(stages.length).toBeLessThanOrEqual(10);
      for (const s of stages) {
        expect(s.nodes.length, s.id).toBeGreaterThanOrEqual(MIN_NODES);
        expect(s.nodes.length, s.id).toBeLessThanOrEqual(MAX_NODES);
      }
    });

    it(`${module}: stages are numbered in teaching order`, () => {
      expect(stages.map((s) => s.number)).toEqual(stages.map((_, i) => i + 1));
      expect(stages[0]?.id).toBe('know-the-test');
      expect(stages[stages.length - 1]?.id).toBe('full-mocks');
      const order = stages.map((s) => s.id);
      expect(order.indexOf('listening-basics')).toBeLessThan(order.indexOf('harder-sets'));
      expect(order.indexOf('writing-task-1')).toBeLessThan(order.indexOf('writing-task-2'));
    });

    it(`${module}: ids and done keys are unique, routes and keys well formed`, () => {
      expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length);
      expect(new Set(nodes.map((n) => n.doneKey)).size).toBe(nodes.length);
      for (const n of nodes) {
        expect(n.to, n.id).toMatch(ROUTE);
        expect(n.doneKey, n.id).toMatch(/^[a-z]+\/[\w-]+$/);
        expect(n.title.length, n.id).toBeGreaterThan(0);
      }
    });

    it(`${module}: every content step points at content that exists`, () => {
      const ids = new Set<string>([
        ...manifest.articles, ...manifest.vocabDecks, ...manifest.grammar, ...manifest.part1, ...manifest.cueCards, ...manifest.listening,
        ...manifest.reading, ...manifest.task1, ...manifest.letters, ...manifest.task2, ...manifest.bandSamples, ...manifest.mockTests,
      ].map((e) => e.id));
      for (const n of nodes) {
        if (n.kind === 'tool' || n.kind === 'simulator' || n.kind === 'pronunciation') continue;
        const id = n.to.split('?')[0]?.split('/').pop() ?? '';
        expect(ids.has(id), n.to).toBe(true);
      }
    });

    it(`${module}: timed listening steps open in exam mode`, () => {
      const timed = nodes.filter((n) => n.kind === 'listening' && n.id.endsWith('-timed'));
      for (const n of timed) expect(n.to).toMatch(/\?mode=exam$/);
    });
  }

  it('Stage 1 starts with the overview, the band calculator and a first deck', () => {
    const first = buildPath(manifest, 'academic')[0];
    const kinds = first?.nodes.map((n) => n.kind) ?? [];
    expect(kinds[0]).toBe('article');
    expect(kinds).toContain('tool');
    expect(kinds).toContain('deck');
  });

  it('academic Task 1 uses charts, general Task 1 uses letters', () => {
    const ac = buildPath(manifest, 'academic').find((s) => s.id === 'writing-task-1');
    const gt = buildPath(manifest, 'general').find((s) => s.id === 'writing-task-1');
    expect(ac?.nodes.some((n) => n.kind === 'task1')).toBe(true);
    expect(ac?.nodes.some((n) => n.kind === 'letter')).toBe(false);
    expect(gt?.nodes.some((n) => n.kind === 'letter')).toBe(true);
    expect(gt?.nodes.some((n) => n.kind === 'task1')).toBe(false);
  });

  it('reading and mock steps follow the module', () => {
    const gt = allNodes(buildPath(manifest, 'general'));
    const ac = allNodes(buildPath(manifest, 'academic'));
    expect(gt.filter((n) => n.kind === 'reading').every((n) => n.to.startsWith('/reading/gt-') || !n.to.includes('/ac-'))).toBe(true);
    expect(ac.filter((n) => n.kind === 'mock').every((n) => n.to.includes('academic'))).toBe(true);
    expect(gt.filter((n) => n.kind === 'mock').every((n) => n.to.includes('general'))).toBe(true);
  });
});

describe('buildPath with missing content', () => {
  it('an empty bank gives an empty path', () => {
    expect(buildPath({}, 'academic')).toEqual([]);
    expect(buildPath({ articles: [], vocabDecks: [] }, 'general')).toEqual([]);
  });

  it('skips missing steps and drops empty stages, renumbering the rest', () => {
    const thin: PathManifest = {
      articles: manifest.articles.filter((a) => a.section === 'overview'),
      grammar: manifest.grammar.slice(0, 2),
    };
    const stages = buildPath(thin, 'academic');
    expect(stages.map((s) => s.id)).toEqual(['know-the-test', 'foundations', 'harder-sets'].filter((id) => stages.some((s) => s.id === id)));
    expect(stages.map((s) => s.number)).toEqual(stages.map((_, i) => i + 1));
    for (const n of allNodes(stages)) expect(['article', 'tool', 'grammar']).toContain(n.kind);
  });

  it('a thin stage is topped up from its extras', () => {
    const only = { articles: manifest.articles.filter((a) => a.section === 'listening'), listening: manifest.listening.filter((s) => s.part === 1) };
    const stage = buildPath(only, 'academic').find((s) => s.id === 'listening-basics');
    expect(stage?.nodes.length).toBeGreaterThanOrEqual(MIN_NODES);
  });
});

describe('pathStatus', () => {
  const stages = buildPath(manifest, 'academic');
  const nodes = allNodes(stages);
  const first = nodes[0];
  const second = nodes[1];

  it('a new learner is at ground level with the first step next', () => {
    const s = pathStatus(stages, { best: {}, done: {} });
    expect(s.done).toBe(0);
    expect(s.total).toBe(nodes.length);
    expect(s.next?.node.id).toBe(first?.id);
    expect(s.altitude).toBe(0);
    expect(s.currentStage?.stage.id).toBe('know-the-test');
    expect(s.stages.filter((st) => st.nodes.some((n) => n.state === 'next'))).toHaveLength(1);
  });

  it('done and best keys both count; the next step skips done ones; scores are kept', () => {
    if (!first || !second) throw new Error('path is empty');
    const third = nodes[2];
    const best = third ? { [third.doneKey]: { pct: 0.8, at: 1, count: 2 } } : {};
    const s = pathStatus(stages, { done: { [first.doneKey]: 1 }, best });
    expect(s.stages[0]?.nodes[0]?.state).toBe('done');
    expect(s.next?.node.id).toBe(second.id);
    expect(s.done).toBe(third ? 2 : 1);
    if (third && third.kind !== 'article' && third.kind !== 'tool') expect(s.stages[0]?.nodes[2]?.best).toBe(0.8);
  });

  it('out-of-order progress: the earliest open step is next', () => {
    const later = nodes[nodes.length - 1];
    if (!later) throw new Error('path is empty');
    const s = pathStatus(stages, { done: { [later.doneKey]: 1 }, best: {} });
    expect(s.next?.node.id).toBe(first?.id);
    expect(s.done).toBe(1);
  });

  it('alternative keys count', () => {
    const pron = nodes.find((n) => n.kind === 'pronunciation');
    if (!pron) return;
    expect(isNodeDone(pron, { done: { 'speaking/pronunciation': 1 }, best: {} })).toBe(true);
  });

  it('the pronunciation step ticks from what the lab really records (key prefixes), with the best score', () => {
    const pron = nodes.find((n) => n.kind === 'pronunciation');
    if (!pron) return;
    expect(isNodeDone(pron, { done: {}, best: {} })).toBe(false);
    expect(isNodeDone(pron, { done: { 'speaking/part1-work': 1 }, best: {} })).toBe(false);
    expect(isNodeDone(pron, { done: { 'speaking/twisters': 1 }, best: {} })).toBe(true);
    const best = {
      'speaking/pairs-ship-sheep': { pct: 0.6, at: 1, count: 1 },
      'speaking/stress-pos': { pct: 0.9, at: 2, count: 1 },
    };
    const s = pathStatus(stages, { done: {}, best });
    const st = s.stages.flatMap((x) => x.nodes).find((n) => n.node.id === pron.id);
    expect(st?.state).toBe('done');
    expect(st?.best).toBe(0.9);
  });

  it('stage completion and celebrations', () => {
    const stage = stages[0];
    if (!stage) throw new Error('path is empty');
    const done = Object.fromEntries(stage.nodes.map((n) => [n.doneKey, 1]));
    const s = pathStatus(stages, { done, best: {} });
    expect(s.completeStageIds).toEqual([stage.id]);
    expect(s.stages[0]?.complete).toBe(true);
    expect(s.currentStage?.stage.id).toBe(stages[1]?.id);
    expect(stagesToCelebrate(s, {}).map((x) => x.stage.id)).toEqual([stage.id]);
    expect(stagesToCelebrate(s, { [stageCounterKey(stage.id)]: 1 })).toEqual([]);
  });

  it('everything done: summit, no next step', () => {
    const done = Object.fromEntries(nodes.map((n) => [n.doneKey, 1]));
    const s = pathStatus(stages, { done, best: {} });
    expect(s.next).toBeNull();
    expect(s.pct).toBe(1);
    expect(s.altitude).toBe(SUMMIT_METRES);
    expect(s.currentStage?.stage.id).toBe(stages[stages.length - 1]?.id);
  });

  it('an empty path is safe', () => {
    const s = pathStatus([], { done: {}, best: {} });
    expect(s).toMatchObject({ done: 0, total: 0, pct: 0, next: null, currentStage: null, altitude: 0 });
  });

  it('stage banners climb in altitude', () => {
    const s = pathStatus(stages, { done: {}, best: {} });
    const alts = s.stages.map((st) => st.altitude);
    expect(alts[0]).toBe(0);
    for (let i = 1; i < alts.length; i += 1) expect(alts[i] ?? 0).toBeGreaterThan(alts[i - 1] ?? 0);
  });
});

describe('altitude and trail helpers', () => {
  it('altitude rounds to 50 m and clamps', () => {
    expect(altitudeFor(0)).toBe(0);
    expect(altitudeFor(1)).toBe(9000);
    expect(altitudeFor(0.5)).toBe(4500);
    expect(altitudeFor(0.1234)).toBe(1100);
    expect(altitudeFor(2)).toBe(9000);
    expect(altitudeFor(Number.NaN)).toBe(0);
  });

  it('labels', () => {
    expect(altitudeLabel(0)).toBe('Ground level');
    expect(altitudeLabel(2450)).toBe('2,450 m');
    expect(altitudeLabel(9000)).toBe('Cloud Nine');
  });

  it('the trail zig-zags and never sits dead centre', () => {
    for (let i = -3; i < 20; i += 1) {
      const o = trailOffset(i);
      expect(Math.abs(o)).toBeGreaterThan(0);
      expect(Math.abs(o)).toBeLessThanOrEqual(1);
    }
    expect(trailOffset(1)).not.toBe(trailOffset(4));
  });
});
