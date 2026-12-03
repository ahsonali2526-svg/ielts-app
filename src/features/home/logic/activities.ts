/**
 * "What should I open next in this skill?" Each helper walks the content bank in a sensible order (test, then part;
 * easy lessons first) and returns the first item the learner has not touched. When everything has been tried it
 * offers the weakest attempt again, and when the bank has nothing for a skill it falls back to the section hub,
 * so the dashboard always has somewhere useful to send the learner.
 */
import type { ActivityKind } from '@/store';
import type { Activity, Bank, HomeCtx } from './types';

type Ctx = Pick<HomeCtx, 'bank' | 'module' | 'best' | 'done' | 'inProgress' | 'srs'>;

const HUBS: Record<ActivityKind, { title: string; route: string }> = {
  listening: { title: 'Listening practice', route: '/listening' },
  reading: { title: 'Reading practice', route: '/reading' },
  writing: { title: 'Writing practice', route: '/writing' },
  speaking: { title: 'Speaking practice', route: '/speaking' },
  vocabulary: { title: 'Vocabulary', route: '/vocabulary' },
  grammar: { title: 'Grammar lessons', route: '/grammar' },
  mock: { title: 'Mock tests', route: '/mock' },
  game: { title: 'Word games', route: '/games' },
  guide: { title: 'The IELTS guide', route: '/guide' },
};

export function hub(kind: ActivityKind): Activity {
  return { kind, id: '', title: HUBS[kind].title, route: HUBS[kind].route, meta: kind === 'game' ? 'Quick, fun practice' : 'Choose what to practise' };
}

/** Has the learner finished, scored or started this item? */
export function touched(ctx: Pick<HomeCtx, 'best' | 'done' | 'inProgress'>, kind: ActivityKind, id: string): boolean {
  const key = `${kind}/${id}`;
  return ctx.done[key] !== undefined || ctx.best[key] !== undefined || ctx.inProgress[key] !== undefined;
}

/** How many of `ids` the learner has finished or scored. */
export function countDone(ctx: Pick<HomeCtx, 'best' | 'done'>, kind: ActivityKind, ids: readonly string[]): number {
  let n = 0;
  for (const id of ids) if (ctx.done[`${kind}/${id}`] !== undefined || ctx.best[`${kind}/${id}`] !== undefined) n += 1;
  return n;
}

/** First untouched item, else the one with the lowest best score, else the first. */
function firstFresh<T extends { id: string }>(ctx: Ctx, kind: ActivityKind, list: readonly T[]): T | undefined {
  const fresh = list.find((item) => !touched(ctx, kind, item.id));
  if (fresh) return fresh;
  let weakest: T | undefined;
  let low = Infinity;
  for (const item of list) {
    const pct = ctx.best[`${kind}/${item.id}`]?.pct ?? 0;
    if (pct < low) {
      low = pct;
      weakest = item;
    }
  }
  return weakest ?? list[0];
}

const byTestPart = (a: { test: number; part: number }, b: { test: number; part: number }) => a.test - b.test || a.part - b.part;

/** Reading sets for the learner's module (all of them if the module has none yet), in test order. */
export function readingFor(bank: Bank, module: HomeCtx['module']): Bank['reading'] {
  const mine = bank.reading.filter((r) => r.module === module);
  return [...(mine.length > 0 ? mine : bank.reading)].sort(byTestPart);
}

/** The Writing Task 1 list for the module: charts for Academic, letters for General Training. */
export function task1For(bank: Bank, module: HomeCtx['module']): { kind: 'task1' | 'letter'; items: { id: string; title: string }[] } {
  return module === 'general' && bank.letters.length > 0 ? { kind: 'letter', items: bank.letters } : { kind: 'task1', items: bank.task1 };
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
}

export function nextReading(ctx: Ctx): Activity {
  const set = firstFresh(ctx, 'reading', readingFor(ctx.bank, ctx.module));
  if (!set) return hub('reading');
  const part = set.module === 'general' ? `Section ${set.part}` : `Passage ${set.part}`;
  return { kind: 'reading', id: set.id, title: set.title, route: `/reading/${set.id}`, meta: `${part} · ${plural(set.questions, 'question')}` };
}

export function nextListening(ctx: Ctx): Activity {
  const set = firstFresh(ctx, 'listening', [...ctx.bank.listening].sort(byTestPart));
  if (!set) return hub('listening');
  return { kind: 'listening', id: set.id, title: set.title, route: `/listening/${set.id}`, meta: `Part ${set.part} · ${plural(set.questions, 'question')}` };
}

