/**
 * What the learner has done: attempts, best scores, items completed, bookmarks, the mistakes log, drafts and
 * half-finished sets. Persisted under `c9.progress`.
 *
 *   const attempt = useProgress.getState().recordAttempt({ kind: 'reading', refId: 'ac-t01-p1', title, seconds, correct, total });
 *
 * Keys are `${kind}/${refId}` everywhere (`reading/ac-t01-p1`, `grammar/present-perfect`, `guide/overview-format`).
 * `pct` values are fractions from 0 to 1.
 */
import { dayKey } from '@/lib/dates';
import { isActivityKind, isFlashcardSession, xpFor, XP_RULES, type ActivityKind, type Module } from '@/lib/gamification';
import { uid } from '@/lib/random';
import { bandTable, overallBand, rawToBand, roundHalf, writingBand, type BandKind } from '@/lib/scoring';
import { createPersisted, isPlainObject, mapDict, num } from '@/lib/storage';
import { catalogueItem, itemTitle } from './catalogue';
import { useGame } from './game';
import { useProfile } from './profile';

export type { ActivityKind };

export interface Attempt {
  id: string;
  kind: ActivityKind;
  refId: string;
  title: string;
  /** When it was finished (ms). */
  at: number;
  /** Time spent, in seconds. */
  seconds: number;
  correct?: number;
  total?: number;
  /** Self-assessed or computed band (writing, speaking, mock tests). */
  band?: number;
  xp: number;
  mode?: string;
  detail?: Record<string, unknown>;
}

export type AttemptInput = Omit<Attempt, 'id' | 'at' | 'xp'> & { xp?: number };

export interface MistakeEntry {
  key: string;
  kind: ActivityKind;
  refId: string;
  title: string;
  tag?: string;
  prompt: string;
  given: string;
  expected: string;
  explanation: string;
  at: number;
  resolved: boolean;
}

export interface BestEntry {
  /** Best score so far, 0..1. Band-only attempts store band / 9; unscored attempts store 1 (completed). */
  pct: number;
  /** When the item was last attempted (ms). */
  at: number;
  /** How many times it has been attempted. */
  count: number;
}

export interface Draft {
  text: string;
  at: number;
}

export interface InProgress {
  answers: Record<number, string>;
  /** Seconds already spent. */
  elapsed: number;
  at: number;
}

export interface ProgressData {
  /** Newest first, capped at 600. */
  attempts: Attempt[];
  best: Record<string, BestEntry>;
  /** Key -> when it was first completed (lessons read, articles, sets finished). */
  done: Record<string, number>;
  bookmarks: Record<string, number>;
  mistakes: MistakeEntry[];
  drafts: Record<string, Draft>;
  inProgress: Record<string, InProgress>;
}

export interface ProgressState extends ProgressData {
  /** Save a finished activity. Awards XP, updates best scores, streak, goal, quests and badges, fires celebrations. */
  recordAttempt: (a: AttemptInput) => Attempt;
  /** Mark a read-only item (article, lesson, model answer) as done. The first time earns a little XP. */
  markDone: (key: string) => void;
  toggleBookmark: (key: string) => void;
  addMistakes: (list: Omit<MistakeEntry, 'at' | 'resolved'>[]) => void;
  resolveMistake: (key: string) => void;
  /** Save work in progress; an empty text removes the draft. */
  saveDraft: (key: string, text: string) => void;
  saveInProgress: (key: string, state: { answers: Record<number, string>; elapsed: number }) => void;
  clearInProgress: (key: string) => void;
}

export const ATTEMPT_CAP = 600;
const MISTAKE_CAP = 400;
const DRAFT_CAP = 40;
const IN_PROGRESS_CAP = 20;
/** Older attempts keep their scores but lose `detail` (mock tests keep it), so storage stays well under quota. */
const DETAIL_KEEP = 80;
const DRAFT_MAX_CHARS = 30_000;
/** A second identical call this soon after the first is a double-fired effect (React StrictMode), not a new attempt. */
const DEDUPE_MS = 2000;

export function initialProgress(): ProgressData {
  return { attempts: [], best: {}, done: {}, bookmarks: {}, mistakes: [], drafts: {}, inProgress: {} };
}

