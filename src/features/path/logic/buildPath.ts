/**
 * The learning path: a pure function that turns the content manifest into 8 to 10 stages of 5 to 8 steps each, in a
 * sensible teaching order (know the test, foundations, the four skills, harder sets, exam skills, full mocks).
 *
 * Everything is derived from the manifest, so new content appears on the path by itself, and a step whose content
 * is missing is skipped (the path is always valid, even for an empty bank). Every step names the progress keys that
 * mark it done, using the same `${kind}/${refId}` keys the practice screens record (ARCHITECTURE.md section 8).
 */
import type { Manifest } from '@/content/manifest';
import type { SkillKey } from '@/ui';

export type PathModule = 'academic' | 'general';

/** What a step is, which decides its icon, colour and wording. */
export type PathNodeKind =
  | 'article' | 'tool' | 'deck' | 'grammar' | 'part1' | 'cue' | 'pronunciation' | 'simulator'
  | 'listening' | 'reading' | 'task1' | 'letter' | 'task2' | 'sample' | 'mock';

export interface PathNode {
  /** Unique within the path, stable across content updates (derived from the content id). */
  id: string;
  title: string;
  kind: PathNodeKind;
  /** Hash route that opens the step. */
  to: string;
  /** The progress key (`best` or `done`) that marks the step done. */
  doneKey: string;
  /** Other keys that also count (screens that record under a slightly different id). */
  altKeys?: string[];
  /**
   * Key prefixes that also count: any `best` or `done` key starting with one marks the step done (screens that record
   * one key per round, such as the pronunciation lab's `speaking/pairs-<set>`).
   */
  donePrefixes?: string[];
  /** Colour family of the step. */
  skill: SkillKey;
  /** Short extra line ("Part 1", "Bar chart", "Formal letter"). */
  meta?: string;
  /** Rough minutes, when the manifest knows. */
  minutes?: number;
}

export interface PathStage {
  id: string;
  /** 1-based position on the path. */
  number: number;
  title: string;
  blurb: string;
  skill: SkillKey;
  nodes: PathNode[];
}

/** The manifest sections the path reads; any of them may be missing or empty. */
export type PathManifest = Partial<Pick<Manifest,
  'articles' | 'vocabDecks' | 'grammar' | 'part1' | 'cueCards' | 'pronunciation' | 'listening' | 'reading' | 'task1'
  | 'letters' | 'task2' | 'bandSamples' | 'mockTests'>>;

export const MIN_NODES = 5;
export const MAX_NODES = 8;

/* ------------------------------------------------------------------ node factories */

type Article = NonNullable<PathManifest['articles']>[number];
type Deck = NonNullable<PathManifest['vocabDecks']>[number];
type Lesson = NonNullable<PathManifest['grammar']>[number];
type Listening = NonNullable<PathManifest['listening']>[number];
type Reading = NonNullable<PathManifest['reading']>[number];

const VISUAL_LABEL: Record<string, string> = {
  bar: 'Bar chart', line: 'Line graph', pie: 'Pie chart', table: 'Table', process: 'Process diagram', map: 'Maps', mixed: 'Two charts',
};
const ESSAY_LABEL: Record<string, string> = {
  opinion: 'Opinion essay', discussion: 'Discussion essay', 'advantages-disadvantages': 'Advantages and disadvantages',
  'problem-solution': 'Problem and solution', 'two-part': 'Two-part question', 'positive-negative': 'Positive or negative',
};
const TONE_LABEL: Record<string, string> = { formal: 'Formal letter', 'semi-formal': 'Semi-formal letter', informal: 'Informal letter' };
const LEVEL_LABEL: Record<string, string> = { foundation: 'Foundation', intermediate: 'Intermediate', advanced: 'Advanced' };

