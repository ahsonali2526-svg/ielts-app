/**
 * Pure rules of the first-run flow: the steps, the draft profile, band meanings, requirement examples and the plan
 * summary. No React here, so every rule is unit tested (see __tests__/logic.test.ts).
 */
import facts from '@/data/facts.json';
import { daysUntil, dayKey } from '@/lib/dates';
import { roundHalf } from '@/lib/scoring';
import type { Module, Profile } from '@/store/profile';

/* ------------------------------------------------------------------ steps */

export const STEP_IDS = ['welcome', 'name', 'module', 'target', 'level', 'date', 'goal', 'plan'] as const;
export type StepId = (typeof STEP_IDS)[number];
export const STEP_COUNT = STEP_IDS.length;

/** Clamp any number to a valid step index. */
export function clampStep(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(STEP_COUNT - 1, Math.max(0, Math.floor(index)));
}

/* ------------------------------------------------------------------ draft */

/** What the flow collects. Saved to the profile only when the learner presses "Start learning". */
export interface Draft {
  name: string;
  module: Module | null;
  targetBand: number;
  /** `null` = not chosen yet; `'unknown'` = "I don't know yet". */
  currentBand: number | 'unknown' | null;
  testDate: string | null;
  /** True when the learner said "I haven't booked yet". */
  notBooked: boolean;
  dailyGoalMin: number | null;
}

export const TARGET_MIN = 5;
export const TARGET_MAX = 9;
export const CURRENT_BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5] as const;

export function emptyDraft(): Draft {
  return { name: '', module: null, targetBand: 7, currentBand: null, testDate: null, notBooked: false, dailyGoalMin: null };
}

/** A draft pre-filled from a saved profile ("Edit your goals"). */
export function draftFromProfile(p: Profile): Draft {
  return {
    name: p.name.trim(),
    module: p.module,
    targetBand: clampTarget(p.targetBand),
    currentBand: p.currentBand === null || !Number.isFinite(p.currentBand) ? 'unknown' : clampCurrent(p.currentBand),
    testDate: p.testDate,
    notBooked: p.testDate === null,
    // Settings may hold a goal the cards do not offer (5, 15, 90 ...): snap it so one card is always selected.
    dailyGoalMin: Number.isFinite(p.dailyGoalMin) && p.dailyGoalMin > 0 ? snapGoal(p.dailyGoalMin) : null,
  };
}

export function clampTarget(band: number): number {
  if (!Number.isFinite(band)) return 7;
  return Math.min(TARGET_MAX, Math.max(TARGET_MIN, roundHalf(band)));
}

/** Snap a saved current band onto the level grid (4.0 to 8.5 in halves), so one tile is always selected. */
export function clampCurrent(band: number): number {
  const lo = CURRENT_BANDS[0];
  const hi = CURRENT_BANDS[CURRENT_BANDS.length - 1] ?? 8.5;
  return Math.min(hi, Math.max(lo, roundHalf(band)));
}

/** Can the learner leave this step with the primary button? Optional steps are always fine. */
export function canContinue(step: StepId, d: Draft, today = dayKey()): boolean {
  switch (step) {
    case 'module':
      return d.module !== null;
    case 'level':
      return d.currentBand !== null;
    case 'date':
      return d.notBooked || (d.testDate !== null && isFutureOrToday(d.testDate, today)) || d.testDate === null;
    case 'goal':
      return d.dailyGoalMin !== null;
    default:
      return true;
  }
}

export function isFutureOrToday(day: string, today = dayKey()): boolean {
  const left = daysUntil(day, today);
  return left !== null && left >= 0;
}

/** The patch written to the profile at the end. `createdAt` is kept for a returning learner. */
export function profilePatch(d: Draft, existing: Pick<Profile, 'onboarded' | 'createdAt'>, today = dayKey()): Partial<Profile> {
  return {
    name: d.name.trim(),
    module: d.module ?? 'academic',
    targetBand: clampTarget(d.targetBand),
    currentBand: typeof d.currentBand === 'number' ? d.currentBand : null,
    testDate: d.notBooked || !d.testDate || !isFutureOrToday(d.testDate, today) ? null : d.testDate,
    dailyGoalMin: d.dailyGoalMin ?? 20,
    onboarded: true,
    createdAt: existing.onboarded ? existing.createdAt : today,
  };
}

/* ------------------------------------------------------------------ daily goal */

export interface GoalOption {
  minutes: number;
  label: string;
  blurb: string;
}

export const GOAL_OPTIONS: readonly GoalOption[] = [
  { minutes: 10, label: 'Casual', blurb: 'A quick daily habit, about one short set' },
  { minutes: 20, label: 'Regular', blurb: 'Steady progress, a set plus some words' },
  { minutes: 30, label: 'Serious', blurb: 'A full passage or essay most days' },
  { minutes: 45, label: 'Intense', blurb: 'Fast progress for a test coming soon' },
  { minutes: 60, label: 'Exam sprint', blurb: 'An hour a day: room for full timed sections' },
];

export function goalOption(minutes: number | null): GoalOption | undefined {
  return GOAL_OPTIONS.find((g) => g.minutes === minutes);
}

/* ------------------------------------------------------------------ bands */

interface BandRowFact {
  band: number;
  shortLabel: string;
  description: string;
}

const BAND_SCALE: readonly BandRowFact[] = Array.isArray(facts.bandScale) ? (facts.bandScale as BandRowFact[]) : [];

export interface BandMeaning {
  title: string;
  description: string;
}