const timestamps = (value: unknown) => mapDict(value, (entry) => (typeof entry === 'number' && Number.isFinite(entry) ? entry : undefined));
const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const optionalNumber = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

function cleanAttempt(entry: unknown): Attempt | undefined {
  if (!isPlainObject(entry) || !isActivityKind(entry.kind) || typeof entry.refId !== 'string') return undefined;
  const attempt: Attempt = { id: str(entry.id) || uid('a'), kind: entry.kind, refId: entry.refId, title: str(entry.title), at: num(entry.at), seconds: Math.max(0, num(entry.seconds)), xp: Math.max(0, num(entry.xp)) };
  const correct = optionalNumber(entry.correct);
  const total = optionalNumber(entry.total);
  const band = optionalNumber(entry.band);
  if (correct !== undefined) attempt.correct = correct;
  if (total !== undefined) attempt.total = total;
  if (band !== undefined) attempt.band = band;
  if (typeof entry.mode === 'string') attempt.mode = entry.mode;
  if (isPlainObject(entry.detail)) attempt.detail = entry.detail;
  return attempt;
}

function cleanMistake(entry: unknown): MistakeEntry | undefined {
  if (!isPlainObject(entry) || typeof entry.key !== 'string' || !isActivityKind(entry.kind)) return undefined;
  const mistake: MistakeEntry = {
    key: entry.key, kind: entry.kind, refId: str(entry.refId), title: str(entry.title), prompt: str(entry.prompt), given: str(entry.given),
    expected: str(entry.expected), explanation: str(entry.explanation), at: num(entry.at), resolved: entry.resolved === true,
  };
  if (typeof entry.tag === 'string') mistake.tag = entry.tag;
  return mistake;
}

const newestFirst = (a: { at: number }, b: { at: number }) => b.at - a.at;

/** An attempt past the newest `DETAIL_KEEP` keeps its scores but not its `detail` (mock tests keep everything). */
function slimOld(a: Attempt, index: number): Attempt {
  if (index < DETAIL_KEEP || a.detail === undefined || a.kind === 'mock') return a;
  const { detail: _dropped, ...slim } = a;
  return slim;
}

/**
 * Records that are no longer practice. Older versions saved the onboarding level check as a grammar attempt
 * (`grammar/level-check`): it ticked the "Take a grammar lesson" path step, added a History row to a lesson that does
 * not exist and could be offered as a retry. The placement result now lives in the profile, so these are dropped
 * whenever progress is loaded or imported.
 */
export const RETIRED_KEYS: readonly string[] = ['grammar/level-check'];

const isRetiredKey = (key: string) => RETIRED_KEYS.includes(key);

function withoutRetired<V>(dict: Record<string, V>): Record<string, V> {
  if (!RETIRED_KEYS.some((key) => key in dict)) return dict;
  return Object.fromEntries(Object.entries(dict).filter(([key]) => !isRetiredKey(key)));
}

/**
 * Drop malformed records from saved or imported progress. Attempts are put back newest first, because the estimates,
 * "recent" lists and the double-call check all read the front of the list.
 */
export function cleanProgress<T extends ProgressData>(state: T): T {
  return {
    ...state,
    attempts: state.attempts.map(cleanAttempt).filter((a): a is Attempt => a !== undefined && !isRetiredKey(attemptKey(a))).sort(newestFirst).slice(0, ATTEMPT_CAP).map(slimOld),
    best: withoutRetired(mapDict<BestEntry>(state.best, (entry) => (isPlainObject(entry) ? { pct: Math.min(1, Math.max(0, num(entry.pct))), at: num(entry.at), count: Math.max(1, Math.floor(num(entry.count, 1))) } : undefined))),
    done: withoutRetired(timestamps(state.done)),
    bookmarks: timestamps(state.bookmarks),
    mistakes: state.mistakes.map(cleanMistake).filter((m): m is MistakeEntry => m !== undefined && !isRetiredKey(attemptKey(m))).sort(newestFirst).slice(0, MISTAKE_CAP),
    drafts: mapDict<Draft>(state.drafts, (entry) => (isPlainObject(entry) && typeof entry.text === 'string' ? { text: entry.text, at: num(entry.at) } : undefined)),
    inProgress: withoutRetired(
      mapDict<InProgress>(state.inProgress, (entry) =>
        isPlainObject(entry) && isPlainObject(entry.answers)
          ? { answers: mapDict(entry.answers, (v) => (typeof v === 'string' ? v : undefined)) as Record<number, string>, elapsed: Math.max(0, num(entry.elapsed)), at: num(entry.at) }
          : undefined,
      ),
    ),
  };
}