const articleNode = (a: Article): PathNode => ({
  id: `article-${a.id}`, title: a.title, kind: 'article', to: `/guide/article/${a.id}`, doneKey: `guide/${a.id}`,
  skill: 'guide', meta: a.minutes > 0 ? `${a.minutes} min read` : 'Short read', minutes: a.minutes,
});
const deckNode = (d: Deck): PathNode => ({
  id: `deck-${d.id}`, title: d.title, kind: 'deck', to: `/vocabulary/deck/${d.id}`, doneKey: `vocabulary/${d.id}`,
  skill: 'vocabulary', meta: `${d.count} words`,
});
const lessonNode = (g: Lesson): PathNode => ({
  id: `grammar-${g.id}`, title: g.title, kind: 'grammar', to: `/grammar/${g.id}`, doneKey: `grammar/${g.id}`,
  skill: 'grammar', meta: `${LEVEL_LABEL[g.level] ?? 'Grammar'} grammar`,
});
const listeningNode = (s: Listening, timed = false): PathNode => ({
  id: `listening-${s.id}${timed ? '-timed' : ''}`, title: timed ? `Timed: ${s.title}` : s.title, kind: 'listening',
  // Timed steps open the set in exam mode (one play, timed check); reading sets start timed by default.
  to: `/listening/${s.id}${timed ? '?mode=exam' : ''}`, doneKey: `listening/${s.id}`, skill: 'listening', meta: `Listening Part ${s.part}`,
  minutes: Math.max(1, Math.round(s.seconds / 60)),
});
const readingNode = (s: Reading, timed = false): PathNode => ({
  id: `reading-${s.id}${timed ? '-timed' : ''}`, title: timed ? `Timed: ${s.title}` : s.title, kind: 'reading',
  to: `/reading/${s.id}`, doneKey: `reading/${s.id}`, skill: 'reading',
  meta: s.module === 'general' ? `Reading Section ${s.part}` : `Reading Passage ${s.part}`, minutes: 20,
});
const toolNode = (id: string, title: string, to: string, meta: string): PathNode => ({
  id: `tool-${id}`, title, kind: 'tool', to, doneKey: `tools/${id}`, skill: 'guide', meta,
});

/* ------------------------------------------------------------------ picking helpers */

/** Items whose id is in `preferred` first (in that order), then the rest in manifest order. */
function preferring<T extends { id: string }>(list: readonly T[], preferred: readonly string[]): T[] {
  const byId = new Map(list.map((x) => [x.id, x]));
  const first = preferred.map((id) => byId.get(id)).filter((x): x is T => x !== undefined);
  const chosen = new Set(first.map((x) => x.id));
  return [...first, ...list.filter((x) => !chosen.has(x.id))];
}

const take = <T>(list: readonly T[], n: number): T[] => list.slice(0, Math.max(0, n));

const byTest = <T extends { test: number; part: number }>(a: T, b: T) => a.test - b.test || a.part - b.part;

/** Articles of one guide section, preferred ids first. */
function articles(m: PathManifest, section: string, preferred: readonly string[] = []): Article[] {
  return preferring((m.articles ?? []).filter((a) => a.section === section || preferred.includes(a.id)), preferred);
}

/* ------------------------------------------------------------------ stage definitions */

interface StageDef {
  id: string;
  title: string;
  blurb: string;
  skill: SkillKey;
  /** The steps in teaching order. */
  core: PathNode[];
  /** Used only to bring a thin stage up to MIN_NODES. */
  extra: PathNode[];
}

