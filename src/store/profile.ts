/**
 * Who the learner is and how they like the app: persisted under `c9.profile`.
 *
 *   const name = useProfile((s) => s.profile.name);
 *   useProfile.getState().updateSettings({ theme: 'dark' });
 */
import type { Accent } from '@/content';
import { dayKey, isDayKey } from '@/lib/dates';
import type { Module } from '@/lib/gamification';
import { roundHalf } from '@/lib/scoring';
import { createPersisted } from '@/lib/storage';

export type { Module };

/** The four skills the placement test estimates. */
export type PlacementSkill = 'listening' | 'reading' | 'writing' | 'speaking';
export const PLACEMENT_SKILLS: readonly PlacementSkill[] = ['listening', 'reading', 'writing', 'speaking'];

/**
 * A placement test result. Every band is a rough estimate (Writing and Speaking are self-ratings); `null` means
 * the learner skipped that part, so the skill stays unmeasured.
 */
export interface Placement {
  /** Day it was taken, `YYYY-MM-DD`. */
  date: string;
  bands: Record<PlacementSkill, number | null>;
  /** Grammar and vocabulary band from the quick language questions, or `null` when skipped. */
  languageBand: number | null;
}

/**
 * How the profile keeps it: always the same shape (so saved data merges key by key), with `date: null` until a
 * test is taken. Read it with `takenPlacement`.
 */
export type PlacementRecord = Omit<Placement, 'date'> & { date: string | null };

export function emptyPlacement(): PlacementRecord {
  return { date: null, bands: { listening: null, reading: null, writing: null, speaking: null }, languageBand: null };
}

/** The latest placement result, or `null` when no test has been taken. */
export function takenPlacement(record: PlacementRecord | null | undefined): Placement | null {
  return record && typeof record.date === 'string' && record.date ? (record as Placement) : null;
}

export interface Profile {
  name: string;
  module: Module;
  targetBand: number;
  currentBand: number | null;
  /** Test day as `YYYY-MM-DD`, or `null` when not booked yet. */
  testDate: string | null;
  dailyGoalMin: number;
  onboarded: boolean;
  /** Day the profile was created, `YYYY-MM-DD`. */
  createdAt: string;
  /** Index of the chosen avatar. */
  avatar: number;
  /** The latest placement test (`date: null` until one is taken; patch with `emptyPlacement()` to clear it). */
  placement: PlacementRecord;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  sound: boolean;
  motion: 'system' | 'full' | 'reduce';
  fontScale: 1 | 1.1 | 1.2;
  /** Speech rate, 0.7 to 1.2. */
  ttsRate: number;
  ttsAccent: 'auto' | Accent;
  hints: boolean;
}

export interface ProfileData {
  profile: Profile;
  settings: Settings;
}

export interface ProfileState extends ProfileData {
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
}

export const DAILY_GOAL_OPTIONS = [10, 20, 30, 45, 60] as const;

/** Allowed speech rates (ARCHITECTURE.md): use these as the Settings slider's min and max. */
export const TTS_RATE_MIN = 0.7;
export const TTS_RATE_MAX = 1.2;

const ACCENTS = ['british', 'australian', 'american', 'canadian', 'new-zealand', 'irish'] as const satisfies readonly Accent[];
const FONT_SCALES = [1, 1.1, 1.2] as const;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback);