/* ------------------------------------------------------------------ helpers */

export function attemptKey(a: { kind: ActivityKind; refId: string }): string {
  return `${a.kind}/${a.refId}`;
}

/** Split a `${kind}/${refId}` key. `kind` is `null` when the prefix is not an activity kind. */
export function splitKey(key: string): { kind: ActivityKind | null; refId: string } {
  const slash = key.indexOf('/');
  const head = slash < 0 ? key : key.slice(0, slash);
  return isActivityKind(head) ? { kind: head, refId: slash < 0 ? '' : key.slice(slash + 1) } : { kind: null, refId: key };
}

/** Score of an attempt as 0..1, or `null` when it was not marked. */
export function attemptPct(a: Pick<Attempt, 'correct' | 'total'>): number | null {
  if (typeof a.total !== 'number' || !(a.total > 0) || typeof a.correct !== 'number') return null;
  return Math.min(1, Math.max(0, a.correct / a.total));
}

function bestPct(a: Pick<Attempt, 'correct' | 'total' | 'band'>): number {
  const pct = attemptPct(a);
  if (pct !== null) return pct;
  return typeof a.band === 'number' && Number.isFinite(a.band) ? Math.min(1, Math.max(0, a.band / 9)) : 1;
}

function sameAttempt(a: Attempt, b: AttemptInput): boolean {
  return a.kind === b.kind && a.refId === b.refId && a.mode === b.mode && a.correct === b.correct && a.total === b.total && a.band === b.band && a.seconds === Math.max(0, Math.round(num(b.seconds)));
}

/** Newest entries win when a dictionary outgrows its cap. */
function capNewest<V extends { at: number }>(dict: Record<string, V>, cap: number): Record<string, V> {
  const entries = Object.entries(dict);
  if (entries.length <= cap) return dict;
  return Object.fromEntries(entries.sort((a, b) => b[1].at - a[1].at).slice(0, cap));
}

function omit<V>(dict: Record<string, V>, key: string): Record<string, V> {
  if (!(key in dict)) return dict;
  const { [key]: _removed, ...rest } = dict;
  return rest;
}

/* ------------------------------------------------------------------ the store */