function stageDefs(m: PathManifest, module: PathModule): StageDef[] {
  const decks = m.vocabDecks ?? [];
  const lessons = m.grammar ?? [];
  const listening = [...(m.listening ?? [])].sort(byTest);
  const reading = [...(m.reading ?? [])].filter((r) => r.module === module).sort(byTest);
  const part1 = m.part1 ?? [];
  const cues = m.cueCards ?? [];
  const task2 = m.task2 ?? [];
  const samples = m.bandSamples ?? [];
  const mocks = [...(m.mockTests ?? [])].filter((t) => t.module === module).sort((a, b) => a.number - b.number);

  const listeningPart = (part: number) => listening.filter((s) => s.part === part);
  const readingPart = (part: number) => reading.filter((s) => s.part === part);
  const level = (lv: Lesson['level']) => lessons.filter((g) => g.level === lv);
  const topicDecks = decks.filter((d) => d.category === 'topic');
  const firstDeck = module === 'academic'
    ? (decks.find((d) => d.category === 'academic') ?? decks[0])
    : (preferring(topicDecks, ['topic-work', 'topic-family', 'topic-travel'])[0] ?? decks[0]);
  const corePart1 = preferring(part1.filter((p) => p.frame === 'core'), ['p1-work', 'p1-study', 'p1-hometown']);
  const anyPart1 = preferring(part1, ['p1-work', 'p1-hometown', 'p1-daily-routine', 'p1-food']);

  const part1Node = (p: (typeof part1)[number]): PathNode => ({
    id: `part1-${p.id}`, title: `Part 1: ${p.topic}`, kind: 'part1', to: `/speaking/part1/${p.id}`, doneKey: `speaking/${p.id}`,
    skill: 'speaking', meta: `${p.questions} questions`,
  });
  const cueNode = (c: (typeof cues)[number]): PathNode => ({
    id: `cue-${c.id}`, title: c.title, kind: 'cue', to: `/speaking/cue/${c.id}`, doneKey: `speaking/${c.id}`,
    skill: 'speaking', meta: 'Part 2 and 3',
  });
  const task2Node = (t: (typeof task2)[number]): PathNode => ({
    id: `task2-${t.id}`, title: t.title, kind: 'task2', to: `/writing/task2/${t.id}`, doneKey: `writing/${t.id}`,
    skill: 'writing', meta: ESSAY_LABEL[t.essayType] ?? 'Task 2 essay', minutes: 40,
  });
  const sampleNode = (s: (typeof samples)[number]): PathNode => ({
    id: `sample-${s.id}`, title: s.title, kind: 'sample', to: `/writing/samples/${s.id}`, doneKey: `writing/${s.id}`,
    skill: 'writing', meta: `Model answers, bands ${s.bands.join(', ')}`,
  });
  const mockNode = (t: (typeof mocks)[number]): PathNode => ({
    id: `mock-${t.id}`, title: `${module === 'general' ? 'General Training' : 'Academic'} mock test ${t.number}`, kind: 'mock',
    to: `/mock/${t.id}`, doneKey: `mock/${t.id}`, skill: 'mock', meta: 'Full test, about 3 hours', minutes: 165,
  });

  /* Essay types in teaching order: one of each, the first of its kind in the bank. */
  const essayOrder = ['opinion', 'discussion', 'advantages-disadvantages', 'problem-solution', 'two-part', 'positive-negative'];
  const essayTopics = new Set<string>();
  const essays = essayOrder
    .map((type) => {
      // A fresh topic for each essay type keeps the stage varied; any topic will do when the bank is small.
      const pick = task2.find((t) => t.essayType === type && !essayTopics.has(t.topic)) ?? task2.find((t) => t.essayType === type);
      if (pick) essayTopics.add(pick.topic);
      return pick;
    })
    .filter((t) => t !== undefined);

  /* Task 1: one of each visual (academic) or one of each tone (general). */
  const visualOrder = ['bar', 'line', 'pie', 'table', 'process', 'map', 'mixed'];
  const task1Nodes: PathNode[] = visualOrder
    .map((v) => (m.task1 ?? []).find((t) => t.visualType === v))
    .filter((t) => t !== undefined)
    .map((t) => ({
      id: `task1-${t.id}`, title: t.title, kind: 'task1', to: `/writing/task1/${t.id}`, doneKey: `writing/${t.id}`,
      skill: 'writing', meta: VISUAL_LABEL[t.visualType] ?? 'Task 1', minutes: 20,
    }));
  const letterNodes: PathNode[] = ['formal', 'semi-formal', 'informal']
    .flatMap((tone) => take((m.letters ?? []).filter((l) => l.tone === tone), tone === 'semi-formal' ? 1 : 2))
    .map((l) => ({
      id: `letter-${l.id}`, title: l.title, kind: 'letter', to: `/writing/letter/${l.id}`, doneKey: `writing/${l.id}`,
      skill: 'writing', meta: TONE_LABEL[l.tone] ?? 'Letter', minutes: 20,
    }));

  const pron = m.pronunciation ?? [];
  const pronNode: PathNode[] = pron.length
    ? [{
        id: 'pronunciation', title: pron[0]?.title ?? 'Pronunciation practice', kind: 'pronunciation', to: '/speaking/pronunciation',
        doneKey: `speaking/${pron[0]?.id ?? 'pronunciation'}`, altKeys: ['speaking/pronunciation', ...pron.map((p) => `speaking/${p.id}`)],
        // What the pronunciation lab records: a round of minimal pairs or word stress, a kept twister or shadowing line.
        donePrefixes: ['speaking/pairs-', 'speaking/stress-', 'speaking/twisters', 'speaking/shadowing'],
        skill: 'speaking', meta: 'Sounds and stress',
      }]
    : [];
  const hasSpeaking = part1.length > 0 || cues.length > 0;
  const simulator: PathNode[] = hasSpeaking
    ? [{ id: 'simulator', title: 'Speaking test simulator', kind: 'simulator', to: '/speaking/simulator', doneKey: 'speaking/simulator', skill: 'speaking', meta: 'Parts 1 to 3, timed' }]
    : [];

  /* A deck only joins the path when it exists; ids are tried in order. */
  const deck = (...ids: string[]): PathNode[] => {
    const d = ids.map((id) => decks.find((x) => x.id === id)).find((x) => x !== undefined);
    return d ? [deckNode(d)] : [];
  };
  const art = (section: string, preferred: string[], n: number) => take(articles(m, section, preferred), n).map(articleNode);
  /** One named article, or nothing when the bank does not have it. */
  const one = (id: string): PathNode[] => {
    const a = (m.articles ?? []).find((x) => x.id === id);
    return a ? [articleNode(a)] : [];
  };

  const isAcademic = module === 'academic';
  const usedTimed = new Set<string>();
  const timedReading = readingPart(2)[1] ?? readingPart(2)[0];
  const timedListening = listeningPart(3)[1] ?? listeningPart(4)[1];
  if (timedReading) usedTimed.add(timedReading.id);
  if (timedListening) usedTimed.add(timedListening.id);

  return [
    {
      id: 'know-the-test', title: 'Know the test', skill: 'guide',
      blurb: 'What IELTS looks like, how it is marked and what your band means.',
      core: [
        ...art('overview', ['overview-what-is-ielts', 'overview-format', 'overview-academic-vs-general', 'overview-scoring'], 4),
        toolNode('band-calculator', 'Try the band calculator', '/tools/band-calculator', 'See how scores become bands'),
        ...(firstDeck ? [deckNode(firstDeck)] : []),
      ],
      extra: [...art('study', ['study-how-long', 'study-plan-building'], 2), ...art('overview', [], 6)],
    },
    {
      id: 'foundations', title: 'Foundations', skill: 'grammar',
      blurb: 'The grammar and everyday words every answer is built on.',
      core: [
        ...take(preferring(level('foundation'), ['present-simple-and-continuous', 'past-simple-and-continuous', 'present-perfect-vs-past-simple', 'articles']), 3).map(lessonNode),
        ...take(preferring(topicDecks, ['topic-education', 'topic-work', 'topic-family', 'topic-travel']).filter((d) => d.id !== firstDeck?.id), 2).map(deckNode),
        ...take(corePart1.length ? corePart1 : anyPart1, 1).map(part1Node),
        ...art('vocabulary', ['vocabulary-how-to-learn'], 1),
      ],
      extra: [...take(level('foundation'), 6).map(lessonNode), ...take(topicDecks, 4).map(deckNode)],
    },
    {
      id: 'listening-basics', title: 'Listening basics', skill: 'listening',
      blurb: 'Hear the four parts, then try the friendly first two.',
      core: [
        ...art('listening', ['listening-overview', 'listening-form-completion', 'listening-spelling-numbers'], 3),
        ...take(listeningPart(1), 2).map((s) => listeningNode(s)),
        ...take(listeningPart(2), 2).map((s) => listeningNode(s)),
      ],
      extra: [...art('listening', ['listening-multiple-choice', 'listening-map-labelling'], 5), ...take(listeningPart(1), 3).map((s) => listeningNode(s))],
    },
    {
      id: 'reading-basics', title: 'Reading basics', skill: 'reading',
      blurb: 'Skim, scan and tackle the most common question types.',
      core: [
        ...art('reading', ['reading-overview', 'reading-skimming-scanning', 'reading-true-false-not-given', isAcademic ? 'reading-matching-headings' : 'reading-general-training'], 4),
        ...take(readingPart(1), 2).map((s) => readingNode(s)),
        ...take(readingPart(2).filter((s) => !usedTimed.has(s.id)), 1).map((s) => readingNode(s)),
      ],
      extra: [...art('reading', ['reading-matching-information', 'reading-completion'], 6), ...take(readingPart(1), 3).map((s) => readingNode(s))],
    },
    isAcademic
      ? {
          id: 'writing-task-1', title: 'Writing Task 1', skill: 'writing',
          blurb: 'Describe charts, tables, processes and maps in 150 words.',
          core: [
            ...art('writing', ['writing-task1-overview', 'writing-task1-data'], 2),
            ...deck('task1-trends'),
            ...take(task1Nodes, 4),
            ...one('writing-task1-process-maps'),
          ],
          extra: [...task1Nodes.slice(4), ...deck('task1-comparison-process-maps')],
        }
      : {
          id: 'writing-task-1', title: 'Writing Task 1: letters', skill: 'writing',
          blurb: 'Formal, semi-formal and informal letters, with the right tone.',
          core: [...one('writing-letters'), ...take(letterNodes, 5)],
          extra: [
            ...samples.filter((s) => s.task === 'letter').map(sampleNode),
            ...deck('linking-words', 'phrasal-verbs-everyday'),
            ...letterNodes.slice(5),
          ],
        },
    {
      id: 'writing-task-2', title: 'Writing Task 2', skill: 'writing',
      blurb: 'Plan, structure and write a clear 250-word essay.',
      core: [
        ...art('writing', ['writing-task2-structure', 'writing-essay-types', 'writing-planning'], 3),
        ...take(essays, 4).map(task2Node),
        ...deck('linking-words'),
      ],
      extra: [...take(essays.slice(4), 2).map(task2Node), ...art('writing', ['writing-coherence-cohesion'], 1)],
    },
    {
      id: 'speaking', title: 'Speaking', skill: 'speaking',
      blurb: 'Chat in Part 1, talk for two minutes, discuss in Part 3.',
      core: [
        ...art('speaking', ['speaking-overview', 'speaking-part-1'], 2),
        ...take(anyPart1.filter((p) => p.id !== (corePart1[0] ?? anyPart1[0])?.id), 1).map(part1Node),
        ...one('speaking-part-2'),
        ...take(cues, 1).map(cueNode),
        ...one('speaking-part-3'),
        ...pronNode,
        ...deck('speaking-phrases', 'idioms-speaking-1'),
      ],
      extra: [...take(cues.slice(1), 2).map(cueNode), ...art('speaking', ['speaking-fluency', 'speaking-pronunciation'], 3)],
    },
    {
      id: 'harder-sets', title: 'Harder sets', skill: 'vocabulary',
      blurb: 'Lectures, the longest passage and grammar for higher bands.',
      core: [
        ...take(listeningPart(3).filter((s) => !usedTimed.has(s.id)), 1).map((s) => listeningNode(s)),
        ...take(listeningPart(4).filter((s) => !usedTimed.has(s.id)), 1).map((s) => listeningNode(s)),
        ...take(readingPart(3), 2).map((s) => readingNode(s)),
        ...take(preferring(level('advanced'), ['participle-clauses', 'hedging', 'noun-phrases-and-nominalisation']), 2).map(lessonNode),
        ...deck(isAcademic ? 'collocations-academic-phrases' : 'collocations-verb-noun', 'collocations-verb-noun'),
      ],
      extra: [...take(preferring(level('intermediate'), ['complex-sentences', 'relative-clauses']), 3).map(lessonNode), ...deck('academic-02')],
    },
    {
      id: 'exam-skills', title: 'Exam skills', skill: 'games',
      blurb: 'See what each band looks like and practise against the clock.',
      core: [
        ...take(preferring(samples.filter((s) => s.task === (isAcademic ? 'task2' : 'letter')), []), 2).map(sampleNode),
        ...one('reading-time-management'),
        ...(timedReading ? [readingNode(timedReading, true)] : []),
        ...one('listening-traps'),
        ...(timedListening ? [listeningNode(timedListening, true)] : []),
        ...one('writing-common-mistakes'),
        ...simulator,
      ],
      extra: [...take(samples, 3).map(sampleNode), ...art('study', ['study-error-log'], 1)],
    },
    {
      id: 'full-mocks', title: 'Full mock tests', skill: 'mock',
      blurb: 'The real thing, start to finish. Then you are ready.',
      core: [
        ...one('study-mock-tests'),
        ...take(mocks, 3).map(mockNode),
        ...art('test-day', ['test-day-checklist', 'test-day-nerves'], 2),
      ],
      extra: [...mocks.slice(3, 5).map(mockNode), ...art('test-day', [], 3), ...art('study', ['study-band-7-roadmap'], 1)],
    },
  ];
}

