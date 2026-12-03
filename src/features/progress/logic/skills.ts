/**
 * Skills tab: one summary per skill (attempts, time, average, trend) and the strongest and weakest question types.
 * Question-type figures come from `detail.byType` on attempts when a practice screen saved it (the same shape as
 * the question engine's `MarkResult.byType`); without it the mistakes log's tags stand in. Pure.
 */
import { isFlashcardSession, type ActivityKind, type Module } from '@/lib/gamification';
import { attemptPct, bandTrend, type Attempt, type BandEstimates, type MistakeEntry } from '@/store';
import { mockOverall, tagLabel } from './format';

export type CoreSkill = 'listening' | 'reading' | 'writing' | 'speaking';
export const CORE_SKILLS: readonly CoreSkill[] = ['listening', 'reading', 'writing', 'speaking'];
export const BUILD_SKILLS = ['vocabulary', 'grammar', 'mock'] as const satisfies readonly ActivityKind[];

const isCore = (kind: ActivityKind): kind is CoreSkill => (CORE_SKILLS as readonly string[]).includes(kind);

export interface TypeStat {
  type: string;
  label: string;
  correct: number;
  total: number;
  /** 0..1 */
  pct: number;
}

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** Does an attempt belong to a skill? Mock sections in that skill count too. */
function belongs(a: Attempt, kind: ActivityKind): boolean {
  return a.kind === kind || (a.kind === 'mock' && a.mode === kind);
}

/** Question-type totals across every attempt of a skill that saved `detail.byType`, best first. */
export function typeBreakdown(attempts: readonly Attempt[], kind: ActivityKind): TypeStat[] {
  const sums = new Map<string, { correct: number; total: number }>();
  for (const a of attempts) {
    if (!belongs(a, kind)) continue;
    const byType = a.detail?.byType;
    if (typeof byType !== 'object' || byType === null || Array.isArray(byType)) continue;
    for (const [type, tally] of Object.entries(byType as Record<string, unknown>)) {
      if (typeof tally !== 'object' || tally === null) continue;
      const t = tally as { correct?: unknown; total?: unknown };
      const total = count(t.total);
      if (total === 0) continue;
      const row = sums.get(type) ?? { correct: 0, total: 0 };
      row.total += total;
      row.correct += Math.min(total, count(t.correct));
      sums.set(type, row);
    }
  }
  return [...sums]
    .map(([type, v]) => ({ type, label: tagLabel(type), correct: v.correct, total: v.total, pct: v.correct / v.total }))
    .sort((a, b) => b.pct - a.pct || b.total - a.total);
}

/**
 * The best and worst question types worth naming: each needs `minTotal` questions behind it, and the same type is
 * never both. With only one type, it is the strength when at least 60% right, otherwise the one to work on.
 */
export function strongestWeakest(stats: readonly TypeStat[], minTotal = 3): { strongest: TypeStat | null; weakest: TypeStat | null } {
  const eligible = [...stats].filter((s) => s.total >= minTotal).sort((a, b) => b.pct - a.pct || b.total - a.total);
  const first = eligible[0];
  if (!first) return { strongest: null, weakest: null };
  if (eligible.length === 1) return first.pct >= 0.6 ? { strongest: first, weakest: null } : { strongest: null, weakest: first };
  const last = eligible[eligible.length - 1] ?? null;
  return { strongest: first, weakest: last && last.pct < first.pct ? last : null };
}

/** Tags in the mistakes log for one skill, most open mistakes first (a stand-in when no attempt saved `byType`). */
export function mistakeTags(mistakes: readonly MistakeEntry[], kind: ActivityKind): { tag: string; label: string; open: number; total: number }[] {
  const tags = new Map<string, { open: number; total: number }>();
  for (const m of mistakes) {
    if (m.kind !== kind || !m.tag) continue;
    const row = tags.get(m.tag) ?? { open: 0, total: 0 };
    row.total += 1;
    if (!m.resolved) row.open += 1;
    tags.set(m.tag, row);
  }
  return [...tags].map(([tag, v]) => ({ tag, label: tagLabel(tag), ...v })).sort((a, b) => b.open - a.open || b.total - a.total);
}

export interface TrendValue {
  at: number;
  value: number;
}