export const useProgress = createPersisted<ProgressState>(
  'c9.progress',
  (set, get) => ({
    ...initialProgress(),

    recordAttempt: (input) => {
      const now = Date.now();
      const state = get();
      const latest = state.attempts[0];
      if (latest && now - latest.at < DEDUPE_MS && sameAttempt(latest, input)) return latest;

      const { xp: givenXp, ...rest } = input;
      const base = { ...rest, title: rest.title || itemTitle(rest.kind, rest.refId), seconds: Math.max(0, Math.round(num(rest.seconds))) };
      const xp = typeof givenXp === 'number' && Number.isFinite(givenXp) && givenXp >= 0 ? Math.round(givenXp) : xpFor(base);
      const attempt: Attempt = { ...base, id: uid('a'), at: now, xp };
      const key = attemptKey(attempt);
      const previous = state.best[key];
      const first = previous === undefined && state.done[key] === undefined;

      const attempts = [attempt, ...state.attempts].slice(0, ATTEMPT_CAP);
      const aging = attempts[DETAIL_KEEP];
      if (aging) attempts[DETAIL_KEEP] = slimOld(aging, DETAIL_KEEP);
      set({
        attempts,
        best: { ...state.best, [key]: { pct: Math.max(previous?.pct ?? 0, bestPct(attempt)), at: now, count: (previous?.count ?? 0) + 1 } },
        done: state.done[key] === undefined ? { ...state.done, [key]: now } : state.done,
        inProgress: omit(state.inProgress, key),
      });

      const module = useProfile.getState().profile.module;
      useGame.getState().addXp(xp, { seconds: attempt.seconds, kind: attempt.kind, attempt: { ...attempt, first }, band: badgeBand(attempts, module), at: now });
      return attempt;
    },

    markDone: (key) => {
      if (!key || get().done[key] !== undefined) return;
      const now = Date.now();
      set((state) => ({ done: { ...state.done, [key]: now } }));
      const { kind } = splitKey(key);
      if (kind) useGame.getState().track({ [`${kind}.read`]: 1, [`${kind}.unique`]: 1 }, { practice: true, xp: XP_RULES.read, kind, at: now });
    },

    toggleBookmark: (key) => set((state) => ({ bookmarks: key in state.bookmarks ? omit(state.bookmarks, key) : { ...state.bookmarks, [key]: Date.now() } })),

    addMistakes: (list) => {
      if (list.length === 0) return;
      const now = Date.now();
      set((state) => {
        const incoming = new Map(list.map((m) => [m.key, { ...m, at: now, resolved: false }]));
        const kept = state.mistakes.filter((m) => !incoming.has(m.key));
        return { mistakes: [...incoming.values(), ...kept].slice(0, MISTAKE_CAP) };
      });
    },

    resolveMistake: (key) => set((state) => ({ mistakes: state.mistakes.map((m) => (m.key === key && !m.resolved ? { ...m, resolved: true } : m)) })),

    saveDraft: (key, text) =>
      set((state) => {
        if (text.trim() === '') return { drafts: omit(state.drafts, key) };
        return { drafts: capNewest({ ...state.drafts, [key]: { text: text.slice(0, DRAFT_MAX_CHARS), at: Date.now() } }, DRAFT_CAP) };
      }),

    saveInProgress: (key, value) =>
      set((state) => ({ inProgress: capNewest({ ...state.inProgress, [key]: { answers: { ...value.answers }, elapsed: Math.max(0, num(value.elapsed)), at: Date.now() } }, IN_PROGRESS_CAP) })),

    clearInProgress: (key) => set((state) => ({ inProgress: omit(state.inProgress, key) })),
  }),
  { sanitize: cleanProgress },
);

/* ------------------------------------------------------------------ pure selectors */

export interface SkillStat {
  attempts: number;
  minutes: number;
  /** Mean score of the marked attempts, 0..1. */
  avgPct: number | null;
  lastAt: number | null;
}

const KINDS: readonly ActivityKind[] = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'game', 'guide'];

/** Totals per activity kind: how often, how long, how well, and when last. */
export function skillStats(attempts: readonly Attempt[]): Record<ActivityKind, SkillStat> {
  const acc = Object.fromEntries(KINDS.map((kind) => [kind, { attempts: 0, seconds: 0, pctSum: 0, pctCount: 0, lastAt: null as number | null }])) as Record<
    ActivityKind,
    { attempts: number; seconds: number; pctSum: number; pctCount: number; lastAt: number | null }
  >;
  for (const a of attempts) {
    const row = acc[a.kind];
    if (!row) continue;
    row.attempts += 1;
    row.seconds += Math.max(0, num(a.seconds));
    const pct = attemptPct(a);
    if (pct !== null) {
      row.pctSum += pct;
      row.pctCount += 1;
    }
    if (row.lastAt === null || a.at > row.lastAt) row.lastAt = a.at;
  }
  return Object.fromEntries(
    KINDS.map((kind) => {
      const row = acc[kind];
      return [kind, { attempts: row.attempts, minutes: Math.round(row.seconds / 60), avgPct: row.pctCount > 0 ? row.pctSum / row.pctCount : null, lastAt: row.lastAt }];
    }),
  ) as Record<ActivityKind, SkillStat>;
}

export type Skill = 'listening' | 'reading' | 'writing' | 'speaking';

export interface BandEstimates {
  listening: number | null;
  reading: number | null;
  writing: number | null;
  speaking: number | null;
  overall: number | null;
  /**
   * Skills whose band comes from the placement test because there is no practice for them yet: a lower-confidence
   * source, so say "from your placement test" next to these. Absent when every band comes from practice.
   */
  fromPlacement?: Skill[];
}

/** Placement bands per skill (`profile.placement.bands`); `null` = that part was skipped. */
export type PlacementBands = Partial<Record<Skill, number | null>>;

