/**
 * Keeps an unfinished first run in sessionStorage, so a reload mid-flow returns to the same step. Every access is
 * guarded: storage can be missing or throw (private mode, sandboxed frames), and then the flow starts fresh.
 */
import { CURRENT_BANDS, GOAL_OPTIONS, clampStep, clampTarget, emptyDraft, type Draft } from './logic';

const KEY = 'c9.onboarding.draft';

export interface SavedFlow {
  step: number;
  draft: Draft;
}

function store(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Read a saved flow, keeping only well-formed fields over the defaults. */
export function readFlow(): SavedFlow | null {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    return parseFlow(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function parseFlow(value: unknown): SavedFlow | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as { step?: unknown; draft?: unknown };
  const d = (typeof v.draft === 'object' && v.draft !== null ? v.draft : {}) as Record<string, unknown>;
  const base = emptyDraft();
  const draft: Draft = {
    name: typeof d.name === 'string' ? d.name.slice(0, 40) : base.name,
    module: d.module === 'academic' || d.module === 'general' ? d.module : base.module,
    targetBand: typeof d.targetBand === 'number' ? clampTarget(d.targetBand) : base.targetBand,
    // Only values the screens can show: a hand-edited or stale entry falls back to "not chosen yet".
    currentBand: d.currentBand === 'unknown' || CURRENT_BANDS.some((b) => b === d.currentBand) ? (d.currentBand as number | 'unknown') : base.currentBand,
    testDate: typeof d.testDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.testDate) ? d.testDate : base.testDate,
    notBooked: d.notBooked === true,
    dailyGoalMin: GOAL_OPTIONS.some((g) => g.minutes === d.dailyGoalMin) ? (d.dailyGoalMin as number) : base.dailyGoalMin,
  };
  return { step: clampStep(typeof v.step === 'number' ? v.step : 0), draft };
}

export function saveFlow(flow: SavedFlow): void {
  try {
    store()?.setItem(KEY, JSON.stringify(flow));
  } catch {
    /* storage full or blocked: the flow still works, it only will not survive a reload */
  }
}

export function clearFlow(): void {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
