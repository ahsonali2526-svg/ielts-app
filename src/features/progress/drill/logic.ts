/**
 * Type drills: turn the open mistakes of one question type into a short practice set. Part 1 re-asks the learner's
 * own mistakes (from the original question when it could be loaded, else from what the log stored); part 2 tops the
 * set up with fresh items of the same type (grammar) or points to more practice of that type (reading, listening).
 * Pure: content arrives through `DrillSources`, so everything here is unit tested.
 *
 *   const plan = buildDrill(mistakes, 'reading', 'true-false-not-given', sources);
 *   <ExerciseRunner exercises={plan.items.map((i) => i.exercise)} ... />
 */
import { QUESTION_TYPES, type QOption, type QuestionGroup, type QuestionItem, type QuestionType } from '@/content';
import { answerText, promptText, type PracticeExercise, type RunnerResult } from '@/engine/exercises';
import { ACTIVITY_KINDS, isActivityKind, type ActivityKind } from '@/lib/gamification';
import { shuffle } from '@/lib/random';
import { routeFor, type MistakeEntry } from '@/store';
import { kindLabel, tagLabel } from '../logic/format';

/** At most this many of the learner's own mistakes in one drill. */
export const DRILL_MAX_OWN = 10;
/** Fresh items top a short drill up to this many questions. */
export const DRILL_TARGET = 8;

const GAP_MARK = /_{2,}/;
const LETTERS = 'ABCDEFGHIJ';

/* ------------------------------------------------------------------ what can be drilled */

const tagOf = (m: Pick<MistakeEntry, 'tag'>) => m.tag?.trim() ?? '';

/** Open mistakes of one skill and type, newest first (the log's own order). */
export function openOfType(mistakes: readonly MistakeEntry[], kind: ActivityKind, tag: string): MistakeEntry[] {
  return mistakes
    .filter((m) => !m.resolved && m.kind === kind && tagOf(m) === tag)
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.at - a.m.at || a.i - b.i)
    .map(({ m }) => m);
}

export interface DrillTarget {
  kind: ActivityKind;
  tag: string;
  label: string;
  open: number;
  path: string;
}

/** Where the drill of one type lives: `/progress/drill/reading/true-false-not-given`. */
export function drillPath(kind: ActivityKind, tag: string): string {
  return `/progress/drill/${kind}/${encodeURIComponent(tag)}`;
}

/** Every skill and type with open mistakes, most open first (untagged mistakes have no drill). */
export function drillTargets(mistakes: readonly MistakeEntry[], limit = Infinity): DrillTarget[] {
  const counts = new Map<string, { kind: ActivityKind; tag: string; open: number }>();
  for (const m of mistakes) {
    const tag = tagOf(m);
    if (m.resolved || !tag) continue;
    const id = `${m.kind}\u0001${tag}`;
    const row = counts.get(id) ?? { kind: m.kind, tag, open: 0 };
    row.open += 1;
    counts.set(id, row);
  }
  return [...counts.values()]
    .sort((a, b) => b.open - a.open || ACTIVITY_KINDS.indexOf(a.kind) - ACTIVITY_KINDS.indexOf(b.kind) || tagLabel(a.tag).localeCompare(tagLabel(b.tag)))
    .slice(0, Math.max(0, limit))
    .map((t) => ({ ...t, label: tagLabel(t.tag), path: drillPath(t.kind, t.tag) }));
}

/** Read the route params; `null` when the skill is unknown or the type is empty. */
export function parseDrillParams(skill: string | undefined, tag: string | undefined): { kind: ActivityKind; tag: string } | null {
  if (!isActivityKind(skill)) return null;
  let decoded = tag ?? '';
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* already decoded by the router */
  }
  decoded = decoded.trim();
  return decoded ? { kind: skill, tag: decoded } : null;
}

/* ------------------------------------------------------------------ keys */

