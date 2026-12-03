/**
 * Saving a half-finished mock in `useProgress.inProgress["mock/<id>"]`, whose shape is fixed by the core store as
 * `{ answers: Record<number, string>; elapsed }` with string values only. The state is spread over number keys:
 *
 *   0                     the rest of the state as JSON (stage, clock, flags, speaking position, marks)
 *   1000 + part*100 + n   listening answers (part 0-3, the set's own item number n)
 *   2000 + part*100 + n   reading answers
 *   3001, 3002            Writing Task 1 and Task 2
 *
 * so every answer is its own entry (the dashboard's "12 answered" stays close to the truth) and decoding never
 * needs the content to be loaded. Anything unreadable is dropped field by field; a wrong test or version gives null.
 */
import type { Answers } from '@/engine/questions';
import { isScope, isSectionId, type Scope, type SectionId } from './constants';
import { createState, type MarkKey, type MockState, type SelfMark, type SpeakingPos, type Stage, type TalkTake } from './machine';
import type { MockPlan } from './plan';

export const META_KEY = 0;
const LISTENING_BASE = 1000;
const READING_BASE = 2000;
const WRITING_BASE = 3000;
const PART_STRIDE = 100;

export interface SavedMock {
  answers: Record<number, string>;
  elapsed: number;
}

/** The `useProgress` key for a test. */
export function progressKey(testId: string): string {
  return `mock/${testId}`;
}

export function encodeState(state: MockState): SavedMock {
  const answers: Record<number, string> = {};
  const meta = {
    v: state.v,
    testId: state.testId,
    scope: state.scope,
    index: state.index,
    stage: state.stage,
    remaining: state.remaining,
    spent: state.spent,
    flags: state.flags,
    speaking: state.speaking,
    talk: state.talk,
    skipped: state.skipped,
    marks: state.marks,
  };
  answers[META_KEY] = JSON.stringify(meta);
  const put = (base: number, parts: readonly Answers[]) =>
    parts.forEach((part, p) => {
      for (const [n, value] of Object.entries(part)) {
        const num = Number(n);
        if (value !== '' && Number.isInteger(num) && num > 0 && num < PART_STRIDE) answers[base + p * PART_STRIDE + num] = value;
      }
    });
  put(LISTENING_BASE, state.listening);
  put(READING_BASE, state.reading);
  if (state.writing[0] !== '') answers[WRITING_BASE + 1] = state.writing[0];
  if (state.writing[1] !== '') answers[WRITING_BASE + 2] = state.writing[1];
  return { answers, elapsed: state.elapsed };
}

/* ------------------------------------------------------------------ reading it back */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