/** How many recent marked sets feed a Listening or Reading estimate. */
const SCORE_SAMPLE = 5;
/** How many recent self-assessments feed a Writing or Speaking estimate. */
const BAND_SAMPLE = 3;
const SKILLS: readonly Skill[] = ['listening', 'reading', 'writing', 'speaking'];

const isSkill = (value: unknown): value is Skill => typeof value === 'string' && (SKILLS as readonly string[]).includes(value);

/** A mock test attempt may carry `detail.bands = { listening, reading, writing, speaking }`. */
function mockBand(a: Attempt, skill: Skill): number | null {
  if (a.kind !== 'mock' || !isPlainObject(a.detail) || !isPlainObject(a.detail.bands)) return null;
  const band = a.detail.bands[skill];
  return typeof band === 'number' && Number.isFinite(band) && band > 0 ? band : null;
}

/** Does this attempt say something about `skill`? Skill practice does, and so does a mock section in that skill. */
function counts(a: Attempt, skill: Skill): boolean {
  return a.kind === skill || (a.kind === 'mock' && a.mode === skill);
}

function readingKind(module: Module): BandKind {
  return module === 'general' ? 'readingGeneral' : 'readingAcademic';
}

/** Raw-score estimate: the recent sets are pooled (all correct answers over all questions), then converted. */
function scoreEstimate(attempts: readonly Attempt[], skill: 'listening' | 'reading', module: Module): number | null {
  const kind: BandKind = skill === 'listening' ? 'listening' : readingKind(module);
  let correct = 0;
  let total = 0;
  let used = 0;
  for (const a of attempts) {
    if (used >= SCORE_SAMPLE) break;
    const band = mockBand(a, skill);
    if (band !== null) {
      // A mock test already converted its raw score: put it back on the /40 scale so it pools with the rest.
      const row = bandTable(kind).find((r) => r.band <= band);
      correct += row ? row.min : 0;
      total += 40;
      used += 1;
    } else if (counts(a, skill) && attemptPct(a) !== null) {
      correct += a.correct ?? 0;
      total += a.total ?? 0;
      used += 1;
    }
  }
  return total > 0 ? rawToBand(kind, correct, total) : null;
}

const mean = (values: number[]): number | null => (values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null);

const TASK2_HINT = /task-?2|essay|(^|[\s/])t2-/;
const TASK1_HINT = /task-?1|letter|report|(^|[\s/])(t1|lt)-/;

/** Which Writing task an attempt was: its `mode` first, then the content bank, then the shape of its id. */
export function writingTask(a: Pick<Attempt, 'refId' | 'mode'>): 1 | 2 | null {
  const mode = (a.mode ?? '').toLowerCase();
  if (TASK2_HINT.test(mode)) return 2;
  if (TASK1_HINT.test(mode)) return 1;
  const section = catalogueItem('writing', a.refId)?.section;
  if (section === 'task2') return 2;
  if (section === 'task1' || section === 'letter') return 1;
  const id = a.refId.toLowerCase();
  if (TASK2_HINT.test(id)) return 2;
  if (TASK1_HINT.test(id)) return 1;
  return null;
}

/** Self-assessed estimate: the mean of the latest bands. For Writing, Task 2 counts double when both tasks exist. */
function bandEstimate(attempts: readonly Attempt[], skill: 'writing' | 'speaking'): number | null {
  const all: number[] = [];
  const task1: number[] = [];
  const task2: number[] = [];
  for (const a of attempts) {
    const whole = mockBand(a, skill);
    if (whole !== null) {
      if (all.length < BAND_SAMPLE) all.push(whole);
      continue;
    }
    if (!counts(a, skill) || typeof a.band !== 'number' || !Number.isFinite(a.band) || a.band <= 0) continue;
    if (all.length < BAND_SAMPLE) all.push(a.band);
    if (skill === 'writing') {
      const task = writingTask(a);
      if (task === 1 && task1.length < BAND_SAMPLE) task1.push(a.band);
      if (task === 2 && task2.length < BAND_SAMPLE) task2.push(a.band);
    }
  }
  const m1 = mean(task1);
  const m2 = mean(task2);
  if (skill === 'writing' && m1 !== null && m2 !== null) return writingBand(m1, m2);
  const m = mean(all);
  return m === null ? null : Math.min(9, Math.max(0, roundHalf(m)));
}

const placementValue = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(9, roundHalf(value)) : null);

