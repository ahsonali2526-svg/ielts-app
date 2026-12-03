/**
 * What the content bank knows about an item, so the stores can turn a bare `kind/refId` key into a title and a route
 * (the "Continue" rail, the history list, a mistakes entry) without every screen looking it up again.
 *
 *   catalogueItem('writing', 't2-education-1');   // { section: 'task2', title: 'Replacing exams ...', route: '/writing/task2/t2-education-1' }
 *
 * It reads the light generated manifest only (ids and titles), never the content files themselves.
 */
import type { Manifest } from '@/content/manifest';
import manifestJson from '@/content/generated/manifest.json';
import type { ActivityKind } from '@/lib/gamification';

export type CatalogueSection =
  | 'reading' | 'listening' | 'deck' | 'confused' | 'spelling' | 'paraphrase' | 'grammar' | 'mistakes' | 'task1' | 'letter'
  | 'task2' | 'sample' | 'part1' | 'cue' | 'pronunciation' | 'article' | 'faq' | 'myths' | 'tips' | 'plan' | 'mock';

export interface CatalogueItem {
  section: CatalogueSection;
  id: string;
  title: string;
  route: string;
}

/** Which manifest sections an activity kind can point at, in lookup order. */
const SECTIONS_FOR: Record<ActivityKind, readonly CatalogueSection[]> = {
  reading: ['reading'],
  listening: ['listening'],
  writing: ['task2', 'task1', 'letter', 'sample'],
  speaking: ['part1', 'cue', 'pronunciation'],
  vocabulary: ['deck', 'confused', 'spelling', 'paraphrase'],
  grammar: ['grammar', 'mistakes'],
  mock: ['mock'],
  game: [],
  guide: ['article', 'faq', 'myths', 'tips', 'plan'],
};

type Row = { id?: unknown; title?: unknown; topic?: unknown; module?: unknown; number?: unknown };

function rows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter((row): row is Row => typeof row === 'object' && row !== null && typeof (row as Row).id === 'string') : [];
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

let index: Map<string, CatalogueItem> | null = null;

/** Built on first use: a few hundred small entries. */
function build(): Map<string, CatalogueItem> {
  const m = manifestJson as unknown as Partial<Record<keyof Manifest, unknown>>;
  const map = new Map<string, CatalogueItem>();
  const add = (section: CatalogueSection, list: unknown, route: (id: string) => string, title: (row: Row) => string = (row) => text(row.title)) => {
    for (const row of rows(list)) {
      const id = row.id as string;
      const key = `${section}|${id}`;
      if (!map.has(key)) map.set(key, { section, id, title: title(row), route: route(id) });
    }
  };
  add('reading', m.reading, (id) => `/reading/${id}`);
  add('listening', m.listening, (id) => `/listening/${id}`);
  add('deck', m.vocabDecks, (id) => `/vocabulary/deck/${id}`);
  add('confused', m.confused, () => '/vocabulary/confused');
  add('spelling', m.spelling, () => '/vocabulary/spelling');
  add('paraphrase', m.paraphrase, () => '/vocabulary/paraphrase');
  add('grammar', m.grammar, (id) => `/grammar/${id}`);
  add('mistakes', m.mistakes, () => '/grammar/mistakes');
  add('task1', m.task1, (id) => `/writing/task1/${id}`);
  add('letter', m.letters, (id) => `/writing/letter/${id}`);
  add('task2', m.task2, (id) => `/writing/task2/${id}`);
  add('sample', m.bandSamples, (id) => `/writing/samples/${id}`);
  add('part1', m.part1, (id) => `/speaking/part1/${id}`, (row) => text(row.title) || text(row.topic));
  add('cue', m.cueCards, (id) => `/speaking/cue/${id}`);
  add('pronunciation', m.pronunciation, () => '/speaking/pronunciation');
  add('article', m.articles, (id) => `/guide/article/${id}`);
  add('faq', m.faq, () => '/guide/faq');
  add('myths', m.myths, () => '/guide/myths');
  add('tips', m.tips, () => '/guide');
  add('plan', m.studyPlans, () => '/tools/study-plan');
  add('mock', m.mockTests, (id) => `/mock/${id}`, (row) => {
    const number = typeof row.number === 'number' ? ` ${row.number}` : '';
    return `${row.module === 'general' ? 'General Training' : 'Academic'} mock test${number}`;
  });
  return map;
}

/** Look an item up by the kind of activity and its id. A `task2/` style prefix on the id is understood too. */
export function catalogueItem(kind: ActivityKind | null, refId: string): CatalogueItem | undefined {
  if (!kind || !refId) return undefined;
  index ??= build();
  const slash = refId.lastIndexOf('/');
  const ids = slash < 0 ? [refId] : [refId, refId.slice(slash + 1)];
  for (const id of ids) {
    for (const section of SECTIONS_FOR[kind]) {
      const hit = index.get(`${section}|${id}`);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** The content bank's title for an item, or '' when the item is not in the bank (yet). */
export function itemTitle(kind: ActivityKind | null, refId: string): string {
  return catalogueItem(kind, refId)?.title ?? '';
}
