/**
 * The speaking test simulator as data: which topics and card to use (a seeded plan from the manifest), and the
 * ordered steps the examiner walks through, with the examiner's words for each. Pure, so the whole interview can
 * be tested without speech or a microphone. Timings follow docs/research/speaking.md 1.2.
 */
import type { CueCard, CueCardEntry, Part1Entry, SpeakingPart1 } from '@/content';
import { shuffle } from '@/lib/random';
import { cueSubject, lowerFirst } from './topics';

export type SimPart = 1 | 2 | 3;
/** The learner's first Part 1 frame: examiners open with work or study, or with home / hometown. */
export type FirstFrame = 'any' | 'work' | 'study' | 'home';

export const EXAMINER_NAME = 'Nimbus';

/** Seconds allowed for one answer before the examiner moves on (the real examiner interrupts long answers). */
export const ANSWER_LIMITS = { warmUp: 20, part1: 40, followUp: 30, part3: 75, longTurn: 120, longTurnMin: 60, prep: 60 } as const;

export interface InterviewPlan {
  /** Part 1 topic ids, the opening frame first. */
  part1: string[];
  /** Questions to ask per Part 1 topic, in the same order as `part1`. */
  perTopic: number[];
  /** Part 2 card, or null when the bank has no cue cards (the test is then Part 1 only). */
  cueId: string | null;
  seed: number;
}

const HOME_FRAMES = ['p1-hometown', 'p1-your-home', 'p1-the-area'];

/** Choose three Part 1 topics (one opening frame, two everyday topics) and a cue card. Null when there are no topics. */
export function planInterview(
  bank: { part1: readonly Pick<Part1Entry, 'id' | 'frame'>[]; cueCards: readonly Pick<CueCardEntry, 'id'>[] },
  options: { seed: number; first?: FirstFrame; cueId?: string | null },
): InterviewPlan | null {
  const { seed, first = 'any' } = options;
  if (bank.part1.length === 0) return null;
  const core = bank.part1.filter((e) => e.frame === 'core');
  const wanted =
    first === 'work' ? core.filter((e) => e.id === 'p1-work')
    : first === 'study' ? core.filter((e) => e.id === 'p1-study')
    : first === 'home' ? core.filter((e) => HOME_FRAMES.includes(e.id))
    : core;
  const openingPool = wanted.length > 0 ? wanted : core.length > 0 ? core : bank.part1;
  const opening = shuffle(openingPool, `${seed}:opening`)[0];
  const others = shuffle(bank.part1.filter((e) => e.frame !== 'core' && e.id !== opening?.id), `${seed}:topics`);
  // A tiny bank may have no general topics: fill with other core frames rather than running short.
  const fill = others.length >= 2 ? others : [...others, ...shuffle(core.filter((e) => e.id !== opening?.id), `${seed}:fill`)];
  const part1 = [opening, ...fill.slice(0, 2)].filter((e): e is NonNullable<typeof e> => Boolean(e)).map((e) => e.id);
  const chosen = options.cueId && bank.cueCards.some((c) => c.id === options.cueId) ? options.cueId : null;
  const cueId = chosen ?? shuffle(bank.cueCards, `${seed}:cue`)[0]?.id ?? null;
  return { part1, perTopic: part1.map((_, i) => (i === 0 ? 4 : 3)), cueId, seed };
}

/* ------------------------------------------------------------------ steps */

interface StepBase {
  id: string;
  part: SimPart;
  /** Everything the examiner says at this step (read aloud). */
  say: string;
  /** Lead-in words before the question, shown smaller in the caption. */
  lead?: string;
}

export interface AskStep extends StepBase {
  kind: 'ask';
  question: string;
  maxSeconds: number;
  /** The opening name check: practised but never assessed. */
  warmUp?: boolean;
  /** Part 1 topic name, or "Follow-up" / the Part 3 function. */
  label: string;
  sample?: string;
}

export interface PrepStep extends StepBase { kind: 'prep'; part: 2 }
export interface LongTurnStep extends StepBase { kind: 'long-turn'; part: 2; minSeconds: number; maxSeconds: number }
export interface EndStep extends StepBase { kind: 'end' }

export type InterviewStep = AskStep | PrepStep | LongTurnStep | EndStep;

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