/**
 * Estimated bands from recent practice. Listening and Reading come from the last few marked sets, Writing and
 * Speaking from the learner's self-assessments (`band` on the attempt), and the overall band appears once all
 * four exist. These are estimates: say so wherever they are shown.
 *
 * `placement` (the profile's placement bands) fills a skill that has no practice data yet; those skills are listed in
 * `fromPlacement`. Any real practice result for a skill replaces its placement band.
 */
export function estimateBands(attempts: readonly Attempt[], module: Module, placement?: PlacementBands | null): BandEstimates {
  const practice: Record<Skill, number | null> = {
    listening: scoreEstimate(attempts, 'listening', module),
    reading: scoreEstimate(attempts, 'reading', module),
    writing: bandEstimate(attempts, 'writing'),
    speaking: bandEstimate(attempts, 'speaking'),
  };
  const fromPlacement: Skill[] = [];
  const bands = { ...practice };
  for (const skill of SKILLS) {
    if (bands[skill] !== null) continue;
    const seeded = placementValue(placement?.[skill]);
    if (seeded === null) continue;
    bands[skill] = seeded;
    fromPlacement.push(skill);
  }
  const { listening, reading, writing, speaking } = bands;
  const overall = listening !== null && reading !== null && writing !== null && speaking !== null ? overallBand(listening, reading, writing, speaking) : null;
  return fromPlacement.length > 0 ? { listening, reading, writing, speaking, overall, fromPlacement } : { listening, reading, writing, speaking, overall };
}

/**
 * The band the "Band 7 Club" style badges look at: the overall estimate when there is one, otherwise the better of
 * Listening and Reading once that skill has at least three marked sets (one lucky short set should not count).
 */
export function badgeBand(attempts: readonly Attempt[], module: Module): number | null {
  const bands = estimateBands(attempts, module);
  if (bands.overall !== null) return bands.overall;
  const solid = (skill: 'listening' | 'reading') => (attempts.filter((a) => counts(a, skill) && attemptPct(a) !== null).length >= 3 ? bands[skill] : null);
  const candidates = [solid('listening'), solid('reading')].filter((b): b is number => b !== null);
  return candidates.length > 0 ? Math.max(...candidates) : null;
}

export interface BandPoint {
  at: number;
  band: number;
  title: string;
}

/** Band per attempt for one skill, oldest first: the data behind a trend chart. */
export function bandTrend(attempts: readonly Attempt[], skill: Skill, module: Module): BandPoint[] {
  const points: BandPoint[] = [];
  for (const a of attempts) {
    const whole = mockBand(a, skill);
    if (whole !== null) {
      points.push({ at: a.at, band: whole, title: a.title });
    } else if (!counts(a, skill)) {
      continue;
    } else if (skill === 'listening' || skill === 'reading') {
      if (attemptPct(a) !== null) points.push({ at: a.at, band: rawToBand(skill === 'listening' ? 'listening' : readingKind(module), a.correct ?? 0, a.total ?? 0), title: a.title });
    } else if (typeof a.band === 'number' && Number.isFinite(a.band) && a.band > 0) {
      points.push({ at: a.at, band: a.band, title: a.title });
    }
  }
  return points.reverse();
}

/** The latest attempts, newest first, optionally for one kind. */
export function recentAttempts(attempts: readonly Attempt[], limit = 5, kind?: ActivityKind): Attempt[] {
  const list = kind ? attempts.filter((a) => a.kind === kind) : attempts;
  return list.slice(0, Math.max(0, limit));
}

/** Attempts finished on a given local day (today by default), newest first. */
export function todaysAttempts(attempts: readonly Attempt[], day: string = dayKey()): Attempt[] {
  return attempts.filter((a) => dayKey(a.at) === day);
}

/** Screens that sit directly under a section (`/speaking/simulator`, `/vocabulary/review`, `/guide/faq` ...). */
const SUB_ROUTES: Partial<Record<ActivityKind, readonly string[]>> = {
  writing: ['samples'],
  speaking: ['pronunciation', 'simulator'],
  vocabulary: ['review', 'confused', 'spelling', 'paraphrase'],
  grammar: ['mistakes'],
  guide: ['faq', 'myths'],
};

