/**
 * The one thing the dashboard's "Continue" button does. In order:
 *   1. a half-finished set or an unfinished draft (resume),
 *   2. for a brand-new learner, the first of the starter steps (read the format guide, a first passage, 10 words),
 *   3. the first unfinished block of today's plan (when a plan is passed in),
 *   4. today's unfinished quest that is closest to done,
 *   5. the next step of the learning path,
 *   6. a set in the learner's focus (weakest, or not yet tried) skill.
 * Pure: everything comes in through `HomeCtx`.
 */
import { continueSuggestions, focusSkill, type ActivityKind, type QuestToday } from '@/store';
import type { DailyPlan } from './dailyPlan';
import { countDone, nextActivity, nextDeck, readingFor, task1For } from './activities';
import type { Activity, HomeCtx } from './types';

export type StepReason = 'resume' | 'draft' | 'start' | 'plan' | 'quest' | 'path' | 'focus';

export interface NextStep extends Activity {
  reason: StepReason;
  /** Why this is next, e.g. "Pick up where you left off". */
  lead: string;
  /** The button label: "Start here" for a new learner, "Start" for a fresh plan, otherwise "Continue". */
  cta: string;
  /** The plan block this step opens, for `reason: 'plan'`. */
  blockId?: string;
}

export interface PathStep {
  id: string;
  /** What to do, in plain words: "Try your first reading passage". */
  label: string;
  /** Second line: what exactly opens, and how long it takes. */
  detail: string;
  activity: Activity;
  done: boolean;
}

const SKILL_LABEL: Record<'listening' | 'reading' | 'writing' | 'speaking', string> = {
  listening: 'Listening',
  reading: 'Reading',
  writing: 'Writing',
  speaking: 'Speaking',
};

/** The format guide every new learner should read first; any overview article stands in if it is missing. */
function formatArticle(ctx: HomeCtx) {
  const list = ctx.bank.articles;
  return list.find((a) => a.id === 'overview-format') ?? list.find((a) => a.section === 'overview') ?? list[0];
}

const anyOf = (ctx: HomeCtx, kind: ActivityKind) => ctx.attempts.some((a) => a.kind === kind);

/**
 * The guided route the dashboard follows when there is no quest to chase. The first three are the "first steps"
 * shown to new learners. A step counts as done when the learner has done that kind of thing at least once.
 */
export function pathSteps(ctx: HomeCtx): PathStep[] {
  const steps: PathStep[] = [];
  const article = formatArticle(ctx);
  if (article) {
    steps.push({
      id: 'format',
      label: `Read “${article.title}”`,
      detail: `Guide article · ${article.minutes} min read`,
      activity: { kind: 'guide', id: article.id, title: article.title, route: `/guide/article/${article.id}`, meta: `${article.minutes} min read` },
      done: ctx.done[`guide/${article.id}`] !== undefined,
    });
  }
  const readings = readingFor(ctx.bank, ctx.module);
  const easiest = [...readings].sort((a, b) => a.difficulty - b.difficulty)[0];
  if (easiest) {
    const noun = easiest.module === 'general' ? 'reading section' : 'reading passage';
    steps.push({
      id: 'reading',
      label: `Try your first ${noun}`,
      detail: `${easiest.title} · ${easiest.questions} questions`,
      activity: { kind: 'reading', id: easiest.id, title: easiest.title, route: `/reading/${easiest.id}`, meta: `${easiest.questions} questions · about 20 min` },
      done: anyOf(ctx, 'reading') || countDone(ctx, 'reading', readings.map((r) => r.id)) > 0,
    });
  }
  const deck = nextDeck(ctx);
  if (deck) {
    steps.push({
      id: 'words',
      label: 'Learn 10 words',
      detail: `${deck.title} · about 5 min`,
      activity: { kind: 'vocabulary', id: deck.id, title: deck.title, route: `/vocabulary/learn/${deck.id}`, meta: 'Flashcards · about 5 min' },
      done: ctx.srs.total >= 10,
    });
  }
  const later: { id: string; kind: ActivityKind; label: string; done: boolean; activity: Activity }[] = [];
  const listening = nextActivity(ctx, 'listening');
  if (listening.id) later.push({ id: 'listening', kind: 'listening', label: 'Listen to your first recording', activity: listening, done: anyOf(ctx, 'listening') });
  const grammar = nextActivity(ctx, 'grammar');
  if (grammar.id) later.push({ id: 'grammar', kind: 'grammar', label: 'Take a grammar lesson', activity: grammar, done: anyOf(ctx, 'grammar') || countDone(ctx, 'grammar', ctx.bank.grammar.map((g) => g.id)) > 0 });
  const speaking = nextActivity(ctx, 'speaking');
  if (speaking.id) later.push({ id: 'speaking', kind: 'speaking', label: 'Answer some speaking questions', activity: speaking, done: anyOf(ctx, 'speaking') });
  const t1 = task1For(ctx.bank, ctx.module);
  const firstTask1 = t1.items[0];
  if (firstTask1) {
    const letter = t1.kind === 'letter';
    later.push({
      id: 'task1',
      kind: 'writing',
      label: letter ? 'Write your first letter' : 'Write your first Task 1 report',
      activity: { kind: 'writing', id: firstTask1.id, title: firstTask1.title, route: `/writing/${letter ? 'letter' : 'task1'}/${firstTask1.id}`, meta: '150 words · 20 min' },
      done: countDone(ctx, 'writing', t1.items.map((i) => i.id)) > 0,
    });
  }
  const firstTask2 = ctx.bank.task2[0];
  if (firstTask2) {
    later.push({
      id: 'task2',
      kind: 'writing',
      label: 'Write your first essay',
      activity: { kind: 'writing', id: firstTask2.id, title: firstTask2.title, route: `/writing/task2/${firstTask2.id}`, meta: '250 words · 40 min' },
      done: countDone(ctx, 'writing', ctx.bank.task2.map((i) => i.id)) > 0,
    });
  }
  const mock = nextActivity(ctx, 'mock');
  if (mock.id) later.push({ id: 'mock', kind: 'mock', label: 'Sit a full mock test', activity: mock, done: anyOf(ctx, 'mock') });
  return [...steps, ...later.map(({ id, label, activity, done }) => ({ id, label, detail: `${activity.title} · ${activity.meta}`, activity, done }))];
}

