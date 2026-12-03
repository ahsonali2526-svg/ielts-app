/**
 * Score-requirement explorer: sort rows from facts.json into purposes, filter them, read a headline band out of
 * the free-text "typical" field, and work out a learner's Canadian Language Benchmark.
 */
import type { ClbRow, FourSkill, Requirement } from './facts';
import { FOUR_SKILLS } from './facts';

export type Purpose = 'study' | 'work' | 'migration';

export const PURPOSES: readonly { value: Purpose; label: string }[] = [
  { value: 'study', label: 'Study' },
  { value: 'work', label: 'Professional registration' },
  { value: 'migration', label: 'Visas and migration' },
];

const MIGRATION = /\b(visa|express entry|permit|migra|settlement|skilled|citizenship|immigration|residence)/i;
const WORK = /\b(registration|doctor|nurse|midwife|pharmacist|dentist|health|teacher|visascreen|engineer|accountant|lawyer|vet)/i;

/** Migration wins over study ("Student visa" is a visa), then professional registration, then study. */
export function purposeOf(row: Pick<Requirement, 'purpose'>): Purpose {
  if (MIGRATION.test(row.purpose)) return 'migration';
  if (WORK.test(row.purpose)) return 'work';
  return 'study';
}

/** Countries with their row counts, most rows first; "Various" always last. */
export function countriesOf(rows: readonly Pick<Requirement, 'country'>[]): { country: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.country, (counts.get(row.country) ?? 0) + 1);
  return [...counts.entries()]
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => Number(a.country === 'Various') - Number(b.country === 'Various') || b.count - a.count || a.country.localeCompare(b.country));
}

export interface RequirementFilter {
  purpose?: Purpose | null;
  country?: string | null;
  query?: string;
}

const fold = (value: string) => value.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Rows matching every filter. The query must match each of its words somewhere in the row. */
export function filterRequirements<T extends Requirement>(rows: readonly T[], filter: RequirementFilter): T[] {
  const words = fold(filter.query ?? '').split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (filter.purpose && purposeOf(row) !== filter.purpose) return false;
    if (filter.country && row.country !== filter.country) return false;
    if (words.length === 0) return true;
    const hay = fold([row.purpose, row.country, row.testType, row.typical, row.notes].join(' '));
    return words.every((w) => hay.includes(w));
  });
}

export type Headline = { kind: 'overall' | 'each'; band: number } | { kind: 'clb'; level: number };

const band = (value: string | undefined): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 && n <= 9 ? n : null;
};

/**
 * A headline figure for a row's "typical" text, read conservatively: only when the text starts with it
 * ("7.5 overall, 7.0 per skill", "6.0 in each skill", "CLB 7 ...", "CEFR B2 = 5.5 in each skill"). Ranges and
 * prose ("Five levels from 6.5 ...") give `null`, so the card shows the words alone rather than a misleading badge.
 */
export function headlineOf(typical: string): Headline | null {
  const t = typical.trim();
  let m = /^(\d(?:\.\d)?)\s+overall\b/i.exec(t);
  if (m) {
    const b = band(m[1]);
    if (b !== null) return { kind: 'overall', band: b };
  }
  m = /^(?:at least\s+)?(\d\.\d)\s+(?:in each|each|in all four|per skill|in every)/i.exec(t);
  if (m) {
    const b = band(m[1]);
    if (b !== null) return { kind: 'each', band: b };
  }
  m = /^CEFR\s+[ABC][12]\s*=\s*(\d\.\d)\s+(?:in each|each|in all)/i.exec(t);
  if (m) {
    const b = band(m[1]);
    if (b !== null) return { kind: 'each', band: b };
  }
  m = /^CLB\s+(\d{1,2})\b/i.exec(t);
  if (m) return { kind: 'clb', level: Number(m[1]) };
  return null;
}

/* ------------------------------------------------------------------ Canada CLB */

/** Highest CLB level whose minimum this skill band meets (`null` when below the lowest row). */
export function clbForSkill(rows: readonly ClbRow[], skill: FourSkill, value: number): number | null {
  if (!Number.isFinite(value)) return null;
  let best: number | null = null;
  for (const row of rows) if (value >= row[skill] && (best === null || row.clb > best)) best = row.clb;
  return best;
}

export interface ClbResult {
  perSkill: Record<FourSkill, number | null>;
  /** The learner's level: the weakest skill decides it. `null` if any skill is below every row. */
  level: number | null;
  /** Skills holding the level down (the lowest ones). */
  limitedBy: FourSkill[];
}

export function clbResult(rows: readonly ClbRow[], bands: Record<FourSkill, number>): ClbResult {
  const perSkill = Object.fromEntries(FOUR_SKILLS.map((skill) => [skill, clbForSkill(rows, skill, bands[skill])])) as Record<FourSkill, number | null>;
  const values = FOUR_SKILLS.map((skill) => perSkill[skill]).filter((v): v is number => v !== null);
  if (rows.length === 0 || values.length < FOUR_SKILLS.length) {
    return { perSkill, level: null, limitedBy: FOUR_SKILLS.filter((skill) => perSkill[skill] === null) };
  }
  const level = Math.min(...values);
  const top = Math.max(...values);
  return { perSkill, level, limitedBy: level === top ? [] : FOUR_SKILLS.filter((skill) => perSkill[skill] === level) };
}