/** Id shapes used by the content bank, for items the generated manifest does not list yet. */
const ID_SHAPES: readonly { kind: ActivityKind; test: RegExp; route: (id: string) => string }[] = [
  { kind: 'writing', test: /^t1-/, route: (id) => `/writing/task1/${id}` },
  { kind: 'writing', test: /^t2-/, route: (id) => `/writing/task2/${id}` },
  { kind: 'writing', test: /^lt-/, route: (id) => `/writing/letter/${id}` },
  { kind: 'writing', test: /^bs-/, route: (id) => `/writing/samples/${id}` },
  { kind: 'speaking', test: /^p1-/, route: (id) => `/speaking/part1/${id}` },
  { kind: 'speaking', test: /^cc-/, route: (id) => `/speaking/cue/${id}` },
];

/**
 * Route for an item, following the route table in ARCHITECTURE.md. Ids written with their sub-route
 * (`task2/<id>`, `cue/<id>`, `deck/<id>`) are used as they are; plain ids are looked up in the content bank, so
 * `routeFor('writing', 't2-education-1')` is `/writing/task2/t2-education-1`. Unknown items go to their section.
 */
export function routeFor(kind: ActivityKind | null, refId: string): string {
  if (!kind) return '/';
  const starts = (...heads: string[]) => heads.some((head) => refId.startsWith(`${head}/`));
  if (SUB_ROUTES[kind]?.includes(refId)) return `/${kind}/${refId}`;
  switch (kind) {
    case 'listening':
    case 'reading':
    case 'grammar':
    case 'mock':
      return refId ? `/${kind}/${refId}` : `/${kind}`;
    case 'game':
      return refId ? `/games/${refId}` : '/games';
    case 'writing':
      if (starts('task1', 'task2', 'letter', 'samples')) return `/writing/${refId}`;
      break;
    case 'speaking':
      if (starts('part1', 'cue')) return `/speaking/${refId}`;
      break;
    case 'vocabulary':
      if (starts('deck', 'learn', 'quiz')) return `/vocabulary/${refId}`;
      break;
    case 'guide':
      if (!refId) return '/guide';
      break;
  }
  const item = catalogueItem(kind, refId);
  if (item) return item.route;
  const shape = ID_SHAPES.find((s) => s.kind === kind && s.test.test(refId));
  if (shape) return shape.route(refId);
  return kind === 'guide' ? `/guide/article/${refId}` : `/${kind}`;
}

export interface ContinueSuggestion {
  key: string;
  kind: ActivityKind | null;
  refId: string;
  /** Title from an earlier attempt or the content bank; '' only for an item the bank does not list. */
  title: string;
  route: string;
  /** resume: a half-finished set. draft: unfinished writing. retry: a set scored under 60%. */
  reason: 'resume' | 'draft' | 'retry';
  /** Short line to show under the title, e.g. "7 answered" or "Best 45%". */
  note: string;
  at: number;
}

const RETRY_BELOW = 0.6;
const RETRY_KINDS: readonly ActivityKind[] = ['listening', 'reading', 'grammar', 'vocabulary'];

/**
 * What to offer under "Continue" on the dashboard: half-finished sets first, then drafts, then sets worth another
 * go, newest first within each group.
 */
