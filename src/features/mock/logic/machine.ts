/**
 * The mock test runner as a small, pure state machine. The screen keeps a `MockState` in `useReducer` and sends
 * `MockAction`s; every rule about order and timing lives here so it can be unit tested:
 *
 *   intro -> Listening: (preview 30 s -> play) x 4 parts -> 2-minute check
 *   intro -> Reading: one 60-minute stage
 *   intro -> Writing: one 60-minute stage (both tasks)
 *   intro -> Speaking: Part 1 questions -> Part 2 prep / talk / follow-up -> Part 3 questions (skippable)
 *   -> marking (self-assess Writing and Speaking) -> finished
 *
 * Time arrives as `tick` actions (whole seconds measured from the clock), so a throttled background tab that
 * ticks once a minute still counts correctly, and running out of time moves on exactly like pressing "Finish".
 */
import { wordCount } from '@/content/text';
import type { Answers } from '@/engine/questions';
import { TIMING, type Scope, type SectionId } from './constants';
import type { MockPlan } from './plan';

export type ListenStep = 'preview' | 'play';

export type SpeakingPos = { part: 1; q: number } | { part: 2; step: 'prep' | 'talk' | 'follow' } | { part: 3; q: number };

export type Stage =
  | { kind: 'intro' }
  | { kind: 'listening'; part: number; step: ListenStep }
  | { kind: 'check' }
  | { kind: 'reading' }
  | { kind: 'writing' }
  | { kind: 'speaking' }
  | { kind: 'marking' }
  | { kind: 'finished' };

export type MarkKey = 'task1' | 'task2' | 'speaking';

export interface SelfMark {
  band: number;
  criteria?: Record<string, number>;
}

export interface TalkTake {
  seconds: number;
  transcript?: string;
}

export interface Notice {
  kind: 'time-up';
  section: SectionId;
  /** Increases with every notice so an effect can tell two of the same kind apart. */
  seq: number;
}

export interface MockState {
  v: 1;
  testId: string;
  scope: Scope;
  /** Index into `plan.sections`. */
  index: number;
  stage: Stage;
  /** Seconds left in the current timed stage, `null` when the stage has no clock. */
  remaining: number | null;
  /** Seconds spent inside sections (intros and marking do not count). */
  elapsed: number;
  spent: Partial<Record<SectionId, number>>;
  /** One answers object per listening part / reading passage, keyed by the set's own item numbers. */
  listening: Answers[];
  reading: Answers[];
  writing: [string, string];
  /** Flagged questions, by test number (1..40). */
  flags: { listening: number[]; reading: number[] };
  speaking: SpeakingPos;
  talk: TalkTake | null;
  skipped: SectionId[];
  marks: Partial<Record<MarkKey, SelfMark>>;
  /** Not saved: the last thing worth telling the learner about (time ran out). */
  notice: Notice | null;
}

export type MockAction =
  | { type: 'begin' }
  | { type: 'ready' }
  | { type: 'recordingEnded' }
  | { type: 'submit' }
  | { type: 'tick'; seconds: number }
  | { type: 'answer'; section: 'listening' | 'reading'; part: number; n: number; value: string }
  | { type: 'flag'; section: 'listening' | 'reading'; n: number }
  | { type: 'write'; task: 0 | 1; text: string }
  | { type: 'speakingNext' }
  | { type: 'speakingSkip' }
  | { type: 'talked'; take: TalkTake }
  | { type: 'mark'; key: MarkKey; mark: SelfMark }
  | { type: 'finish' };

const emptyParts = (count: number): Answers[] => Array.from({ length: Math.max(0, count) }, () => ({}));

export function createState(plan: MockPlan): MockState {
  return {
    v: 1,
    testId: plan.testId,
    scope: plan.scope,
    index: 0,
    stage: { kind: 'intro' },
    remaining: null,
    elapsed: 0,
    spent: {},
    listening: emptyParts(plan.listeningParts),
    reading: emptyParts(plan.readingPassages),
    writing: ['', ''],
    flags: { listening: [], reading: [] },
    speaking: firstSpeakingPos(plan),
    talk: null,
    skipped: [],
    marks: {},
    notice: null,
  };
}

function firstSpeakingPos(plan: MockPlan): SpeakingPos {
  return plan.part1Count > 0 ? { part: 1, q: 0 } : { part: 2, step: 'prep' };
}

/** The section the learner is in (or about to start), `null` once every section is done. */
export function currentSection(state: MockState, plan: MockPlan): SectionId | null {
  if (state.stage.kind === 'marking' || state.stage.kind === 'finished') return null;
  return plan.sections[state.index] ?? null;
}