const joinSay = (lead: string | undefined, question: string) => (lead ? `${lead} ${question}` : question);

/** Every step of the interview, in order, with the examiner's script. Topics missing from `topics` are skipped. */
export function buildInterview(plan: InterviewPlan, topics: readonly SpeakingPart1[], card: CueCard | null, hour = 9): InterviewStep[] {
  const steps: InterviewStep[] = [];
  const warmLead = `${greeting(hour)}. My name is ${EXAMINER_NAME}, and I'll be your examiner today.`;
  const warmQ = 'Could you tell me your full name, please? And what should I call you?';
  steps.push({ kind: 'ask', id: 'p1-warm-up', part: 1, lead: warmLead, question: warmQ, say: joinSay(warmLead, warmQ), maxSeconds: ANSWER_LIMITS.warmUp, warmUp: true, label: 'Introduction' });

  const byId = new Map(topics.map((t) => [t.id, t]));
  let first = true;
  plan.part1.forEach((id, ti) => {
    const topic = byId.get(id);
    if (!topic) return;
    const count = Math.max(1, plan.perTopic[ti] ?? 3);
    topic.questions.slice(0, count).forEach((q, qi) => {
      let lead: string | undefined;
      if (qi === 0) {
        const name = lowerFirst(topic.topic);
        lead = first
          ? `Thank you. Now, in this first part of the test, I'd like to ask you some questions about yourself. Let's talk about ${name}.`
          : `Now let's move on to talk about ${name}.`;
        first = false;
      }
      steps.push({ kind: 'ask', id: `p1-${topic.id}-${qi}`, part: 1, lead, question: q.q, say: joinSay(lead, q.q), maxSeconds: ANSWER_LIMITS.part1, label: topic.topic, sample: q.sample });
    });
  });

  if (card) {
    const task = /^describe\b/i.test(card.title) ? `I'd like you to ${lowerFirst(card.title)}` : `Your topic is: ${card.title}`;
    steps.push({
      kind: 'prep',
      id: 'p2-prep',
      part: 2,
      say: `Thank you. Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish. Here is your topic. ${task}`,
    });
    steps.push({
      kind: 'long-turn',
      id: 'p2-talk',
      part: 2,
      say: "All right? Remember, you have one to two minutes for this, so don't worry if I stop you. I'll tell you when the time is up. Can you start speaking now, please?",
      minSeconds: ANSWER_LIMITS.longTurnMin,
      maxSeconds: ANSWER_LIMITS.longTurn,
    });
    const follow = card.followUps[0];
    if (follow) {
      steps.push({ kind: 'ask', id: 'p2-follow-up', part: 2, lead: 'Thank you.', question: follow, say: `Thank you. ${follow}`, maxSeconds: ANSWER_LIMITS.followUp, label: 'Follow-up' });
    }
    card.part3.slice(0, 5).forEach((q, i) => {
      const lead = i === 0 ? `Thank you. We've been talking about ${cueSubject(card.title)}, and I'd like to discuss with you some more general questions related to this.` : undefined;
      steps.push({ kind: 'ask', id: `p3-${i}`, part: 3, lead, question: q.q, say: joinSay(lead, q.q), maxSeconds: ANSWER_LIMITS.part3, label: q.function, sample: q.sample });
    });
  }

  steps.push({ kind: 'end', id: 'end', part: card ? 3 : 1, say: 'Thank you. That is the end of the speaking test.' });
  return steps;
}

/** Parts present in an interview, for the stepper ("Part 1", "Part 2", "Part 3"). */
export function partsOf(steps: readonly InterviewStep[]): SimPart[] {
  return [...new Set(steps.filter((s) => s.kind !== 'end').map((s) => s.part))].sort();
}

/** Rough length of the whole test in seconds (examiner speech at ~2.6 words a second plus typical answers). */
export function estimateInterviewSeconds(steps: readonly InterviewStep[]): number {
  let total = 0;
  for (const s of steps) {
    total += Math.round(s.say.split(/\s+/).length / 2.6);
    if (s.kind === 'ask') total += s.warmUp ? 8 : s.part === 3 ? 40 : 18;
    if (s.kind === 'prep') total += ANSWER_LIMITS.prep;
    if (s.kind === 'long-turn') total += 105;
  }
  return total;
}