export function continueSuggestions(data: Pick<ProgressData, 'attempts' | 'best' | 'drafts' | 'inProgress'>, limit = 4): ContinueSuggestion[] {
  const titles = new Map<string, string>();
  // Keys whose only recorded attempts are self-rated flashcard runs: "3 of 10 known" is not a score to retry.
  const marked = new Set<string>();
  const selfRated = new Set<string>();
  for (const a of data.attempts) {
    const key = attemptKey(a);
    if (!titles.has(key)) titles.set(key, a.title);
    if (isFlashcardSession(a)) selfRated.add(key);
    else marked.add(key);
  }
  const make = (key: string, reason: ContinueSuggestion['reason'], note: string, at: number): ContinueSuggestion => {
    const { kind, refId } = splitKey(key);
    return { key, kind, refId, title: titles.get(key) || itemTitle(kind, refId), route: routeFor(kind, refId), reason, note, at };
  };
  const byNewest = (a: ContinueSuggestion, b: ContinueSuggestion) => b.at - a.at;

  const resume = Object.entries(data.inProgress)
    .map(([key, value]) => make(key, 'resume', `${Object.values(value.answers).filter((v) => v !== '').length} answered`, value.at))
    .sort(byNewest);
  const drafts = Object.entries(data.drafts)
    .filter(([, draft]) => draft.text.trim() !== '')
    .map(([key, draft]) => make(key, 'draft', `${draft.text.trim().split(/\s+/).length} words so far`, draft.at))
    .sort(byNewest);
  const retry = Object.entries(data.best)
    .filter(([key, best]) => best.pct < RETRY_BELOW && RETRY_KINDS.includes(splitKey(key).kind as ActivityKind) && !(selfRated.has(key) && !marked.has(key)))
    .map(([key, best]) => make(key, 'retry', `Best ${Math.round(best.pct * 100)}%`, best.at))
    .sort(byNewest);

  const seen = new Set<string>();
  const out: ContinueSuggestion[] = [];
  for (const suggestion of [...resume, ...drafts, ...retry]) {
    if (seen.has(suggestion.key)) continue;
    seen.add(suggestion.key);
    out.push(suggestion);
    if (out.length >= limit) break;
  }
  return out;
}

/** One attempt by id (for `/mock/result/:attemptId` and history details). */
export function findAttempt(attempts: readonly Attempt[], id: string): Attempt | undefined {
  return attempts.find((a) => a.id === id);
}

/* ------------------------------------------------------------------ mistakes and focus */

export interface MistakeSummary {
  total: number;
  open: number;
  resolved: number;
  /** Kinds that have mistakes, most open first. */
  byKind: { kind: ActivityKind; open: number; total: number }[];
  /** Question types or grammar points (`tag`), most open first: "your trickiest question types". */
  byTag: { tag: string; open: number; total: number }[];
}

/** Totals for the mistakes log, grouped by skill and by tag. */
export function mistakeSummary(mistakes: readonly MistakeEntry[]): MistakeSummary {
  const kinds = new Map<ActivityKind, { open: number; total: number }>();
  const tags = new Map<string, { open: number; total: number }>();
  let open = 0;
  for (const m of mistakes) {
    const isOpen = !m.resolved;
    if (isOpen) open += 1;
    const k = kinds.get(m.kind) ?? { open: 0, total: 0 };
    k.total += 1;
    if (isOpen) k.open += 1;
    kinds.set(m.kind, k);
    if (m.tag) {
      const t = tags.get(m.tag) ?? { open: 0, total: 0 };
      t.total += 1;
      if (isOpen) t.open += 1;
      tags.set(m.tag, t);
    }
  }
  const order = (a: { open: number; total: number }, b: { open: number; total: number }) => b.open - a.open || b.total - a.total;
  return {
    total: mistakes.length,
    open,
    resolved: mistakes.length - open,
    byKind: [...kinds].map(([kind, v]) => ({ kind, ...v })).sort(order),
    byTag: [...tags].map(([tag, v]) => ({ tag, ...v })).sort(order),
  };
}

export interface SkillGap {
  skill: Skill;
  band: number | null;
  /** Bands still to climb to the target (target - band, so 0.5 is half a band; 0 once reached); `null` without an estimate. */
  gap: number | null;
}

/** How far each skill is from the target band, furthest first; skills with no estimate yet come last. */
export function skillGaps(bands: BandEstimates, targetBand: number): SkillGap[] {
  const target = Number.isFinite(targetBand) ? targetBand : 7;
  return SKILLS.map((skill) => {
    const band = bands[skill];
    return { skill, band, gap: band === null ? null : Math.max(0, target - band) };
  }).sort((a, b) => (a.gap === null ? 1 : 0) - (b.gap === null ? 1 : 0) || (b.gap ?? 0) - (a.gap ?? 0) || (a.band ?? 0) - (b.band ?? 0));
}

/**
 * The one skill to suggest next: a skill with no estimate yet (so every skill gets measured), otherwise the one
 * furthest below the target, otherwise the lowest band.
 */
export function focusSkill(bands: BandEstimates, targetBand: number): Skill {
  const untried = SKILLS.find((skill) => bands[skill] === null);
  if (untried) return untried;
  return skillGaps(bands, targetBand)[0]?.skill ?? 'listening';
}
