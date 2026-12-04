/**
 * The placement test: five short parts (grammar and vocabulary, Reading, Listening, Writing, Speaking), about 15
 * minutes in all, every part optional. Reading and Listening are marked with the question engine and converted
 * with the usual raw-score tables; Writing and Speaking are honest self-ratings against a few band descriptors.
 * Everything here is pure, seeded and unit tested (see __tests__/placement.test.ts). Every band is an estimate.
 */
import type { ListeningEntry, QuestionGroup, ReadingEntry } from '@/content';
import { markSet, type Answers } from '@/engine/questions';
import { pick, type Seed } from '@/lib/random';
import { overallBand, rawToBand, roundHalf } from '@/lib/scoring';
import { PLACEMENT_SKILLS, type Module, type Placement, type PlacementSkill } from '@/store/profile';
import type { CheckScore } from './levelCheck';

export type { PlacementSkill };

/* ------------------------------------------------------------------ parts */

export const PLACEMENT_PARTS = ['language', 'reading', 'listening', 'writing', 'speaking'] as const;
export type PlacementPart = (typeof PLACEMENT_PARTS)[number];

export interface PartMeta {
  title: string;
  /** Rough minutes, for the intro list. */
  minutes: number;
  blurb: string;
}

export const PART_META: Record<PlacementPart, PartMeta> = {
  language: { title: 'Grammar and vocabulary', minutes: 3, blurb: '10 quick questions at mixed levels.' },
  reading: { title: 'Reading', minutes: 4, blurb: 'One short text with a handful of questions.' },
  listening: { title: 'Listening', minutes: 5, blurb: 'One short recording, read aloud by your phone, with its questions.' },
  writing: { title: 'Writing', minutes: 1, blurb: 'Read an essay question and rate how you would do. A self-estimate.' },
  speaking: { title: 'Speaking', minutes: 2, blurb: 'Answer one question aloud if you like, then rate yourself. A self-estimate.' },
};

export const TOTAL_MINUTES = PLACEMENT_PARTS.reduce((sum, part) => sum + PART_META[part].minutes, 0);

/** The part after `part`, or `null` after the last one. */
export function nextPart(part: PlacementPart): PlacementPart | null {
  return PLACEMENT_PARTS[PLACEMENT_PARTS.indexOf(part) + 1] ?? null;
}

/* ------------------------------------------------------------------ content */

/** How many of the shortest candidates the seeded pick chooses from (variety on a retake, still short). */
const SHORTLIST = 3;

/**
 * A short, mid-level reading text for the learner's test type: difficulty 2 first, then any difficulty, then any
 * module. Seeded among the few shortest, so a retake usually gets a different text.
 */
export function pickReadingEntry(entries: readonly ReadingEntry[], module: Module | null | undefined, seed: Seed): ReadingEntry | undefined {
  const usable = entries.filter((e) => e.questions > 0);
  const mine = usable.filter((e) => !module || e.module === module);
  const pools = [mine.filter((e) => e.difficulty === 2), mine, usable];
  const pool = pools.find((p) => p.length > 0) ?? [];
  return pick([...pool].sort((a, b) => a.words - b.words || a.id.localeCompare(b.id)).slice(0, SHORTLIST), seed);
}

/** A short listening part: parts 1 and 2 without a map first (quick to follow by ear), shortest recordings, seeded. */
export function pickListeningEntry(entries: readonly ListeningEntry[], seed: Seed): ListeningEntry | undefined {
  const usable = entries.filter((e) => e.questions > 0);
  const easy = usable.filter((e) => e.part <= 2 && !e.hasMap);
  const pool = easy.length > 0 ? easy : usable;
  return pick([...pool].sort((a, b) => a.seconds - b.seconds || a.id.localeCompare(b.id)).slice(0, SHORTLIST), seed);
}

/** The ideal size of the one reading question group the test uses. */
const GROUP_IDEAL = 6;
const GROUP_MIN = 4;
const GROUP_MAX = 8;

/**
 * One question group from a reading set, so the part stays short: a group of 4 to 8 questions as close to 6 as
 * possible (seeded among equals), otherwise the biggest group there is.
 */
