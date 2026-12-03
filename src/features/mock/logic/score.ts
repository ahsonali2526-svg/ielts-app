/**
 * Scoring a finished sitting. Listening and Reading are marked by the question engine and converted with the
 * module's table (`rawToBand`); Writing combines the two self-assessed tasks with Task 2 counting double
 * (`writingBand`); the overall band uses the official rounding (`overallBand`). Every band here is an estimate and
 * the screens say so.
 */
import type { QuestionGroup, QuestionType } from '@/content';
import { wordCount } from '@/content/text';
import { markSet, type Answers, type MarkResult, type TypeTally } from '@/engine/questions';
import { overallBand, rawToBand, roundHalf, writingBand, type BandKind } from '@/lib/scoring';
import type { Module } from '@/store';
import { SECTION_ORDER, isScope, isSectionId, type Scope, type SectionId } from './constants';
import type { MarkKey, MockState, SelfMark, TalkTake } from './machine';
import type { MockPlan } from './plan';

export interface ScoredSet {
  id: string;
  title: string;
  groups: readonly QuestionGroup[];
}

export interface PartScore {
  id: string;
  title: string;
  correct: number;
  total: number;
}

export interface SectionScore {
  section: SectionId;
  /** `skipped`: the learner chose not to take it (Speaking only). */
  status: 'scored' | 'skipped';
  band: number | null;
  correct?: number;
  total?: number;
  parts?: PartScore[];
  /** Writing: each task's band (0 when nothing was written) and word counts. */
  task1?: number;
  task2?: number;
  words?: [number, number];
  seconds: number;
}

export type ByType = Partial<Record<QuestionType, TypeTally>>;

export interface MockScore {
  sections: SectionScore[];
  bands: Partial<Record<SectionId, number>>;
  /** Only when all four sections have a band. */
  overall: number | null;
  /** Listening and Reading together (for XP and the score line). */
  correct: number;
  total: number;
  byType: ByType;
  /** Marked results per listening part / reading passage, for review and the mistakes log. */
  results: { listening: MarkResult[]; reading: MarkResult[] };
}

export function readingKind(module: Module): BandKind {
  return module === 'general' ? 'readingGeneral' : 'readingAcademic';
}

/** Add up the engine's per-type tallies from several marked sets. */
export function mergeByType(results: readonly MarkResult[]): ByType {
  const out: ByType = {};
  for (const r of results) {
    for (const [type, tally] of Object.entries(r.byType) as [QuestionType, TypeTally | undefined][]) {
      if (!tally) continue;
      const prev = out[type] ?? { correct: 0, total: 0 };
      out[type] = { correct: prev.correct + tally.correct, total: prev.total + tally.total };
    }
  }
  return out;
}

/** Mark the parts of a Listening or Reading section and convert the raw score. */
export function scoreQuestions(sets: readonly ScoredSet[], answers: readonly Answers[], kind: BandKind): { correct: number; total: number; band: number; parts: PartScore[]; results: MarkResult[] } {
  const results = sets.map((set, i) => markSet(set.groups, answers[i] ?? {}));
  const parts = sets.map((set, i) => ({ id: set.id, title: set.title, correct: results[i]?.correct ?? 0, total: results[i]?.total ?? 0 }));
  const correct = parts.reduce((sum, p) => sum + p.correct, 0);
  const total = parts.reduce((sum, p) => sum + p.total, 0);
  return { correct, total, band: total > 0 ? rawToBand(kind, correct, total) : 0, parts, results };
}

/** Writing band from the two tasks: an empty task scores 0 (as in the real test); unmarked tasks give `null`. */
export function scoreWriting(texts: readonly [string, string], marks: Partial<Record<MarkKey, SelfMark>>): { task1: number | null; task2: number | null; band: number | null; words: [number, number] } {
  const words: [number, number] = [wordCount(texts[0]), wordCount(texts[1])];
  const task1 = words[0] === 0 ? 0 : (marks.task1?.band ?? null);
  const task2 = words[1] === 0 ? 0 : (marks.task2?.band ?? null);
  return { task1, task2, band: task1 === null || task2 === null ? null : writingBand(task1, task2), words };
}

export interface MockContentForScore {
  module: Module;
  listening: readonly ScoredSet[];
  reading: readonly ScoredSet[];
}