/** True once the learner has done anything worth saving or confirming before leaving. */
export function hasStarted(state: MockState): boolean {
  return state.index > 0 || state.stage.kind !== 'intro';
}

/** Is the stage one where time counts towards the section? */
function counting(stage: Stage): boolean {
  return stage.kind !== 'intro' && stage.kind !== 'marking' && stage.kind !== 'finished';
}

/* ------------------------------------------------------------------ marking rules */

/** Which self-assessments the learner still owes: tasks with words, and Speaking unless it was skipped. */
export function requiredMarks(state: Pick<MockState, 'writing' | 'skipped'>, plan: Pick<MockPlan, 'sections'>): MarkKey[] {
  const out: MarkKey[] = [];
  if (plan.sections.includes('writing')) {
    if (wordCount(state.writing[0]) > 0) out.push('task1');
    if (wordCount(state.writing[1]) > 0) out.push('task2');
  }
  if (plan.sections.includes('speaking') && !state.skipped.includes('speaking')) out.push('speaking');
  return out;
}

export function canFinish(state: MockState, plan: MockPlan): boolean {
  return requiredMarks(state, plan).every((key) => state.marks[key] !== undefined);
}

/* ------------------------------------------------------------------ transitions */

function enter(state: MockState, section: SectionId, plan: MockPlan): MockState {
  switch (section) {
    case 'listening':
      return { ...state, stage: { kind: 'listening', part: 0, step: 'preview' }, remaining: TIMING.listeningPreview };
    case 'reading':
      return { ...state, stage: { kind: 'reading' }, remaining: TIMING.reading };
    case 'writing':
      return { ...state, stage: { kind: 'writing' }, remaining: TIMING.writing };
    case 'speaking':
      return { ...state, stage: { kind: 'speaking' }, remaining: null, speaking: firstSpeakingPos(plan) };
  }
}

/** Close the current section: on to the next intro, else marking (or straight to finished when nothing needs it). */
function advance(state: MockState, plan: MockPlan): MockState {
  const next = state.index + 1;
  if (next < plan.sections.length) return { ...state, index: next, stage: { kind: 'intro' }, remaining: null };
  const done = { ...state, index: plan.sections.length, remaining: null };
  return requiredMarks(done, plan).length > 0 ? { ...done, stage: { kind: 'marking' } } : { ...done, stage: { kind: 'finished' } };
}

function afterRecording(state: MockState, plan: MockPlan): MockState {
  if (state.stage.kind !== 'listening') return state;
  const part = state.stage.part + 1;
  if (part < plan.listeningParts) return { ...state, stage: { kind: 'listening', part, step: 'preview' }, remaining: TIMING.listeningPreview };
  return { ...state, stage: { kind: 'check' }, remaining: TIMING.listeningCheck };
}

function nextSpeaking(state: MockState, plan: MockPlan): MockState {
  const pos = state.speaking;
  const part3 = (s: MockState): MockState => (plan.part3Count > 0 ? { ...s, speaking: { part: 3, q: 0 } } : advance(s, plan));
  if (pos.part === 1) return pos.q + 1 < plan.part1Count ? { ...state, speaking: { part: 1, q: pos.q + 1 } } : { ...state, speaking: { part: 2, step: 'prep' } };
  if (pos.part === 2) {
    if (pos.step === 'prep') return { ...state, speaking: { part: 2, step: 'talk' } };
    if (pos.step === 'talk' && plan.followUps > 0) return { ...state, speaking: { part: 2, step: 'follow' } };
    return part3(state);
  }
  return pos.q + 1 < plan.part3Count ? { ...state, speaking: { part: 3, q: pos.q + 1 } } : advance(state, plan);
}

/** What running out of time does in each timed stage. */
function timeUp(state: MockState, plan: MockPlan): MockState {
  const stage = state.stage;
  if (stage.kind === 'listening' && stage.step === 'preview') return { ...state, stage: { ...stage, step: 'play' }, remaining: null };
  const section = currentSection(state, plan);
  if ((stage.kind === 'check' || stage.kind === 'reading' || stage.kind === 'writing') && section) {
    return { ...advance(state, plan), notice: { kind: 'time-up', section, seq: (state.notice?.seq ?? 0) + 1 } };
  }
  return { ...state, remaining: null };
}

function toggle(list: readonly number[], n: number): number[] {
  return list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((a, b) => a - b);
}