export function pickReadingGroups(groups: readonly QuestionGroup[], seed: Seed): QuestionGroup[] {
  if (groups.length === 0) return [];
  const fitting = groups.filter((g) => g.items.length >= GROUP_MIN && g.items.length <= GROUP_MAX);
  if (fitting.length > 0) {
    const best = Math.min(...fitting.map((g) => Math.abs(g.items.length - GROUP_IDEAL)));
    const chosen = pick(fitting.filter((g) => Math.abs(g.items.length - GROUP_IDEAL) === best), seed);
    return chosen ? [chosen] : [];
  }
  const biggest = [...groups].sort((a, b) => b.items.length - a.items.length)[0];
  return biggest ? [biggest] : [];
}

/** Display offset that numbers a subset of a set's questions from 1 (QuestionSetView `offset`). */
export function numberingOffset(groups: readonly QuestionGroup[]): number {
  const first = Math.min(...groups.flatMap((g) => g.items.map((it) => it.n)));
  return Number.isFinite(first) ? 1 - first : 0;
}

/* ------------------------------------------------------------------ marking */

export interface SetScore {
  correct: number;
  total: number;
  /** Raw score scaled to /40 and converted: approximate. */
  band: number;
}

/** Mark the part's questions and convert the score with the Listening or Reading table (scaled to /40). */
export function scorePart(groups: readonly QuestionGroup[], answers: Answers, skill: 'listening' | 'reading', module: Module | null | undefined): SetScore | null {
  const result = markSet(groups, answers);
  if (result.total === 0) return null;
  const kind = skill === 'listening' ? 'listening' : module === 'general' ? 'readingGeneral' : 'readingAcademic';
  return { correct: result.correct, total: result.total, band: rawToBand(kind, result.correct, result.total) };
}

/* ------------------------------------------------------------------ self-ratings */

export type RatedSkill = 'writing' | 'speaking';

export interface RatingOption {
  band: number;
  text: string;
}

export interface RatingQuestion {
  id: string;
  label: string;
  options: readonly RatingOption[];
}

/** A few plain-English band descriptors per skill, from about band 4 to band 8, lowest first. */
export const RATING_QUESTIONS: Record<RatedSkill, readonly RatingQuestion[]> = {
  writing: [
    {
      id: 'ideas',
      label: 'Answering the question',
      options: [
        { band: 4, text: 'I would find it hard to write much about this.' },
        { band: 5, text: 'I could write something, but it might be short or drift away from the question.' },
        { band: 6, text: 'I could give my opinion with some reasons, though not every idea would be fully developed.' },
        { band: 7, text: 'I could answer every part with a clear position and well supported ideas.' },
        { band: 8, text: 'I could write a full, well argued essay with relevant examples and a clear position throughout.' },
      ],
    },
    {
      id: 'organisation',
      label: 'Organising ideas',
      options: [
        { band: 4, text: 'My writing is hard to follow and I rarely use paragraphs.' },
        { band: 5, text: 'I use paragraphs, but my ideas do not always connect.' },
        { band: 6, text: 'I group ideas into paragraphs and use linking words such as however and in addition.' },
        { band: 7, text: 'Each paragraph has a clear main idea and my linking feels natural.' },
        { band: 8, text: 'My essay flows logically from start to finish and the linking never feels forced.' },
      ],
    },
    {
      id: 'language',
      label: 'Vocabulary and grammar',
      options: [
        { band: 4, text: 'I use basic words and simple sentences, and mistakes often hide my meaning.' },
        { band: 5, text: 'I use everyday words. Mistakes are common, but my meaning is usually clear.' },
        { band: 6, text: 'I mix simple and complex sentences. I make mistakes, but they rarely confuse the reader.' },
        { band: 7, text: 'I use some less common words and varied sentences, with only occasional mistakes.' },
        { band: 8, text: 'I use a wide range of words and structures accurately, with very few slips.' },
      ],
    },
  ],
  speaking: [
    {
      id: 'fluency',
      label: 'Keeping going',
      options: [
        { band: 4, text: 'I pause a lot and often cannot continue.' },
        { band: 5, text: 'I can keep going on familiar topics, but I slow down and repeat myself.' },
        { band: 6, text: 'I can talk at length, with some hesitation while I look for words.' },
        { band: 7, text: 'I talk at length without much effort and link my ideas naturally.' },
        { band: 8, text: 'I speak fluently and only pause to think about ideas, not words.' },
      ],
    },
    {
      id: 'vocabulary',
      label: 'Vocabulary',
      options: [
        { band: 4, text: 'I only know enough words for very familiar topics.' },
        { band: 5, text: 'I can talk about everyday topics, but I often lack the right word.' },
        { band: 6, text: 'I have enough words to discuss most topics, and I can explain around a gap.' },
        { band: 7, text: 'I use some less common words and idioms, mostly correctly.' },
        { band: 8, text: 'I choose words precisely and use idioms naturally.' },
      ],
    },
    {
      id: 'accuracy',
      label: 'Grammar and pronunciation',
      options: [
        { band: 4, text: 'People often have trouble understanding me.' },
        { band: 5, text: 'I use simple sentences correctly; longer ones often have mistakes.' },
        { band: 6, text: 'I try complex sentences with some mistakes, and I am usually easy to understand.' },
        { band: 7, text: 'Most of my sentences are correct and I am easy to understand throughout.' },
        { band: 8, text: 'I rarely make mistakes and my pronunciation is clear and natural.' },
      ],
    },
  ],
};