export function nextWriting(ctx: Ctx): Activity {
  const t1 = task1For(ctx.bank, ctx.module);
  const t2 = ctx.bank.task2;
  const done1 = countDone(ctx, 'writing', t1.items.map((i) => i.id));
  const done2 = countDone(ctx, 'writing', t2.map((i) => i.id));
  // Alternate between the tasks: whichever has fewer finished pieces comes next (Task 1 first, as it is shorter).
  const useTask2 = t1.items.length === 0 || (t2.length > 0 && done2 < done1);
  if (useTask2) {
    const item = firstFresh(ctx, 'writing', t2);
    if (item) return { kind: 'writing', id: item.id, title: item.title, route: `/writing/task2/${item.id}`, meta: 'Task 2 essay · 40 min' };
  } else {
    const item = firstFresh(ctx, 'writing', t1.items);
    if (item) {
      const letter = t1.kind === 'letter';
      return { kind: 'writing', id: item.id, title: item.title, route: `/writing/${letter ? 'letter' : 'task1'}/${item.id}`, meta: letter ? 'Task 1 letter · 20 min' : 'Task 1 report · 20 min' };
    }
  }
  return hub('writing');
}

export function nextSpeaking(ctx: Ctx): Activity {
  const topic = ctx.bank.part1.find((p) => !touched(ctx, 'speaking', p.id));
  if (topic) return { kind: 'speaking', id: topic.id, title: `Part 1: ${topic.topic}`, route: `/speaking/part1/${topic.id}`, meta: `${plural(topic.questions, 'question')} · about 5 min` };
  const card = firstFresh(ctx, 'speaking', ctx.bank.cueCards);
  if (card) return { kind: 'speaking', id: card.id, title: card.title, route: `/speaking/cue/${card.id}`, meta: 'Part 2 cue card · 3 to 4 min' };
  const any = ctx.bank.part1[0];
  if (any) return { kind: 'speaking', id: any.id, title: `Part 1: ${any.topic}`, route: `/speaking/part1/${any.id}`, meta: plural(any.questions, 'question') };
  return hub('speaking');
}

/** The first deck the learner has not opened yet (else the first deck). */
export function nextDeck(ctx: Pick<HomeCtx, 'bank' | 'srs'>): Bank['vocabDecks'][number] | undefined {
  return ctx.bank.vocabDecks.find((d) => !ctx.srs.decks.has(d.id)) ?? ctx.bank.vocabDecks[0];
}

export function nextVocabulary(ctx: Ctx): Activity {
  if (ctx.srs.due > 0) {
    return { kind: 'vocabulary', id: 'review', title: 'Review your words', route: '/vocabulary/review', meta: `${plural(ctx.srs.due, 'word')} ready for review` };
  }
  const deck = nextDeck(ctx);
  if (!deck) return hub('vocabulary');
  return { kind: 'vocabulary', id: deck.id, title: deck.title, route: `/vocabulary/learn/${deck.id}`, meta: `Learn new words · ${plural(deck.count, 'word')} in this deck` };
}

const LEVEL_LABEL = { foundation: 'Foundation', intermediate: 'Intermediate', advanced: 'Advanced' } as const;

export function nextGrammar(ctx: Ctx): Activity {
  const lesson = firstFresh(ctx, 'grammar', ctx.bank.grammar);
  if (!lesson) return hub('grammar');
  return { kind: 'grammar', id: lesson.id, title: lesson.title, route: `/grammar/${lesson.id}`, meta: `${LEVEL_LABEL[lesson.level]} lesson · ${plural(lesson.exercises, 'exercise')}` };
}

export function nextArticle(ctx: Ctx): Activity {
  const article = firstFresh(ctx, 'guide', ctx.bank.articles);
  if (!article) return hub('guide');
  return { kind: 'guide', id: article.id, title: article.title, route: `/guide/article/${article.id}`, meta: `${article.minutes} min read` };
}

export function nextMock(ctx: Ctx): Activity {
  const mine = ctx.bank.mockTests.filter((m) => m.module === ctx.module);
  const test = firstFresh(ctx, 'mock', mine.length > 0 ? mine : ctx.bank.mockTests);
  if (!test) return hub('mock');
  const name = `${test.module === 'general' ? 'General Training' : 'Academic'} mock test ${test.number}`;
  return { kind: 'mock', id: test.id, title: name, route: `/mock/${test.id}`, meta: 'All four papers · about 3 hours' };
}

/** The next concrete activity for a kind of practice. */
export function nextActivity(ctx: Ctx, kind: ActivityKind): Activity {
  switch (kind) {
    case 'listening':
      return nextListening(ctx);
    case 'reading':
      return nextReading(ctx);
    case 'writing':
      return nextWriting(ctx);
    case 'speaking':
      return nextSpeaking(ctx);
    case 'vocabulary':
      return nextVocabulary(ctx);
    case 'grammar':
      return nextGrammar(ctx);
    case 'guide':
      return nextArticle(ctx);
    case 'mock':
      return nextMock(ctx);
    case 'game':
      return hub('game');
  }
}