function setAnswer(parts: readonly Answers[], part: number, n: number, value: string): Answers[] | null {
  const current = parts[part];
  if (!current || !Number.isFinite(n)) return null;
  if ((current[n] ?? '') === value) return null;
  const next: Answers = { ...current };
  if (value === '') delete next[n];
  else next[n] = value;
  return parts.map((p, i) => (i === part ? next : p));
}

export function reduce(state: MockState, action: MockAction, plan: MockPlan): MockState {
  const stage = state.stage;
  switch (action.type) {
    case 'begin': {
      const section = currentSection(state, plan);
      return stage.kind === 'intro' && section ? enter(state, section, plan) : state;
    }
    case 'ready':
      return stage.kind === 'listening' && stage.step === 'preview' ? { ...state, stage: { ...stage, step: 'play' }, remaining: null } : state;
    case 'recordingEnded':
      return stage.kind === 'listening' ? afterRecording(state, plan) : state;
    case 'submit':
      return stage.kind === 'check' || stage.kind === 'reading' || stage.kind === 'writing' || stage.kind === 'speaking' ? advance(state, plan) : state;
    case 'tick': {
      const seconds = Math.floor(action.seconds);
      if (!(seconds > 0) || !counting(stage)) return state;
      const section = currentSection(state, plan);
      const spent = section ? { ...state.spent, [section]: (state.spent[section] ?? 0) + seconds } : state.spent;
      const next: MockState = { ...state, elapsed: state.elapsed + seconds, spent };
      if (state.remaining === null) return next;
      const remaining = Math.max(0, state.remaining - seconds);
      return remaining > 0 ? { ...next, remaining } : timeUp({ ...next, remaining: 0 }, plan);
    }
    case 'answer': {
      const open = action.section === 'listening' ? stage.kind === 'listening' || stage.kind === 'check' : stage.kind === 'reading';
      if (!open) return state;
      const parts = setAnswer(state[action.section], action.part, action.n, action.value);
      return parts ? { ...state, [action.section]: parts } : state;
    }
    case 'flag': {
      const open = action.section === 'listening' ? stage.kind === 'listening' || stage.kind === 'check' : stage.kind === 'reading';
      return open ? { ...state, flags: { ...state.flags, [action.section]: toggle(state.flags[action.section], action.n) } } : state;
    }
    case 'write': {
      if (stage.kind !== 'writing' || state.writing[action.task] === action.text) return state;
      const writing: [string, string] = action.task === 0 ? [action.text, state.writing[1]] : [state.writing[0], action.text];
      return { ...state, writing };
    }
    case 'speakingNext':
      return stage.kind === 'speaking' ? nextSpeaking(state, plan) : state;
    case 'speakingSkip': {
      if (currentSection(state, plan) !== 'speaking' || (stage.kind !== 'intro' && stage.kind !== 'speaking')) return state;
      return advance({ ...state, skipped: state.skipped.includes('speaking') ? state.skipped : [...state.skipped, 'speaking'] }, plan);
    }
    case 'talked':
      return stage.kind === 'speaking' ? { ...state, talk: { seconds: Math.max(0, Math.round(action.take.seconds)), ...(action.take.transcript ? { transcript: action.take.transcript.slice(0, 4000) } : {}) } } : state;
    case 'mark':
      return stage.kind === 'marking' && Number.isFinite(action.mark.band) ? { ...state, marks: { ...state.marks, [action.key]: action.mark } } : state;
    case 'finish':
      return stage.kind === 'marking' && canFinish(state, plan) ? { ...state, stage: { kind: 'finished' } } : state;
  }
}

/* ------------------------------------------------------------------ small readers for the screens */

/** Position in the whole sitting for the top bar: which section, how far (0..1) through all of them. */
export function sittingProgress(state: MockState, plan: MockPlan): { index: number; count: number } {
  return { index: Math.min(state.index, plan.sections.length), count: plan.sections.length };
}

/** Speaking steps flattened, for a "3 of 14" counter. */
export function speakingStep(pos: SpeakingPos, plan: MockPlan): { index: number; count: number } {
  const part2Steps = plan.followUps > 0 ? 3 : 2;
  const count = plan.part1Count + part2Steps + plan.part3Count;
  if (pos.part === 1) return { index: pos.q, count };
  if (pos.part === 2) return { index: plan.part1Count + (pos.step === 'prep' ? 0 : pos.step === 'talk' ? 1 : 2), count };
  return { index: plan.part1Count + part2Steps + pos.q, count };
}