/** The question number at the end of a reading or listening key (`reading/<set>/7`, `listening/<set>#7`). */
export function questionNumber(key: string): number | null {
  const match = /[#/](\d{1,2})$/.exec(key);
  return match ? Number(match[1]) : null;
}

/** The exercise id after `#` in an exercise-engine key (`grammar/<lesson>#<exercise>`). */
export function exerciseId(key: string): string | null {
  const at = key.lastIndexOf('#');
  return at >= 0 && at < key.length - 1 ? key.slice(at + 1) : null;
}

/* ------------------------------------------------------------------ re-asking */

export type SkipReason = 'needs-text' | 'needs-map' | 'needs-options' | 'several-answers' | 'no-answer';

export type Reask = { exercise: PracticeExercise } | { skip: SkipReason };

const isQuestionType = (tag: string): tag is QuestionType => (QUESTION_TYPES as readonly string[]).includes(tag);

const TFNG = ['TRUE', 'FALSE', 'NOT GIVEN'];
const YNNG = ['YES', 'NO', 'NOT GIVEN'];
/** Types that only make sense next to the passage or the recording (paragraph letters, headings for paragraphs). */
const NEEDS_TEXT: readonly string[] = ['matching-headings', 'matching-information'];
/** Types whose answer is a letter from options the log does not keep. */
const CHOICE_TYPES: readonly string[] = ['multiple-choice', 'matching-features', 'matching-sentence-endings', 'matching'];
/** Types and tags the learner answers by typing. */
const TYPED_TAGS: readonly string[] = [
  'sentence-completion', 'summary-completion', 'note-completion', 'table-completion', 'flow-chart-completion', 'form-completion',
  'diagram-labelling', 'short-answer', 'gap', 'spelling',
];
/** Exercise kinds that cannot be retyped from the stored text alone. */
const NOT_TYPED: readonly string[] = ['order', 'match', 'spot', 'paraphrase'];

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const wordCount = (text: string) => tidy(text).split(' ').filter(Boolean).length;

/** The line of a group's body that holds gap `n`: that gap as ____ and any other gap as an ellipsis. */
export function gapPrompt(group: QuestionGroup, n: number): string | null {
  const body = group.body;
  if (!body) return null;
  const tag = `[[${n}]]`;
  const fill = (line: string) => tidy(line.replace(/^\s*(#|-)\s+/, '').split(tag).join('____').replace(/\[\[\d+\]\]/g, '…'));
  if (body.kind === 'text') {
    const line = body.text.split('\n').find((l) => l.includes(tag));
    return line ? fill(line) : null;
  }
  if (body.kind === 'flow') {
    const step = body.steps.find((s) => s.includes(tag));
    return step ? fill(step) : null;
  }
  for (const row of body.rows) {
    const col = row.findIndex((cell) => cell.includes(tag));
    if (col < 0) continue;
    const cell = fill(row[col] ?? '');
    const header = body.headers[col];
    const rowName = col > 0 ? fill(row[0] ?? '') : '';
    return [rowName, header ? `${header}: ${cell}` : cell].filter(Boolean).join(' · ');
  }
  return null;
}

const optionText = (o: QOption) => {
  const text = o.text.trim();
  return text && text.toLowerCase() !== o.key.toLowerCase() ? `${o.key}. ${text}` : o.key;
};

function choiceInstruction(type: QuestionType): string {
  if (type === 'true-false-not-given') return 'True, false or not given?';
  if (type === 'yes-no-not-given') return 'Yes, no or not given?';
  if (type === 'multiple-choice') return 'Choose the right answer';
  if (type === 'matching-sentence-endings') return 'Choose the right ending';
  return 'Choose the matching option';
}

/**
 * One original reading or listening question as an exercise for the runner. `id` must be unique in the drill;
 * `fallbackPrompt` is the log's prompt, used when the question has no text of its own.
 */
export function questionExercise(group: QuestionGroup, item: QuestionItem, id: string, fallbackPrompt = ''): Reask {
  const type = group.type;
  if (NEEDS_TEXT.includes(type)) return { skip: 'needs-text' };
  if (type === 'map-labelling') return { skip: 'needs-map' };
  if (type === 'multiple-select') return { skip: 'several-answers' };
  const answer = item.answer[0]?.trim() ?? '';
  if (!answer) return { skip: 'no-answer' };
  const explanation = item.explanation;
  const extras = { tag: type };

  if (type === 'multiple-choice') {
    const index = LETTERS.indexOf(answer.toUpperCase());
    const prompt = tidy(item.prompt ?? fallbackPrompt);
    if (!item.choices || index < 0 || index >= item.choices.length || !prompt) return { skip: 'needs-options' };
    return { exercise: { kind: 'mcq', id, prompt, options: item.choices.map(tidy), answer: index, explanation, extras: { ...extras, instruction: choiceInstruction(type) } } };
  }
  if (type === 'true-false-not-given' || type === 'yes-no-not-given') {
    const options = type === 'true-false-not-given' ? TFNG : YNNG;
    const index = options.indexOf(tidy(answer).toUpperCase());
    const prompt = tidy(item.prompt ?? fallbackPrompt);
    if (index < 0 || !prompt) return { skip: 'no-answer' };
    return { exercise: { kind: 'mcq', id, prompt, options: [...options], answer: index, explanation, extras: { ...extras, instruction: choiceInstruction(type) } } };
  }

  const prompt = tidy(item.prompt ?? gapPrompt(group, item.n) ?? fallbackPrompt);
  if (!prompt) return { skip: 'needs-text' };
  if (group.options && group.options.length >= 2) {
    const index = group.options.findIndex((o) => o.key.trim().toLowerCase() === answer.toLowerCase());
    if (index < 0) return { skip: 'needs-options' };
    return { exercise: { kind: 'mcq', id, prompt, options: group.options.map(optionText), answer: index, explanation, extras: { ...extras, instruction: group.optionsTitle?.trim() || choiceInstruction(type) } } };
  }
  if (CHOICE_TYPES.includes(type)) return { skip: 'needs-options' };
  return {
    exercise: {
      kind: 'gap',
      id,
      prompt,
      answers: item.answer.map(tidy).filter(Boolean),
      ...(group.wordLimit ? { hint: group.wordLimit } : {}),
      explanation,
      extras: { ...extras, instruction: GAP_MARK.test(prompt) ? 'Fill the gap' : 'Type the answer' },
    },
  };
}

/** "B. Rising costs" or "C (a walk-in enclosure)": an answer spelled out from options the log did not keep. */
const LETTER_CODED = /^(?:[A-J]|[ivx]{1,5})(?:\.\s|\s\()/;

/**
 * Re-ask a mistake from what the log stored, when the original question is not available: TRUE / FALSE / NOT
 * GIVEN style answers become a three-way choice, short typed answers a gap. Anything that needs its options skips.
 */
export function storedExercise(m: MistakeEntry, id: string): Reask {
  const tag = tagOf(m);
  const expected = tidy(m.expected);
  const prompt = tidy(m.prompt);
  if (!expected || /^no answer$/i.test(expected) || !prompt) return { skip: 'no-answer' };
  if (NEEDS_TEXT.includes(tag)) return { skip: 'needs-text' };
  if (tag === 'map-labelling') return { skip: 'needs-map' };
  if (tag === 'multiple-select') return { skip: 'several-answers' };

  const upper = expected.toUpperCase();
  const threeWay = tag === 'true-false-not-given' ? TFNG : tag === 'yes-no-not-given' ? YNNG : null;
  if (threeWay) {
    const index = threeWay.indexOf(upper);
    if (index < 0) return { skip: 'no-answer' };
    return { exercise: { kind: 'mcq', id, prompt, options: [...threeWay], answer: index, explanation: m.explanation, extras: { tag, instruction: choiceInstruction(tag as QuestionType) } } };
  }

  if (CHOICE_TYPES.includes(tag) || LETTER_CODED.test(expected) || /[→;]/.test(expected)) return { skip: 'needs-options' };
  if (NOT_TYPED.includes(tag)) return { skip: 'needs-options' };
  const hasGap = GAP_MARK.test(prompt);
  const typed = TYPED_TAGS.includes(tag);
  // A short answer to a longer prompt (a sentence with a gap, a definition) can be typed back; a long answer cannot.
  const shortAnswer = wordCount(expected) <= (typed || hasGap ? 5 : 3) && (typed || hasGap || wordCount(prompt) >= 4);
  if (!shortAnswer) return { skip: 'needs-options' };
  return {
    exercise: {
      kind: 'gap',
      id,
      prompt,
      answers: [expected],
      explanation: m.explanation || `The answer is “${expected}”.`,
      extras: { tag, instruction: hasGap ? 'Fill the gap' : 'Type the answer' },
    },
  };
}

/* ------------------------------------------------------------------ the plan */

/** A fresh item for the top-up, with the log key a wrong answer is filed under. */
export interface FreshExercise {
  exercise: PracticeExercise;
  key: string;
  refId: string;
  title: string;
}

/** Content the drill could load: the original questions and exercises behind mistakes (by log key), and fresh items. */
export interface DrillSources {
  questions?: ReadonlyMap<string, { group: QuestionGroup; item: QuestionItem }>;
  exercises?: ReadonlyMap<string, PracticeExercise>;
  fresh?: readonly FreshExercise[];
}

export interface DrillItem {
  /** What the runner shows. Its id is unique inside the drill. */
  exercise: PracticeExercise;
  origin: 'mistake' | 'fresh';
  /** The log key: the mistake this re-asks, or where a wrong fresh answer is logged. */
  key: string;
  kind: ActivityKind;
  refId: string;
  title: string;
  tag: string;
}

export interface DrillLink {
  to: string;
  label: string;
}

export interface DrillPlan {
  kind: ActivityKind;
  tag: string;
  label: string;
  items: DrillItem[];
  /** Part 1: the learner's own mistakes in `items`. */
  own: number;
  /** Part 2: fresh items in `items`. */
  fresh: number;
  /** Open mistakes of this type in the log. */
  open: number;
  /** Re-askable mistakes left for the next drill (over the cap). */
  later: number;
  /** Mistakes that could not be re-asked here, by reason (most first). */
  skipped: { reason: SkipReason; count: number }[];
  skippedTotal: number;
  /** "Practise more of this type": the filtered hub, the lesson or the source. */
  more: DrillLink | null;
}

/** How one mistake is re-asked: from the original question or exercise when loaded, else from the log's text. */
export function reaskMistake(m: MistakeEntry, sources: DrillSources): Reask {
  const id = `drill:${m.key}`;
  const question = sources.questions?.get(m.key);
  if (question) return questionExercise(question.group, question.item, id, m.prompt);
  const original = sources.exercises?.get(m.key);
  if (original) return { exercise: { ...original, id, extras: { ...original.extras, tag: tagOf(m) || original.extras?.tag } } as PracticeExercise };
  return storedExercise(m, id);
}

/** Where to practise more of this type once the drill is done. */
export function practiseMore(kind: ActivityKind, tag: string, newest: MistakeEntry | undefined): DrillLink | null {
  if ((kind === 'reading' || kind === 'listening') && isQuestionType(tag)) {
    return { to: `/${kind}?type=${encodeURIComponent(tag)}`, label: `More ${tagLabel(tag).toLowerCase()} in ${kindLabel(kind)}` };
  }
  if (!newest) return null;
  const to = routeFor(kind, newest.refId);
  if (!to || to === '/') return null;
  return { to, label: newest.title ? `Practise ${newest.title}` : `More ${kindLabel(kind).toLowerCase()} practice` };
}

const SKIP_ORDER: readonly SkipReason[] = ['needs-text', 'needs-options', 'needs-map', 'several-answers', 'no-answer'];

/**
 * Build the drill: up to `DRILL_MAX_OWN` of the learner's open mistakes of this type that can be re-asked (newest
 * first), topped up with fresh items to `DRILL_TARGET` when the sources have any. `seed` picks the fresh items.
 */
export function buildDrill(mistakes: readonly MistakeEntry[], kind: ActivityKind, tag: string, sources: DrillSources = {}, seed = 'drill'): DrillPlan {
  const open = openOfType(mistakes, kind, tag);
  const items: DrillItem[] = [];
  const skipped = new Map<SkipReason, number>();
  let later = 0;
  for (const m of open) {
    const reask = reaskMistake(m, sources);
    if ('skip' in reask) {
      skipped.set(reask.skip, (skipped.get(reask.skip) ?? 0) + 1);
      continue;
    }
    if (items.length >= DRILL_MAX_OWN) {
      later += 1;
      continue;
    }
    items.push({ exercise: reask.exercise, origin: 'mistake', key: m.key, kind, refId: m.refId, title: m.title, tag });
  }
  const own = items.length;

  // Part 2: fresh items the learner has no open mistake on, never one already in the drill.
  const logged = new Set(mistakes.filter((m) => !m.resolved).map((m) => m.key));
  const room = Math.max(0, DRILL_TARGET - own);
  const seen = new Set<string>();
  const candidates = (sources.fresh ?? []).filter((f) => {
    if (logged.has(f.key) || seen.has(f.key)) return false;
    seen.add(f.key);
    return true;
  });
  for (const f of shuffle(candidates, `${seed}|${kind}|${tag}`).slice(0, room)) {
    items.push({ exercise: { ...f.exercise, id: `fresh:${f.key}` } as PracticeExercise, origin: 'fresh', key: f.key, kind, refId: f.refId, title: f.title, tag });
  }

  const skippedList = SKIP_ORDER.filter((r) => skipped.has(r)).map((reason) => ({ reason, count: skipped.get(reason) ?? 0 }));
  return {
    kind,
    tag,
    label: tagLabel(tag),
    items,
    own,
    fresh: items.length - own,
    open: open.length,
    later,
    skipped: skippedList,
    skippedTotal: skippedList.reduce((sum, s) => sum + s.count, 0),
    more: practiseMore(kind, tag, open[0]),
  };
}

function skipPart(reason: SkipReason, count: number): string {
  const s = count === 1 ? 's' : '';
  switch (reason) {
    case 'needs-text':
      return `${count} that need${s} the passage or recording`;
    case 'needs-options':
      return `${count} whose answer options were not saved`;
    case 'needs-map':
      return `${count} that need${s} the map`;
    case 'several-answers':
      return `${count} with more than one right answer`;
    case 'no-answer':
      return `${count} with no saved answer`;
  }
}

/** One sentence on what was left out of part 1, or `null` when nothing was. */
export function skipNote(plan: Pick<DrillPlan, 'skipped' | 'skippedTotal'>): string | null {
  const n = plan.skippedTotal;
  if (n === 0) return null;
  const parts = plan.skipped.map((s) => skipPart(s.reason, s.count));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `Skipped ${list}. Retry ${n === 1 ? 'it' : 'them'} in the full set with Practise again in the log.`;
}

/* ------------------------------------------------------------------ the result */

export interface DrillOutcome {
  /** First-pass score over the whole drill. */
  correct: number;
  total: number;
  /** Own mistakes answered right first time: these leave the open log. */
  cleared: DrillItem[];
  /** Own mistakes still wrong. */
  stillOpen: DrillItem[];
  /** Fresh items answered wrong (logged as new mistakes). */
  freshWrong: { item: DrillItem; given: string; expected: string }[];
}

/** Read the runner's result against the plan: what was cleared, what stays open, which fresh items to log. */
export function drillOutcome(plan: Pick<DrillPlan, 'items'>, result: Pick<RunnerResult, 'answers'>): DrillOutcome {
  const byId = new Map(plan.items.map((i) => [i.exercise.id, i]));
  const outcome: DrillOutcome = { correct: 0, total: 0, cleared: [], stillOpen: [], freshWrong: [] };
  for (const a of result.answers) {
    if (a.round !== 'main') continue;
    const item = byId.get(a.exercise.id);
    if (!item) continue;
    outcome.total += 1;
    if (a.correct) outcome.correct += 1;
    if (item.origin === 'mistake') (a.correct ? outcome.cleared : outcome.stillOpen).push(item);
    else if (!a.correct) outcome.freshWrong.push({ item, given: a.skipped ? '(skipped)' : a.given, expected: a.expected });
  }
  return outcome;
}

/** A wrong fresh answer as a mistakes-log entry, filed under its own lesson or set like any other practice. */
export function freshMistake(f: DrillOutcome['freshWrong'][number]): Omit<MistakeEntry, 'at' | 'resolved'> {
  const ex = f.item.exercise;
  return {
    key: f.item.key,
    kind: f.item.kind,
    refId: f.item.refId,
    title: f.item.title,
    tag: f.item.tag,
    prompt: promptText(ex),
    given: f.given,
    expected: f.expected || answerText(ex),
    explanation: ex.explanation ?? '',
  };
}