function readMeta(answers: Record<number, string> | undefined): Obj | null {
  const raw = answers?.[META_KEY];
  if (typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isObj(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** The scope a saved sitting was started with (needed to build its plan before decoding), or null. */
export function savedScope(saved: SavedMock | undefined, testId: string): Scope | null {
  const meta = readMeta(saved?.answers);
  if (!meta || meta.v !== 1 || meta.testId !== testId) return null;
  return isScope(meta.scope) ? meta.scope : null;
}

function readStage(value: unknown, plan: MockPlan): Stage {
  if (!isObj(value)) return { kind: 'intro' };
  switch (value.kind) {
    case 'listening': {
      const part = isInt(value.part) ? Math.min(Math.max(0, value.part), Math.max(0, plan.listeningParts - 1)) : 0;
      return { kind: 'listening', part, step: value.step === 'play' ? 'play' : 'preview' };
    }
    case 'check':
    case 'reading':
    case 'writing':
    case 'speaking':
    case 'marking':
      return { kind: value.kind };
    // A finished sitting is recorded and cleared at once; one still here never got saved, so let it be marked again.
    case 'finished':
      return { kind: 'marking' };
    default:
      return { kind: 'intro' };
  }
}

/** The section a stage belongs to must match the plan's section at `index`, otherwise restart that section. */
function stageFits(stage: Stage, section: SectionId | undefined): boolean {
  switch (stage.kind) {
    case 'intro':
      return section !== undefined;
    case 'listening':
    case 'check':
      return section === 'listening';
    case 'marking':
    case 'finished':
      return section === undefined;
    default:
      return section === stage.kind;
  }
}

function readSpeaking(value: unknown, plan: MockPlan): SpeakingPos | null {
  if (!isObj(value)) return null;
  if (value.part === 1 && isInt(value.q) && value.q >= 0 && value.q < plan.part1Count) return { part: 1, q: value.q };
  if (value.part === 2 && (value.step === 'prep' || value.step === 'talk' || value.step === 'follow')) return { part: 2, step: value.step === 'follow' && plan.followUps === 0 ? 'talk' : value.step };
  if (value.part === 3 && isInt(value.q) && value.q >= 0 && value.q < plan.part3Count) return { part: 3, q: value.q };
  return null;
}

function readFlags(value: unknown): number[] {
  return Array.isArray(value) ? [...new Set(value.filter((n): n is number => isInt(n) && n > 0 && n <= 200))].sort((a, b) => a - b) : [];
}

function readMarks(value: unknown): Partial<Record<MarkKey, SelfMark>> {
  const out: Partial<Record<MarkKey, SelfMark>> = {};
  if (!isObj(value)) return out;
  for (const key of ['task1', 'task2', 'speaking'] as const) {
    const mark = value[key];
    if (!isObj(mark) || typeof mark.band !== 'number' || !Number.isFinite(mark.band)) continue;
    const criteria: Record<string, number> = {};
    if (isObj(mark.criteria)) for (const [k, v] of Object.entries(mark.criteria)) if (typeof v === 'number' && Number.isFinite(v)) criteria[k] = v;
    out[key] = { band: Math.min(9, Math.max(0, mark.band)), ...(Object.keys(criteria).length ? { criteria } : {}) };
  }
  return out;
}

function readTalk(value: unknown): TalkTake | null {
  if (!isObj(value) || typeof value.seconds !== 'number' || !Number.isFinite(value.seconds)) return null;
  return { seconds: nonNeg(value.seconds), ...(typeof value.transcript === 'string' && value.transcript ? { transcript: value.transcript } : {}) };
}

/**
 * Rebuild a saved sitting for `plan` (built from the saved scope). Returns null when there is nothing usable, so
 * the screen starts a fresh test instead.
 */
export function decodeState(saved: SavedMock | undefined, plan: MockPlan): MockState | null {
  const meta = readMeta(saved?.answers);
  if (!saved || !meta || meta.v !== 1 || meta.testId !== plan.testId || meta.scope !== plan.scope) return null;
  const base = createState(plan);

  const index = isInt(meta.index) ? Math.min(Math.max(0, meta.index), plan.sections.length) : 0;
  let stage = readStage(meta.stage, plan);
  if (!stageFits(stage, plan.sections[index])) stage = index < plan.sections.length ? { kind: 'intro' } : { kind: 'marking' };
  const timed = stage.kind === 'check' || stage.kind === 'reading' || stage.kind === 'writing' || (stage.kind === 'listening' && stage.step === 'preview');
  const remaining = timed && typeof meta.remaining === 'number' && Number.isFinite(meta.remaining) ? Math.max(1, Math.round(meta.remaining)) : null;

  const spent: Partial<Record<SectionId, number>> = {};
  if (isObj(meta.spent)) for (const [k, v] of Object.entries(meta.spent)) if (isSectionId(k)) spent[k] = nonNeg(v);

  const listening = base.listening.map(() => ({}) as Answers);
  const reading = base.reading.map(() => ({}) as Answers);
  const writing: [string, string] = ['', ''];
  for (const [key, value] of Object.entries(saved.answers)) {
    const k = Number(key);
    if (!Number.isInteger(k) || k === META_KEY || typeof value !== 'string' || value === '') continue;
    const n = k % PART_STRIDE;
    if (k > LISTENING_BASE && k < READING_BASE) {
      const part = listening[Math.floor((k - LISTENING_BASE) / PART_STRIDE)];
      if (part && n > 0) part[n] = value;
    } else if (k > READING_BASE && k < WRITING_BASE) {
      const part = reading[Math.floor((k - READING_BASE) / PART_STRIDE)];
      if (part && n > 0) part[n] = value;
    } else if (k === WRITING_BASE + 1) writing[0] = value;
    else if (k === WRITING_BASE + 2) writing[1] = value;
  }

  const flags = isObj(meta.flags) ? { listening: readFlags(meta.flags.listening), reading: readFlags(meta.flags.reading) } : base.flags;
  const skipped = Array.isArray(meta.skipped) ? meta.skipped.filter(isSectionId) : [];

  return {
    ...base,
    index,
    stage,
    remaining,
    elapsed: nonNeg(saved.elapsed),
    spent,
    listening,
    reading,
    writing,
    flags,
    speaking: readSpeaking(meta.speaking, plan) ?? base.speaking,
    talk: readTalk(meta.talk),
    skipped,
    marks: readMarks(meta.marks),
  };
}

/** A short "where you left off" line for resume cards: "Reading, 42 min left". */
export function resumeSummary(saved: SavedMock | undefined, testId: string, sections: readonly SectionId[]): { section: SectionId | null; minutesLeft: number | null; marking: boolean } | null {
  const meta = readMeta(saved?.answers);
  if (!meta || meta.v !== 1 || meta.testId !== testId) return null;
  const index = isInt(meta.index) ? meta.index : 0;
  const stage = isObj(meta.stage) ? meta.stage.kind : 'intro';
  const marking = stage === 'marking' || stage === 'finished' || index >= sections.length;
  const section = marking ? null : (sections[index] ?? null);
  const timed = stage === 'reading' || stage === 'writing' || stage === 'check';
  const minutesLeft = timed && typeof meta.remaining === 'number' && Number.isFinite(meta.remaining) ? Math.max(1, Math.ceil(meta.remaining / 60)) : null;
  return { section, minutesLeft, marking };
}