/** The self-rated band: the mean of the chosen descriptors to the nearest half band, or `null` until all are answered. */
export function scoreRating(skill: RatedSkill, chosen: Readonly<Record<string, number | undefined>>): number | null {
  const questions = RATING_QUESTIONS[skill];
  const bands = questions.map((q) => chosen[q.id]);
  if (bands.some((b) => typeof b !== 'number' || !Number.isFinite(b))) return null;
  const mean = (bands as number[]).reduce((sum, b) => sum + b, 0) / bands.length;
  return Math.min(9, Math.max(1, roundHalf(mean)));
}

/* ------------------------------------------------------------------ outcome */

export interface PlacementOutcome {
  /** Per skill; `null` = skipped (or not reached), so unmeasured. */
  bands: Record<PlacementSkill, number | null>;
  /** The grammar and vocabulary questions, when taken. */
  language: CheckScore | null;
  /** Raw scores behind the Reading and Listening bands, for the result screen. */
  scores: Partial<Record<'reading' | 'listening', SetScore>>;
}

export function emptyOutcome(): PlacementOutcome {
  return { bands: { listening: null, reading: null, writing: null, speaking: null }, language: null, scores: {} };
}

export function measuredSkills(outcome: Pick<PlacementOutcome, 'bands'>): PlacementSkill[] {
  return PLACEMENT_SKILLS.filter((skill) => outcome.bands[skill] !== null);
}

/** True when nothing at all was measured (every part skipped). */
export function isEmptyOutcome(outcome: PlacementOutcome): boolean {
  return outcome.language === null && measuredSkills(outcome).length === 0;
}

/** The overall estimate, only when all four skills were measured (official rounding). */
export function overallEstimate(bands: Record<PlacementSkill, number | null>): number | null {
  const { listening, reading, writing, speaking } = bands;
  if (listening === null || reading === null || writing === null || speaking === null) return null;
  return overallBand(listening, reading, writing, speaking);
}

/**
 * The band to keep as the profile's single "current band": the overall estimate when all four skills were
 * measured, otherwise the mean of everything measured (skills and the grammar and vocabulary band), or `null`.
 */
export function suggestedBand(outcome: PlacementOutcome): number | null {
  const overall = overallEstimate(outcome.bands);
  if (overall !== null) return overall;
  const values = [...measuredSkills(outcome).map((skill) => outcome.bands[skill] as number), ...(outcome.language ? [outcome.language.band] : [])];
  if (values.length === 0) return null;
  return roundHalf(values.reduce((sum, v) => sum + v, 0) / values.length);
}

/** What the profile stores (`profile.placement`). */
export function toPlacement(outcome: PlacementOutcome, date: string): Placement {
  return { date, bands: { ...outcome.bands }, languageBand: outcome.language?.band ?? null };
}

/** Rebuild what the result card needs from a saved placement (no raw scores are kept). */
export function outcomeFromPlacement(placement: Placement): PlacementOutcome {
  const language = placement.languageBand === null ? null : { correct: 0, total: 0, band: placement.languageBand, range: [placement.languageBand, placement.languageBand] as [number, number] };
  return { bands: { ...placement.bands }, language, scores: {} };
}