/** The three steps shown to a new learner. */
export function firstSteps(ctx: HomeCtx): PathStep[] {
  return pathSteps(ctx).slice(0, 3);
}

/** Show the "first steps" card while one of them is still open and the learner is still finding their feet. */
export function showFirstSteps(ctx: HomeCtx): boolean {
  const steps = firstSteps(ctx);
  return steps.length > 0 && steps.some((s) => !s.done) && ctx.attempts.length < 5;
}

/** Where a quest is best worked on: a concrete item of its skill, or the focus skill for "any practice" quests. */
export function questActivity(ctx: HomeCtx, q: QuestToday): Activity {
  const kind = q.quest.kind;
  if (kind === 'any') return focusActivity(ctx);
  return nextActivity(ctx, kind);
}

export function focusActivity(ctx: HomeCtx): Activity {
  return nextActivity(ctx, focusSkill(ctx.bands, ctx.targetBand));
}

/** The unfinished quest to suggest: the one closest to done (the earlier one on a tie). */
export function questToChase(quests: readonly QuestToday[]): QuestToday | undefined {
  return quests
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => !q.done)
    .sort((a, b) => b.q.pct - a.q.pct || a.i - b.i)[0]?.q;
}

export function computeNextStep(ctx: HomeCtx, plan?: DailyPlan | null): NextStep {
  const open = continueSuggestions(ctx, 6).find((s) => s.reason === 'resume' || s.reason === 'draft');
  if (open && open.kind) {
    return {
      kind: open.kind,
      id: open.refId,
      title: open.title || 'Your unfinished activity',
      route: open.route,
      meta: open.note,
      reason: open.reason === 'draft' ? 'draft' : 'resume',
      lead: open.reason === 'draft' ? 'Finish your draft' : 'Pick up where you left off',
      cta: 'Continue',
    };
  }

  if (ctx.attempts.length === 0) {
    const first = firstSteps(ctx).find((s) => !s.done);
    if (first) return { ...first.activity, reason: 'start', lead: 'Your first step', cta: 'Start here' };
  }

  const block = plan?.blocks.find((b) => !b.done);
  if (plan && block) {
    return {
      ...block.activity,
      title: block.title,
      route: block.route,
      meta: `${block.minutes} min · ${block.detail}`,
      reason: 'plan',
      lead: "Today's plan",
      cta: plan.doneCount === 0 ? 'Start' : 'Continue',
      blockId: block.id,
    };
  }

  const quest = questToChase(ctx.quests);
  if (quest) return { ...questActivity(ctx, quest), reason: 'quest', lead: `Today's quest: ${quest.quest.title}`, cta: 'Continue' };

  const step = pathSteps(ctx).find((s) => !s.done);
  if (step) return { ...step.activity, reason: 'path', lead: 'Next on your learning path', cta: 'Continue' };

  const skill = focusSkill(ctx.bands, ctx.targetBand);
  const lead = ctx.bands[skill] === null ? `Time to try ${SKILL_LABEL[skill]}` : `Your focus skill: ${SKILL_LABEL[skill]}`;
  return { ...nextActivity(ctx, skill), reason: 'focus', lead, cta: 'Continue' };
}
