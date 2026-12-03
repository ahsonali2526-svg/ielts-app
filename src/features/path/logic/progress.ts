/**
 * Where the learner is on the path: which steps are done (from the progress store's `best` and `done` maps), the
 * next recommended step, per-stage progress and the altitude metaphor (Ground level 0 m to Cloud Nine 9,000 m).
 * Pure, so the screen and the tests share it.
 */
import { allNodes, type PathNode, type PathStage } from './buildPath';

export interface ProgressMaps {
  best: Record<string, { pct: number; at: number; count: number } | undefined>;
  done: Record<string, number | undefined>;
}

export type NodeState = 'done' | 'next' | 'open';

export interface NodeStatus {
  node: PathNode;
  state: NodeState;
  /** Best score 0..1 when the step was marked (sets, quizzes); null for read-only steps. */
  best: number | null;
  /** Number of attempts recorded. */
  count: number;
}

export interface StageStatus {
  stage: PathStage;
  nodes: NodeStatus[];
  done: number;
  total: number;
  complete: boolean;
  /** Altitude of the stage's banner in metres. */
  altitude: number;
}

export interface PathStatus {
  stages: StageStatus[];
  done: number;
  total: number;
  /** 0..1 */
  pct: number;
  /** The first step not done yet, in path order; null when the summit is reached (or the path is empty). */
  next: NodeStatus | null;
  /** The stage the next step belongs to (the last stage when everything is done). */
  currentStage: StageStatus | null;
  /** Learner altitude in metres, 0 to 9,000. */
  altitude: number;
  /** Ids of the stages that are complete. */
  completeStageIds: string[];
}

export const SUMMIT_METRES = 9000;

/** Every key that marks the step done: its own keys, plus any recorded key under one of its prefixes. */
function keysOf(n: PathNode, maps: ProgressMaps): string[] {
  const keys = [n.doneKey, ...(n.altKeys ?? [])];
  const prefixes = n.donePrefixes ?? [];
  if (prefixes.length === 0) return keys;
  const matches = (k: string) => prefixes.some((p) => k.startsWith(p));
  return [...keys, ...Object.keys(maps.best).filter(matches), ...Object.keys(maps.done).filter(matches)];
}

/** Is a step done? Any of its keys (or a key under one of its prefixes) in `done` or `best` counts. */
export function isNodeDone(node: PathNode, maps: ProgressMaps): boolean {
  return keysOf(node, maps).some((k) => maps.done[k] !== undefined || maps.best[k] !== undefined);
}

/** Altitude for a share of the climb, rounded to 50 m so it reads like a real altimeter. */
export function altitudeFor(pct: number): number {
  const p = Number.isFinite(pct) ? Math.min(1, Math.max(0, pct)) : 0;
  return Math.round((p * SUMMIT_METRES) / 50) * 50;
}

/** "Ground level", "2,450 m", "Cloud Nine". */
export function altitudeLabel(metres: number): string {
  if (metres <= 0) return 'Ground level';
  if (metres >= SUMMIT_METRES) return 'Cloud Nine';
  return `${metres.toLocaleString('en-GB')} m`;
}

export function pathStatus(stages: readonly PathStage[], maps: ProgressMaps): PathStatus {
  const total = allNodes(stages).length;
  let next: NodeStatus | null = null;
  let seen = 0;
  let done = 0;
  const out: StageStatus[] = stages.map((stage) => {
    const altitude = altitudeFor(total ? seen / total : 0);
    const nodes = stage.nodes.map((node): NodeStatus => {
      const keys = keysOf(node, maps);
      const isDone = keys.some((k) => maps.done[k] !== undefined || maps.best[k] !== undefined);
      // The best score across every key that counts for the step.
      const bestEntry = keys
        .map((k) => maps.best[k])
        .reduce<ProgressMaps['best'][string]>((acc, b) => (b && (!acc || b.pct > acc.pct) ? b : acc), undefined);
      const status: NodeStatus = {
        node,
        state: isDone ? 'done' : 'open',
        best: bestEntry && Number.isFinite(bestEntry.pct) && node.kind !== 'article' && node.kind !== 'tool' ? bestEntry.pct : null,
        count: bestEntry?.count ?? (isDone ? 1 : 0),
      };
      if (!isDone && next === null) {
        status.state = 'next';
        next = status;
      }
      if (isDone) done += 1;
      return status;
    });
    seen += nodes.length;
    const stageDone = nodes.filter((n) => n.state === 'done').length;
    return { stage, nodes, done: stageDone, total: nodes.length, complete: nodes.length > 0 && stageDone === nodes.length, altitude };
  });
  const pct = total ? done / total : 0;
  const nextNode: NodeStatus | null = next;
  const currentStage = nextNode
    ? (out.find((s) => s.nodes.some((n) => n === nextNode)) ?? null)
    : (out[out.length - 1] ?? null);
  return {
    stages: out,
    done,
    total,
    pct,
    next: nextNode,
    currentStage,
    altitude: altitudeFor(pct),
    completeStageIds: out.filter((s) => s.complete).map((s) => s.stage.id),
  };
}

/** Counter key that remembers a stage's celebration was shown (and its reward paid). */
export const stageCounterKey = (stageId: string) => `path.stage.${stageId}`;

/** Complete stages that have not been celebrated yet, given the game store's counters. */
export function stagesToCelebrate(status: PathStatus, counters: Record<string, number | undefined>): StageStatus[] {
  return status.stages.filter((s) => s.complete && !counters[stageCounterKey(s.stage.id)]);
}

/** Zig-zag offset of a step on the trail, -1 (left) to 1 (right). Never 0, so labels always have a side. */
const WAVE = [-0.35, -1, -0.35, 0.35, 1, 0.35] as const;
export function trailOffset(index: number): number {
  return WAVE[((index % WAVE.length) + WAVE.length) % WAVE.length] ?? 0;
}