/** Plain-English meaning of a band: "Good user" for 7, "Between Good and Very good" for 7.5. */
export function bandMeaning(band: number): BandMeaning {
  const lower = BAND_SCALE.find((b) => b.band === Math.floor(band));
  const upper = BAND_SCALE.find((b) => b.band === Math.ceil(band));
  if (!lower) return { title: `Band ${band.toFixed(1)}`, description: '' };
  if (band % 1 === 0 || !upper) return { title: lower.shortLabel, description: lower.description };
  return { title: `Between ${lower.shortLabel} and ${upper.shortLabel}`, description: `Above ${lower.band}: ${lowerFirst(lower.description)}` };
}

const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/* ------------------------------------------------------------------ requirements */

export interface RequirementFact {
  purpose: string;
  country: string;
  testType: string;
  typical: string;
  confidence?: string;
}

const REQUIREMENTS: readonly RequirementFact[] = Array.isArray(facts.requirements) ? (facts.requirements as RequirementFact[]) : [];

/** The first band figure (or range) in a requirement, e.g. "6.0-6.5 overall" -> [6, 6.5]; "CLB 7 = 6.0 each" -> [6, 6]. */
export function requirementRange(typical: string): [number, number] | null {
  const m = /\b([4-9]\.[05])(?:\s*-\s*([4-9]\.[05]))?/.exec(typical);
  if (!m?.[1]) return null;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  return [lo, Math.max(lo, hi)];
}

function suits(r: RequirementFact, module: Module | null): boolean {
  if (!module) return true;
  return module === 'academic' ? /academic/i.test(r.testType) : /general training/i.test(r.testType);
}

/**
 * Up to `limit` real requirements that ask for about this band, for the learner's test type. Exact matches first
 * (better-sourced ones first), then the nearest within half a band; one per country where possible for variety.
 */
export function requirementExamples(band: number, module: Module | null, limit = 3, list: readonly RequirementFact[] = REQUIREMENTS): RequirementFact[] {
  const rank = (c?: string) => (c === 'high' ? 0 : c === 'medium' ? 1 : 2);
  const scored = list
    .filter((r) => suits(r, module))
    .map((r) => {
      const range = requirementRange(r.typical);
      if (!range) return null;
      const distance = band < range[0] ? range[0] - band : band > range[1] ? band - range[1] : 0;
      return { r, distance };
    })
    .filter((x): x is { r: RequirementFact; distance: number } => x !== null && x.distance <= 0.5)
    .sort((a, b) => a.distance - b.distance || rank(a.r.confidence) - rank(b.r.confidence));
  const out: RequirementFact[] = [];
  const countries = new Set<string>();
  for (const pass of [true, false]) {
    for (const { r } of scored) {
      if (out.length >= limit) break;
      if (out.includes(r)) continue;
      if (pass && countries.has(r.country)) continue;
      out.push(r);
      countries.add(r.country);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ plan */

/** Rough guided-study hours per half band (common teaching guidance: about 200 hours per whole band). */
export const HOURS_PER_HALF_BAND = 100;

export interface PlanSummary {
  /** Target minus current, never below zero; `null` when the current level is unknown. */
  gap: number | null;
  daysLeft: number | null;
  /** Suggested daily minutes, snapped to a goal option. */
  suggestedMin: number;
  /** True when the chosen goal is below the suggestion. */
  goalBelowSuggestion: boolean;
  /** Rough weeks the gap needs at the chosen goal, or `null`. */
  weeksAtGoal: number | null;
}

/** Snap minutes to the nearest goal option at or above it (capped at the biggest). */
export function snapGoal(minutes: number): number {
  const options = GOAL_OPTIONS.map((g) => g.minutes);
  return options.find((m) => m >= minutes) ?? options[options.length - 1] ?? 60;
}

export function planSummary(d: Draft, today = dayKey()): PlanSummary {
  const current = typeof d.currentBand === 'number' ? d.currentBand : null;
  const gap = current === null ? null : Math.max(0, roundHalf(d.targetBand - current));
  const left = d.notBooked ? null : daysUntil(d.testDate, today);
  const daysLeft = left !== null && left >= 0 ? left : null;
  // Without a level, plan for one band; a reached target keeps a light maintenance habit.
  const halves = gap === null ? 2 : gap * 2;
  let suggested: number;
  if (halves === 0) suggested = 10;
  else if (daysLeft !== null) suggested = snapGoal(((halves * HOURS_PER_HALF_BAND * 60) / Math.max(1, daysLeft)) * 0.25);
  else suggested = snapGoal(halves * 10);
  const goal = d.dailyGoalMin ?? suggested;
  const weeksAtGoal = halves === 0 ? null : Math.ceil((halves * HOURS_PER_HALF_BAND * 60 * 0.25) / goal / 7);
  return { gap, daysLeft, suggestedMin: suggested, goalBelowSuggestion: goal < suggested, weeksAtGoal };
}

/* ------------------------------------------------------------------ welcome numbers */

export interface HeadlineNumber {
  key: string;
  value: number;
  label: string;
}

/** The live numbers on the welcome screen; zero or missing counts are dropped. */
export function headlineNumbers(counts: Partial<Record<string, number>> | undefined): HeadlineNumber[] {
  const c = counts ?? {};
  const rows: HeadlineNumber[] = [
    { key: 'words', value: c.vocabItems ?? 0, label: 'words to learn' },
    { key: 'questions', value: c.questions ?? 0, label: 'practice questions' },
    { key: 'answers', value: c.modelAnswers ?? 0, label: 'model answers' },
    { key: 'tests', value: c.mockTests ?? 0, label: 'full mock tests' },
  ];
  return rows.filter((r) => Number.isFinite(r.value) && r.value > 0);
}

export function formatCount(n: number): string {
  return Math.round(n).toLocaleString('en-GB');
}
