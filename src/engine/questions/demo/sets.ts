/** The real content sets the demo shows, how to load them, and a deterministic "learner" to fill sample answers. */
import { loadListening, loadReading, manifest, type QuestionGroup, type QuestionType, type ReadingText } from '@/content';
import { isTypedGroup, mapLetters, sortedItems } from '../kinds';
import type { Answers } from '../types';
import { DIAGRAM_SET } from './fixtures';

export interface DemoSet {
  id: string;
  kind: 'reading' | 'listening' | 'fixture';
  /** Chip label. */
  label: string;
}

interface Wish extends DemoSet {
  /** The types this chip is there to show. Used to find a stand-in when the preferred file has been replaced. */
  types?: readonly QuestionType[];
}

/** Chosen so that, together, they cover every question type the engine supports. */
const WANTED: Wish[] = [
  { id: 'ac-t01-p2', kind: 'reading', label: 'Headings and summary', types: ['matching-headings', 'summary-completion'] },
  { id: 'ac-t01-p3', kind: 'reading', label: 'Choice and endings', types: ['multiple-choice', 'matching-sentence-endings'] },
  { id: 'ac-t01-p1', kind: 'reading', label: 'T/F/NG and table', types: ['true-false-not-given', 'table-completion'] },
  { id: 'ac-t02-p1', kind: 'reading', label: 'Flow chart', types: ['flow-chart-completion'] },
  { id: 'ac-t02-p2', kind: 'reading', label: 'Matching features', types: ['matching-features', 'matching-information'] },
  { id: 'ac-t02-p3', kind: 'reading', label: 'Word bank', types: ['summary-completion', 'yes-no-not-given'] },
  { id: 'gt-t01-s1', kind: 'reading', label: 'General Training' },
  { id: 'ls-t01-p1', kind: 'listening', label: 'Booking form', types: ['form-completion'] },
  { id: 'ls-t01-p2', kind: 'listening', label: 'Map', types: ['map-labelling'] },
  { id: 'ls-t02-p3', kind: 'listening', label: 'Choose two', types: ['multiple-select'] },
  { id: 'ls-t01-p3', kind: 'listening', label: 'Listening matching', types: ['matching'] },
  { id: 'ls-t02-p4', kind: 'listening', label: 'Lecture notes', types: ['note-completion'] },
  { id: DIAGRAM_SET.id, kind: 'fixture', label: 'Diagram' },
];

/**
 * Sets from the current manifest (content is rewritten over time): the preferred file when it is there, otherwise the
 * first real set of the same kind and module that has the chip's types and is not already on another chip. Plus the
 * inline fixture.
 */
function resolveSets(wanted: readonly Wish[]): DemoSet[] {
  const used = new Set<string>();
  const out: DemoSet[] = [];
  for (const wish of wanted) {
    if (wish.kind === 'fixture') {
      out.push({ id: wish.id, kind: wish.kind, label: wish.label });
      continue;
    }
    const entries: readonly { id: string; types: readonly string[] }[] = wish.kind === 'reading' ? manifest.reading : manifest.listening;
    const fits = (e: { id: string; types: readonly string[] }) => (wish.types ?? []).every((t) => e.types.includes(t)) && !used.has(e.id);
    const pick = entries.find((e) => e.id === wish.id && fits(e)) ?? entries.find((e) => e.id.slice(0, 2) === wish.id.slice(0, 2) && fits(e));
    if (!pick) continue;
    used.add(pick.id);
    out.push({ id: pick.id, kind: wish.kind, label: wish.label });
  }
  return out;
}

export const DEMO_SETS: DemoSet[] = resolveSets(WANTED);

export interface LoadedSet {
  id: string;
  title: string;
  eyebrow: string;
  skill: 'reading' | 'listening';
  bandKind: 'listening' | 'readingAcademic' | 'readingGeneral';
  groups: QuestionGroup[];
  texts: ReadingText[];
  leftLabel: string;
}

export async function loadDemoSet(set: DemoSet): Promise<LoadedSet> {
  if (set.kind === 'listening') {
    const data = await loadListening(set.id);
    const names = new Map(data.speakers.map((s) => [s.id, s.name]));
    return {
      id: data.id,
      title: data.title,
      eyebrow: `Listening · Test ${data.test} · Part ${data.part}`,
      skill: 'listening',
      bandKind: 'listening',
      groups: data.groups,
      texts: [{ title: 'Transcript', paragraphs: data.script.map((turn) => ({ text: `${names.get(turn.speaker) ?? turn.speaker}: ${turn.text}` })) }],
      leftLabel: 'Transcript',
    };
  }
  const data = set.kind === 'fixture' ? DIAGRAM_SET : await loadReading(set.id);
  const general = data.module === 'general';
  return {
    id: data.id,
    title: data.title,
    eyebrow: set.kind === 'fixture' ? 'Sample · Diagram labelling' : `${general ? 'General Training' : 'Academic'} · Test ${data.test} · ${general ? 'Section' : 'Passage'} ${data.part}`,
    skill: 'reading',
    bandKind: general ? 'readingGeneral' : 'readingAcademic',
    groups: data.groups,
    texts: data.texts,
    leftLabel: general ? 'Texts' : 'Passage',
  };
}

/** A plausible learner: mostly right, every fourth answer wrong, every seventh left blank. Same every time. */
export function sampleAnswers(groups: readonly QuestionGroup[]): Answers {
  const out: Answers = {};
  let i = 0;
  for (const group of groups) {
    const items = sortedItems(group);
    if (group.type === 'multiple-select') {
      const keys = items.map((it) => it.answer[0] ?? '');
      const decoy = (group.options ?? []).map((o) => o.key).find((k) => !keys.includes(k)) ?? '';
      const picked = [keys[0] ?? '', i % 2 === 0 ? decoy : (keys[1] ?? '')].filter(Boolean).sort();
      items.forEach((it, j) => {
        if (picked[j]) out[it.n] = picked[j];
      });
      i += items.length;
      continue;
    }
    for (const it of items) {
      i += 1;
      const right = it.answer[0] ?? '';
      if (i % 7 === 5) continue;
      if (i % 4 !== 2) {
        out[it.n] = right;
        continue;
      }
      if (isTypedGroup(group)) out[it.n] = 'not sure';
      else if (group.type === 'true-false-not-given') out[it.n] = right === 'TRUE' ? 'NOT GIVEN' : 'TRUE';
      else if (group.type === 'yes-no-not-given') out[it.n] = right === 'YES' ? 'NOT GIVEN' : 'YES';
      else if (group.type === 'multiple-choice') out[it.n] = right === 'A' ? 'B' : 'A';
      else {
        const keys = group.type === 'map-labelling' ? mapLetters(group).map((o) => o.key) : (group.options ?? []).map((o) => o.key);
        // A one-use option (allowReuse not set) must not be handed to two questions, as the real UI would never allow it.
        const taken = group.allowReuse ? new Set<string>() : new Set(items.flatMap((other) => [other.answer[0] ?? '', out[other.n] ?? '']));
        const wrong = keys.find((k) => k !== right && !taken.has(k));
        if (wrong) out[it.n] = wrong;
      }
    }
  }
  return out;
}