export function scoreMock(state: MockState, plan: MockPlan, content: MockContentForScore): MockScore {
  const sections: SectionScore[] = [];
  const bands: Partial<Record<SectionId, number>> = {};
  const results: MockScore['results'] = { listening: [], reading: [] };
  let correct = 0;
  let total = 0;

  for (const section of plan.sections) {
    const seconds = state.spent[section] ?? 0;
    if (section === 'listening' || section === 'reading') {
      const kind = section === 'listening' ? 'listening' : readingKind(content.module);
      const scored = scoreQuestions(content[section], state[section], kind);
      results[section] = scored.results;
      correct += scored.correct;
      total += scored.total;
      bands[section] = scored.band;
      sections.push({ section, status: 'scored', band: scored.band, correct: scored.correct, total: scored.total, parts: scored.parts, seconds });
    } else if (section === 'writing') {
      const w = scoreWriting(state.writing, state.marks);
      if (w.band !== null) bands.writing = w.band;
      sections.push({ section, status: 'scored', band: w.band, task1: w.task1 ?? undefined, task2: w.task2 ?? undefined, words: w.words, seconds });
    } else if (state.skipped.includes('speaking')) {
      sections.push({ section, status: 'skipped', band: null, seconds });
    } else {
      const band = state.marks.speaking?.band ?? null;
      if (band !== null) bands.speaking = band;
      sections.push({ section, status: 'scored', band, seconds });
    }
  }

  const { listening: l, reading: r, writing: w, speaking: s } = bands;
  const overall = l !== undefined && r !== undefined && w !== undefined && s !== undefined ? overallBand(l, r, w, s) : null;
  return { sections, bands, overall, correct, total, byType: mergeByType([...results.listening, ...results.reading]), results };
}

/* ------------------------------------------------------------------ explaining the arithmetic */

export type RoundingRule = 'exact' | 'down' | 'up-half' | 'up-whole' | 'nearest-half' | 'nearest-whole';

export interface OverallExplanation {
  sum: number;
  mean: number;
  band: number;
  rule: RoundingRule;
  /** One plain sentence, e.g. "6.25 ends in .25, so it goes up to 6.5." */
  sentence: string;
}

const fmt = (x: number) => (Number.isInteger(x * 2) ? x.toFixed(1) : String(Math.round(x * 1000) / 1000));

/** Why the four bands give this overall band (official rule: .25 goes up to .5, .75 goes up to the next whole band). */
export function explainOverall(bands: readonly [number, number, number, number]): OverallExplanation {
  const sum = bands.reduce((a, b) => a + b, 0);
  const mean = sum / 4;
  const band = overallBand(bands[0], bands[1], bands[2], bands[3]);
  const frac = Math.round((mean - Math.floor(mean)) * 1000) / 1000;
  const m = fmt(mean);
  const b = fmt(band);
  let rule: RoundingRule;
  let sentence: string;
  if (Math.abs(mean - band) < 1e-9) {
    rule = 'exact';
    sentence = `The average is exactly ${b}, so no rounding is needed.`;
  } else if (frac === 0.25) {
    rule = 'up-half';
    sentence = `${m} ends in .25, and IELTS rounds that up to the next half band: ${b}.`;
  } else if (frac === 0.75) {
    rule = 'up-whole';
    sentence = `${m} ends in .75, and IELTS rounds that up to the next whole band: ${b}.`;
  } else if (band < mean) {
    rule = 'down';
    sentence = `${m} is closer to ${b} than to ${fmt(band + 0.5)}, so it rounds down to ${b}.`;
  } else {
    rule = Number.isInteger(band) ? 'nearest-whole' : 'nearest-half';
    sentence = `${m} is closer to ${b}, so it rounds up to ${b}.`;
  }
  return { sum, mean, band, rule, sentence };
}

export interface WritingExplanation {
  mean: number;
  band: number;
  /** The conservative figure some former examiners report (rounding down). */
  low: number;
  sentence: string;
}

export function explainWriting(task1: number, task2: number): WritingExplanation {
  const mean = (task1 + 2 * task2) / 3;
  const band = writingBand(task1, task2);
  const low = writingBand(task1, task2, 'down');
  const sentence =
    Math.abs(mean - band) < 1e-9
      ? `Task 2 counts twice: (${fmt(task1)} + 2 × ${fmt(task2)}) ÷ 3 = ${fmt(band)}.`
      : `Task 2 counts twice: (${fmt(task1)} + 2 × ${fmt(task2)}) ÷ 3 = ${fmt(mean)}, about ${fmt(band)}.`;
  return { mean, band, low, sentence };
}

/** Halfway helper for UI number lines: the two half bands either side of a mean. */
export function bracket(mean: number): [number, number] {
  const low = Math.floor(mean * 2) / 2;
  return [low, Math.min(9, low + 0.5)];
}

/* ------------------------------------------------------------------ the saved detail */

/** What a mock attempt keeps in `detail`, so `/mock/result/:attemptId` can redraw it later. */
export interface MockDetail {
  v: 1;
  testId: string;
  module: Module;
  scope: Scope;
  /** Read by the core store's band estimates. */
  bands: Partial<Record<SectionId, number>>;
  overall: number | null;
  sections: SectionScore[];
  byType: ByType;
  answers: { listening: Answers[]; reading: Answers[] };
  writing: [string, string];
  marks: Partial<Record<MarkKey, SelfMark>>;
  talk: TalkTake | null;
  target: number;
}