export interface SkillSummary {
  kind: ActivityKind;
  attempts: number;
  seconds: number;
  lastAt: number | null;
  /** 0..1 mean of marked attempts (flashcard runs excluded). */
  avgPct: number | null;
  /** 0..1 best marked attempt. */
  bestPct: number | null;
  /** Mean of the bands recorded (writing, speaking, mock). */
  avgBand: number | null;
  /** Estimated band for the four skills. */
  band: number | null;
  /** What the trend line shows: bands (0-9) or percentages (0-100). */
  trendKind: 'band' | 'pct';
  /** Oldest first. */
  trend: TrendValue[];
}

const mean = (values: readonly number[]): number | null => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : null);

function attemptBand(a: Attempt): number | null {
  if (typeof a.band === 'number' && Number.isFinite(a.band) && a.band > 0) return a.band;
  return a.kind === 'mock' ? mockOverall(a.detail) : null;
}

/** Everything one skill card shows. `attempts` are newest first, as the store keeps them. */
export function skillSummary(attempts: readonly Attempt[], kind: ActivityKind, module: Module, bands: BandEstimates): SkillSummary {
  const mine = attempts.filter((a) => belongs(a, kind));
  const own = mine.filter((a) => a.kind === kind);
  const pcts = own.filter((a) => !isFlashcardSession(a)).map(attemptPct).filter((p): p is number => p !== null);
  const bandValues = own.map(attemptBand).filter((b): b is number => b !== null);
  let seconds = 0;
  let lastAt: number | null = null;
  for (const a of own) {
    seconds += Number.isFinite(a.seconds) ? Math.max(0, a.seconds) : 0;
    if (lastAt === null || a.at > lastAt) lastAt = a.at;
  }

  let trendKind: SkillSummary['trendKind'];
  let trend: TrendValue[];
  if (isCore(kind)) {
    trendKind = 'band';
    trend = bandTrend(attempts, kind, module).map((p) => ({ at: p.at, value: p.band }));
  } else if (kind === 'mock') {
    trendKind = 'band';
    trend = own.flatMap((a) => {
      const band = attemptBand(a);
      return band === null ? [] : [{ at: a.at, value: band }];
    }).reverse();
  } else {
    trendKind = 'pct';
    trend = own.flatMap((a) => {
      const pct = isFlashcardSession(a) ? null : attemptPct(a);
      return pct === null ? [] : [{ at: a.at, value: Math.round(pct * 100) }];
    }).reverse();
  }

  return {
    kind,
    attempts: own.length,
    seconds,
    lastAt,
    avgPct: mean(pcts),
    bestPct: pcts.length ? Math.max(...pcts) : null,
    avgBand: bandValues.length ? Math.round(((mean(bandValues) ?? 0) * 2)) / 2 : null,
    band: isCore(kind) ? bands[kind] : null,
    trendKind,
    trend,
  };
}

/** The manifest's headline counts this module reads (a subset of `manifest.counts`). */
export type BankCounts = Readonly<Partial<Record<'listeningSets' | 'readingSets' | 'task1' | 'letters' | 'task2' | 'part1Topics' | 'cueCards' | 'vocabDecks' | 'grammarLessons' | 'mockTests', number>>>;

const n = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** How many items the content bank holds for a skill, and what to call them ("passages"). Zero while content is still arriving. */
export function bankSize(kind: ActivityKind, counts: BankCounts): { total: number; noun: string } {
  switch (kind) {
    case 'listening': return { total: n(counts.listeningSets), noun: 'recordings' };
    case 'reading': return { total: n(counts.readingSets), noun: 'passages' };
    case 'writing': return { total: n(counts.task1) + n(counts.letters) + n(counts.task2), noun: 'tasks' };
    case 'speaking': return { total: n(counts.part1Topics) + n(counts.cueCards), noun: 'topics' };
    case 'vocabulary': return { total: n(counts.vocabDecks), noun: 'decks' };
    case 'grammar': return { total: n(counts.grammarLessons), noun: 'lessons' };
    case 'mock': return { total: n(counts.mockTests), noun: 'tests' };
    default: return { total: 0, noun: 'items' };
  }
}

/** Distinct items of a skill the learner has finished at least once (mock sections count towards `mock`, not the skill). */
export function uniqueTried(attempts: readonly Attempt[], kind: ActivityKind): number {
  return new Set(attempts.filter((a) => a.kind === kind && a.refId).map((a) => a.refId)).size;
}
