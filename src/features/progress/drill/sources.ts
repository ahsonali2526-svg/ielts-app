/**
 * Loading what a type drill can use from the content bank (offline, lazy JSON chunks): the original reading and
 * listening questions behind the mistakes, the original grammar exercises, and fresh grammar items of the same type
 * from the same lessons (or the common-mistakes bank) for the top-up. Anything that fails to load is left out, so
 * the drill falls back to what the mistakes log stored.
 */
import { loadGrammar, loadListening, loadMistakes, loadReading, manifest, type GrammarLesson, type QuestionGroup, type QuestionItem } from '@/content';
import { fromMistakes, type PracticeExercise } from '@/engine/exercises';
import type { ActivityKind } from '@/lib/gamification';
import type { MistakeEntry } from '@/store';
import { MISTAKES_REF } from '@/features/grammar/logic';
import { QUICK_FIRE_TITLE } from '@/features/grammar/record';
import { exerciseId, questionNumber, type DrillSources, type FreshExercise } from './logic';

/** Extra lessons of the same category tried for fresh grammar items when the learner's own lessons run out. */
const EXTRA_LESSONS = 3;
const MISTAKE_PREFIX = 'mistake-';

const settle = <T>(p: Promise<T>): Promise<T | null> => p.then((v) => v, () => null);

async function questionSources(kind: 'reading' | 'listening', open: readonly MistakeEntry[]): Promise<DrillSources> {
  const list: readonly { id: string }[] = kind === 'reading' ? manifest.reading : manifest.listening;
  const load = (id: string): Promise<{ id: string; groups: QuestionGroup[] }> => (kind === 'reading' ? loadReading(id) : loadListening(id));
  const ids = [...new Set(open.map((m) => m.refId))].filter((id) => list.some((e) => e.id === id));
  const sets = await Promise.all(ids.map((id) => settle(load(id))));
  const byId = new Map(sets.filter((s) => s !== null).map((s) => [s.id, s]));
  const questions = new Map<string, { group: QuestionGroup; item: QuestionItem }>();
  for (const m of open) {
    const set = byId.get(m.refId);
    const n = questionNumber(m.key);
    if (!set || n === null) continue;
    for (const group of set.groups) {
      const item = group.items.find((i) => i.n === n);
      if (item) {
        questions.set(m.key, { group, item });
        break;
      }
    }
  }
  return { questions };
}

async function grammarSources(tag: string, open: readonly MistakeEntry[], all: readonly MistakeEntry[]): Promise<DrillSources> {
  const exercises = new Map<string, PracticeExercise>();
  const fresh: FreshExercise[] = [];

  // The common-mistakes bank (quick-fire): tags are grammar categories.
  const fromBank = open.filter((m) => m.refId === MISTAKES_REF);
  if (fromBank.length > 0) {
    const packs = (await settle(loadMistakes())) ?? [];
    const items = packs.flatMap((p) => p.items);
    const byId = new Map(items.map((i) => [i.id, i]));
    for (const m of fromBank) {
      const id = exerciseId(m.key);
      const item = id?.startsWith(MISTAKE_PREFIX) ? byId.get(id.slice(MISTAKE_PREFIX.length)) : undefined;
      const [ex] = item ? fromMistakes([item], { count: 1, seed: m.key }) : [];
      if (ex) exercises.set(m.key, ex);
    }
    const pool = items.filter((i) => i.category === tag);
    for (const ex of fromMistakes(pool, { count: pool.length, seed: `drill|${tag}` })) {
      fresh.push({ exercise: ex, key: `grammar/${MISTAKES_REF}#${ex.id}`, refId: MISTAKES_REF, title: QUICK_FIRE_TITLE });
    }
  }

  // Lessons: tags are exercise kinds (gap, mcq, order, spot, match).
  const lessonIds = [...new Set(open.filter((m) => m.refId !== MISTAKES_REF).map((m) => m.refId))].filter((id) => manifest.grammar.some((g) => g.id === id));
  if (lessonIds.length > 0) {
    const categories = new Set(manifest.grammar.filter((g) => lessonIds.includes(g.id)).map((g) => g.category));
    // Lessons of the same category the learner has logged least in, so the top-up feels new.
    const loggedIn = new Set(all.filter((m) => m.kind === 'grammar').map((m) => m.refId));
    const extra = manifest.grammar
      .filter((g) => categories.has(g.category) && !lessonIds.includes(g.id))
      .sort((a, b) => Number(loggedIn.has(a.id)) - Number(loggedIn.has(b.id)))
      .slice(0, EXTRA_LESSONS)
      .map((g) => g.id);
    const lessons = (await Promise.all([...lessonIds, ...extra].map((id) => settle(loadGrammar(id))))).filter((l): l is GrammarLesson => l !== null);
    const byId = new Map(lessons.map((l) => [l.id, l]));
    for (const m of open) {
      const lesson = byId.get(m.refId);
      const id = exerciseId(m.key);
      const ex = lesson && id ? lesson.exercises.find((e) => e.id === id) : undefined;
      if (ex) exercises.set(m.key, ex);
    }
    for (const lesson of lessons) {
      for (const ex of lesson.exercises) {
        if (ex.kind !== tag) continue;
        fresh.push({ exercise: ex, key: `grammar/${lesson.id}#${ex.id}`, refId: lesson.id, title: lesson.title });
      }
    }
  }
  return { exercises, fresh };
}

/**
 * Everything the drill of one type can use. Vocabulary, games and anything else re-ask from the log's own text.
 * Never rejects: a missing or broken file only means fewer items.
 */
export async function loadDrillSources(kind: ActivityKind, tag: string, open: readonly MistakeEntry[], all: readonly MistakeEntry[] = open): Promise<DrillSources> {
  if (open.length === 0) return {};
  try {
    if (kind === 'reading' || kind === 'listening') return await questionSources(kind, open);
    if (kind === 'grammar') return await grammarSources(tag, open, all);
  } catch {
    /* fall back to the stored text */
  }
  return {};
}