/* ------------------------------------------------------------------ assembly */

/**
 * Build the path for one module. Steps are unique across the whole path (a later stage never repeats an earlier
 * step), each stage has at most MAX_NODES steps and is topped up to MIN_NODES from its extras where the bank allows;
 * a stage with no content behind it is left out, so an empty bank gives an empty list.
 */
export function buildPath(m: PathManifest, module: PathModule): PathStage[] {
  const used = new Set<string>();
  const stages: PathStage[] = [];
  for (const def of stageDefs(m, module)) {
    const nodes: PathNode[] = [];
    const add = (n: PathNode) => {
      if (nodes.length >= MAX_NODES || used.has(n.id) || used.has(n.doneKey)) return;
      used.add(n.id);
      used.add(n.doneKey);
      nodes.push(n);
    };
    def.core.forEach(add);
    for (const n of def.extra) {
      if (nodes.length >= MIN_NODES) break;
      add(n);
    }
    // A stage made only of app screens (no content behind them) would be a path to nowhere.
    if (!nodes.some((n) => n.kind !== 'tool' && n.kind !== 'simulator')) continue;
    stages.push({ id: def.id, number: stages.length + 1, title: def.title, blurb: def.blurb, skill: def.skill, nodes });
  }
  return stages;
}

/** Every step of the path in order. */
export const allNodes = (stages: readonly PathStage[]): PathNode[] => stages.flatMap((s) => s.nodes);
