/** Real content files for tests, validated by the frozen schema so the tests see exactly what the app sees. */
import { ListeningSet, ReadingSet } from '@/content/schema';
import type { ListeningSet as ListeningSetT, QuestionGroup, ReadingSet as ReadingSetT } from '@/content';

const readingFiles = import.meta.glob<unknown>('../../../content/data/reading/*.json', { eager: true, import: 'default' });
const listeningFiles = import.meta.glob<unknown>('../../../content/data/listening/*.json', { eager: true, import: 'default' });

export const READING: ReadingSetT[] = Object.entries(readingFiles).map(([, json]) => ReadingSet.parse(json));
export const LISTENING: ListeningSetT[] = Object.entries(listeningFiles).map(([, json]) => ListeningSet.parse(json));

/** One thing a fallback set must contain: a group of this type, or a group that passes this test. */
export type Need = QuestionGroup['type'] | ((g: QuestionGroup) => boolean);

const meets = (set: { groups: QuestionGroup[] }, needs: readonly Need[]) =>
  needs.every((need) => set.groups.some((g) => g.items.length > 0 && (typeof need === 'string' ? g.type === need : need(g))));
const questionsIn = (set: { groups: QuestionGroup[] }) => set.groups.reduce((s, g) => s + g.items.length, 0);

/**
 * The preferred real file by id. Content is rewritten over time (files come and go), so when the id is missing the
 * first real set that has every `need` is used instead, preferring a standard 13-question passage. Tests then keep
 * running against real content rather than breaking on a renamed file.
 */
function pick<T extends { id: string; groups: QuestionGroup[] }>(sets: readonly T[], id: string, needs: readonly Need[], kind: string): T {
  const exact = sets.find((s) => s.id === id && meets(s, needs));
  if (exact) return exact;
  const candidates = sets.filter((s) => meets(s, needs));
  const found = candidates.find((s) => questionsIn(s) === 13) ?? candidates[0];
  if (!found) throw new Error(`No ${kind} file ${id} and no fallback with what the test needs (have ${sets.map((s) => s.id).join(', ')})`);
  return found;
}

export function readingSet(id: string, needs: readonly Need[] = []): ReadingSetT {
  const prefix = id.slice(0, 2);
  const sameModule = READING.filter((s) => s.id.startsWith(prefix));
  return pick(sameModule.length ? sameModule : READING, id, needs, 'reading');
}

export function listeningSet(id: string, needs: readonly Need[] = []): ListeningSetT {
  return pick(LISTENING, id, needs, 'listening');
}

/** The first real group of a type, with the set it came from. */
export function groupOfType(type: QuestionGroup['type'], where: (g: QuestionGroup) => boolean = () => true): { group: QuestionGroup; setId: string } {
  for (const set of [...READING, ...LISTENING]) {
    const group = set.groups.find((g) => g.type === type && where(g));
    if (group) return { group, setId: set.id };
  }
  throw new Error(`No real group of type ${type}`);
}

/** Answers that copy the key (first accepted answer of every item). */
export function keyAnswers(groups: readonly QuestionGroup[]): Record<number, string> {
  return Object.fromEntries(groups.flatMap((g) => g.items.map((it) => [it.n, it.answer[0] ?? ''])));
}
