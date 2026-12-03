/**
 * Mock history for the hub: past attempts per test, best bands, and which test to suggest next. Pure functions
 * over `useProgress().attempts` (newest first).
 */
import type { MockTestEntry } from '@/content';
import type { Attempt } from '@/store';
import { isSectionId, SECTION_ORDER, type Scope, type SectionId } from './constants';

export interface TestHistory {
  testId: string;
  /** Newest first. */
  attempts: Attempt[];
  /** Best overall band of a full test with all four sections. */
  bestOverall: number | null;
  /** Best band per section, from full tests and single sections. */
  best: Partial<Record<SectionId, number>>;
  lastAt: number | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** A mock attempt's scope: its section `mode`, or the full test. */
export function attemptScope(a: Pick<Attempt, 'mode'>): Scope {
  return isSectionId(a.mode) ? a.mode : 'full';
}

/** Section bands an attempt recorded (`detail.bands`, else its `band` for a single section). */
export function attemptBands(a: Pick<Attempt, 'mode' | 'band' | 'detail'>): Partial<Record<SectionId, number>> {
  const out: Partial<Record<SectionId, number>> = {};
  const bands = isObj(a.detail) && isObj(a.detail.bands) ? a.detail.bands : null;
  if (bands) for (const s of SECTION_ORDER) { const b = bands[s]; if (typeof b === 'number' && Number.isFinite(b) && b > 0) out[s] = b; }
  if (isSectionId(a.mode) && out[a.mode] === undefined && typeof a.band === 'number' && Number.isFinite(a.band)) out[a.mode] = a.band;
  return out;
}

/** The overall band of a full test, or null (Speaking skipped, or a single section). */
export function attemptOverall(a: Pick<Attempt, 'mode' | 'band' | 'detail'>): number | null {
  if (attemptScope(a) !== 'full') return null;
  const overall = isObj(a.detail) ? a.detail.overall : undefined;
  if (typeof overall === 'number' && Number.isFinite(overall)) return overall;
  return Object.keys(attemptBands(a)).length === 4 && typeof a.band === 'number' ? a.band : null;
}

export function mockHistory(attempts: readonly Attempt[], tests: readonly Pick<MockTestEntry, 'id'>[]): Record<string, TestHistory> {
  const out: Record<string, TestHistory> = {};
  for (const t of tests) out[t.id] = { testId: t.id, attempts: [], bestOverall: null, best: {}, lastAt: null };
  for (const a of attempts) {
    if (a.kind !== 'mock') continue;
    const h = out[a.refId];
    if (!h) continue;
    h.attempts.push(a);
    h.lastAt = Math.max(h.lastAt ?? 0, a.at);
    const overall = attemptOverall(a);
    if (overall !== null) h.bestOverall = Math.max(h.bestOverall ?? 0, overall);
    for (const [s, b] of Object.entries(attemptBands(a)) as [SectionId, number][]) h.best[s] = Math.max(h.best[s] ?? 0, b);
  }
  return out;
}

export interface ModuleSummary {
  /** Mock attempts of this module's tests, newest first. */
  attempts: Attempt[];
  bestOverall: number | null;
  fullCount: number;
  sectionCount: number;
  /** Overall bands of full tests, oldest first (for a trend line). */
  trend: { at: number; value: number }[];
  /** Best band per section across every attempt. */
  best: Partial<Record<SectionId, number>>;
}

export function moduleSummary(attempts: readonly Attempt[], tests: readonly Pick<MockTestEntry, 'id'>[]): ModuleSummary {
  const ids = new Set(tests.map((t) => t.id));
  const mine = attempts.filter((a) => a.kind === 'mock' && ids.has(a.refId));
  let bestOverall: number | null = null;
  const best: Partial<Record<SectionId, number>> = {};
  const trend: { at: number; value: number }[] = [];
  let fullCount = 0;
  for (const a of mine) {
    if (attemptScope(a) === 'full') fullCount += 1;
    const overall = attemptOverall(a);
    if (overall !== null) {
      bestOverall = Math.max(bestOverall ?? 0, overall);
      trend.push({ at: a.at, value: overall });
    }
    for (const [s, b] of Object.entries(attemptBands(a)) as [SectionId, number][]) best[s] = Math.max(best[s] ?? 0, b);
  }
  return { attempts: mine, bestOverall, fullCount, sectionCount: mine.length - fullCount, trend: trend.reverse(), best };
}

/**
 * The one test to suggest: one in progress first, then the lowest-numbered test never taken as a full test, then
 * the full test taken longest ago.
 */
export function nextTest(tests: readonly MockTestEntry[], history: Readonly<Record<string, TestHistory>>, inProgress: ReadonlySet<string>): MockTestEntry | null {
  const resume = tests.find((t) => inProgress.has(t.id));
  if (resume) return resume;
  const sorted = [...tests].sort((a, b) => a.number - b.number);
  const fresh = sorted.find((t) => !(history[t.id]?.attempts ?? []).some((a) => attemptScope(a) === 'full'));
  if (fresh) return fresh;
  const lastFull = (t: MockTestEntry) => Math.max(0, ...(history[t.id]?.attempts ?? []).filter((a) => attemptScope(a) === 'full').map((a) => a.at));
  return sorted.reduce<MockTestEntry | null>((oldest, t) => (oldest === null || lastFull(t) < lastFull(oldest) ? t : oldest), null);
}