/** Apply a patch, ignoring keys that are explicitly `undefined` so they cannot blank a field. */
function patched<T extends object>(base: T, patch: Partial<T>): T {
  const out = { ...base };
  for (const key of Object.keys(patch) as (keyof T)[]) {
    const value = patch[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export function initialProfile(): ProfileData {
  return {
    profile: { name: '', module: 'academic', targetBand: 7, currentBand: null, testDate: null, dailyGoalMin: 10, onboarded: false, createdAt: dayKey(), avatar: 0, placement: emptyPlacement() },
    settings: { theme: 'system', sound: true, motion: 'system', fontScale: 1, ttsRate: 1, ttsAccent: 'auto', hints: true },
  };
}

/** A `YYYY-MM-DD` key from a day key or any date string (`2027-01-15T00:00:00Z`), or `null`. */
function cleanDay(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  if (isDayKey(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : dayKey(parsed);
}

const placementBand = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? clamp(roundHalf(value), 1, 9) : null);

/** A saved placement with every band in range; empty when it is malformed, undated or measured nothing at all. */
export function cleanPlacement(value: unknown): PlacementRecord {
  if (typeof value !== 'object' || value === null) return emptyPlacement();
  const v = value as { date?: unknown; bands?: unknown; languageBand?: unknown };
  const date = cleanDay(v.date);
  if (!date) return emptyPlacement();
  const raw = (typeof v.bands === 'object' && v.bands !== null ? v.bands : {}) as Record<string, unknown>;
  const bands = Object.fromEntries(PLACEMENT_SKILLS.map((skill) => [skill, placementBand(raw[skill])])) as Record<PlacementSkill, number | null>;
  const languageBand = placementBand(v.languageBand);
  if (languageBand === null && PLACEMENT_SKILLS.every((skill) => bands[skill] === null)) return emptyPlacement();
  return { date, bands, languageBand };
}

const NAME_MAX = 40;

/**
 * Tidy a name. `live` is for updates made while the learner types into a field bound to the store: a trailing
 * space has to survive there, or "Sam Lee" could never be typed. Saved and imported names are fully trimmed.
 */
function cleanName(value: unknown, live: boolean): string {
  if (typeof value !== 'string') return '';
  const name = live ? value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ') : value.trim().replace(/\s+/g, ' ');
  return name.slice(0, NAME_MAX);
}

/**
 * Bring every field into its valid range, so screens never have to defend against odd saved values.
 * `live` keeps a trailing space in the name (see `cleanName`); every other rule is the same.
 */
export function cleanProfile<T extends ProfileData>(state: T, live = false): T {
  const p = state.profile;
  const s = state.settings;
  const scale = FONT_SCALES.reduce<(typeof FONT_SCALES)[number]>((best, option) => (Math.abs(option - s.fontScale) < Math.abs(best - s.fontScale) ? option : best), 1);
  return {
    ...state,
    profile: {
      name: cleanName(p.name, live),
      module: oneOf(p.module, ['academic', 'general'], 'academic'),
      targetBand: Number.isFinite(p.targetBand) ? clamp(roundHalf(p.targetBand), 1, 9) : 7,
      currentBand: typeof p.currentBand === 'number' && Number.isFinite(p.currentBand) ? clamp(roundHalf(p.currentBand), 0, 9) : null,
      testDate: cleanDay(p.testDate),
      dailyGoalMin: clamp(Math.round(p.dailyGoalMin) || 10, 1, 240),
      onboarded: p.onboarded === true,
      createdAt: cleanDay(p.createdAt) ?? dayKey(),
      avatar: Math.max(0, Math.floor(p.avatar) || 0),
      placement: cleanPlacement(p.placement),
    },
    settings: {
      theme: oneOf(s.theme, ['system', 'light', 'dark'], 'system'),
      sound: s.sound !== false,
      motion: oneOf(s.motion, ['system', 'full', 'reduce'], 'system'),
      fontScale: scale,
      ttsRate: Math.round(clamp(s.ttsRate || 1, TTS_RATE_MIN, TTS_RATE_MAX) * 100) / 100,
      ttsAccent: oneOf(s.ttsAccent, ['auto', ...ACCENTS], 'auto'),
      hints: s.hints !== false,
    },
  };
}

export const useProfile = createPersisted<ProfileState>(
  'c9.profile',
  (set) => ({
    ...initialProfile(),
    updateProfile: (patch) => set((state) => cleanProfile({ profile: patched(state.profile, patch), settings: state.settings }, true)),
    updateSettings: (patch) => set((state) => cleanProfile({ profile: state.profile, settings: patched(state.settings, patch) }, true)),
  }),
  { sanitize: (state) => cleanProfile(state) },
);