export function buildDetail(state: MockState, score: MockScore, module: Module, target: number): MockDetail {
  return {
    v: 1,
    testId: state.testId,
    module,
    scope: state.scope,
    bands: score.bands,
    overall: score.overall,
    sections: score.sections,
    byType: score.byType,
    answers: { listening: state.listening, reading: state.reading },
    writing: state.writing,
    marks: state.marks,
    talk: state.talk,
    target,
  };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

function readAnswers(value: unknown): Answers[] {
  if (!Array.isArray(value)) return [];
  return value.map((part) => {
    const out: Answers = {};
    if (isObj(part)) for (const [k, v] of Object.entries(part)) if (typeof v === 'string' && Number.isInteger(Number(k))) out[Number(k)] = v;
    return out;
  });
}

function readSection(value: unknown): SectionScore | null {
  if (!isObj(value) || !isSectionId(value.section)) return null;
  const out: SectionScore = { section: value.section, status: value.status === 'skipped' ? 'skipped' : 'scored', band: num(value.band) ?? null, seconds: num(value.seconds) ?? 0 };
  const correct = num(value.correct);
  const total = num(value.total);
  if (correct !== undefined) out.correct = correct;
  if (total !== undefined) out.total = total;
  if (Array.isArray(value.parts)) {
    out.parts = value.parts.flatMap((p) => (isObj(p) && typeof p.id === 'string' ? [{ id: p.id, title: typeof p.title === 'string' ? p.title : p.id, correct: num(p.correct) ?? 0, total: num(p.total) ?? 0 }] : []));
  }
  const t1 = num(value.task1);
  const t2 = num(value.task2);
  if (t1 !== undefined) out.task1 = t1;
  if (t2 !== undefined) out.task2 = t2;
  if (Array.isArray(value.words) && value.words.length === 2) out.words = [num(value.words[0]) ?? 0, num(value.words[1]) ?? 0];
  return out;
}

/** Read an attempt's detail back defensively (imported backups and old versions must never crash the screen). */
export function readDetail(detail: unknown): MockDetail | null {
  if (!isObj(detail) || detail.v !== 1 || typeof detail.testId !== 'string') return null;
  const bands: Partial<Record<SectionId, number>> = {};
  if (isObj(detail.bands)) for (const s of SECTION_ORDER) { const b = num(detail.bands[s]); if (b !== undefined) bands[s] = b; }
  const sections = Array.isArray(detail.sections) ? detail.sections.map(readSection).filter((s): s is SectionScore => s !== null) : [];
  const byType: ByType = {};
  if (isObj(detail.byType)) {
    for (const [type, tally] of Object.entries(detail.byType)) {
      if (isObj(tally) && num(tally.correct) !== undefined && num(tally.total) !== undefined) byType[type as QuestionType] = { correct: num(tally.correct) ?? 0, total: num(tally.total) ?? 0 };
    }
  }
  const answers = isObj(detail.answers) ? { listening: readAnswers(detail.answers.listening), reading: readAnswers(detail.answers.reading) } : { listening: [], reading: [] };
  const writing: [string, string] = Array.isArray(detail.writing) ? [String(detail.writing[0] ?? ''), String(detail.writing[1] ?? '')] : ['', ''];
  const marks: Partial<Record<MarkKey, SelfMark>> = {};
  if (isObj(detail.marks)) {
    for (const key of ['task1', 'task2', 'speaking'] as const) {
      const m = detail.marks[key];
      const band = isObj(m) ? num(m.band) : undefined;
      if (isObj(m) && band !== undefined) {
        const criteria: Record<string, number> = {};
        if (isObj(m.criteria)) for (const [k, v] of Object.entries(m.criteria)) { const c = num(v); if (c !== undefined) criteria[k] = c; }
        marks[key] = { band, criteria };
      }
    }
  }
  const talk = isObj(detail.talk) && num(detail.talk.seconds) !== undefined ? { seconds: num(detail.talk.seconds) ?? 0, ...(typeof detail.talk.transcript === 'string' ? { transcript: detail.talk.transcript } : {}) } : null;
  const overall = num(detail.overall) ?? null;
  return {
    v: 1,
    testId: detail.testId,
    module: detail.module === 'general' ? 'general' : 'academic',
    scope: isScope(detail.scope) ? detail.scope : 'full',
    bands,
    overall,
    sections,
    byType,
    answers,
    writing,
    marks,
    talk,
    target: num(detail.target) ?? 7,
  };
}

/** Nearest half band of a plain mean (for a "written sitting" average when Speaking was skipped). */
export function meanBand(values: readonly number[]): number | null {
  return values.length ? roundHalf(values.reduce((a, b) => a + b, 0) / values.length) : null;
}
