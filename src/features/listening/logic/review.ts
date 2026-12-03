/**
 * Pure helpers for the review screen and the mistakes log: a readable prompt for every question (completion gaps
 * live in a form, table or flow chart, not in `item.prompt`), answers spelled out with their option text, the
 * mistakes to save, and the headline that greets the learner.
 */
import type { ListeningSet, QuestionGroup, QuestionItem } from '@/content';
import type { MarkResult } from '@/engine/questions';

const GAP = /\[\[(\d+)\]\]/g;

/** Replace every [[n]] gap with a blank line. */
function blanks(text: string): string {
  return text.replace(GAP, '____').replace(/\s+/g, ' ').trim();
}

/** The line of a group's body that holds gap `n`, with every gap blanked out. Null when the body has no such gap. */
export function bodyLine(group: QuestionGroup, n: number): string | null {
  const body = group.body;
  if (!body) return null;
  const tag = `[[${n}]]`;
  if (body.kind === 'text') {
    const line = body.text.split('\n').find((l) => l.includes(tag));
    return line ? blanks(line.replace(/^\s*(#|-)\s+/, '')) : null;
  }
  if (body.kind === 'flow') {
    const step = body.steps.find((s) => s.includes(tag));
    return step ? blanks(step) : null;
  }
  for (const row of body.rows) {
    const col = row.findIndex((cell) => cell.includes(tag));
    if (col < 0) continue;
    const cell = blanks(row[col] ?? '');
    const header = body.headers[col];
    const rowName = col > 0 ? blanks(row[0] ?? '') : '';
    return [rowName, header ? `${header}: ${cell}` : cell].filter(Boolean).join(' · ');
  }
  return null;
}

/** A short, self-contained prompt for one question, for the mistakes log. */
export function itemContext(group: QuestionGroup, item: QuestionItem): string {
  if (group.type === 'multiple-select') return group.prompt?.trim() || item.prompt?.trim() || `Question ${item.n}`;
  const fromBody = bodyLine(group, item.n);
  if (fromBody) return fromBody;
  if (group.type === 'map-labelling' && item.prompt) return `Map: ${item.prompt.trim()}`;
  return item.prompt?.trim() || `Question ${item.n}`;
}

/** "C (an enclosure that visitors are able to enter)" for choice answers; typed answers as written. */
export function describeAnswer(group: QuestionGroup, item: QuestionItem, value: string): string {
  const v = value.trim();
  if (!v) return '';
  if (item.choices && /^[A-Z]$/i.test(v)) {
    const text = item.choices[v.toUpperCase().charCodeAt(0) - 65];
    return text ? `${v.toUpperCase()} (${text})` : v;
  }
  const option = group.options?.find((o) => o.key.toLowerCase() === v.toLowerCase());
  if (option && option.text.trim() && option.text.trim().toLowerCase() !== option.key.toLowerCase()) return `${option.key} (${option.text.trim()})`;
  return v;
}

export interface MistakeInput {
  key: string;
  kind: 'listening';
  refId: string;
  title: string;
  tag?: string;
  prompt: string;
  given: string;
  expected: string;
  explanation: string;
}

/** One mistakes-log entry per wrong or blank answer, keyed `listening/<id>#<n>` so a retry replaces it. */
export function buildMistakes(set: Pick<ListeningSet, 'id' | 'title' | 'groups'>, result: MarkResult): MistakeInput[] {
  const out: MistakeInput[] = [];
  for (const group of set.groups) {
    for (const item of group.items) {
      const r = result.items[item.n];
      if (!r || r.ok) continue;
      out.push({
        key: `listening/${set.id}#${item.n}`,
        kind: 'listening',
        refId: set.id,
        title: set.title,
        tag: r.type,
        prompt: itemContext(group, item),
        given: describeAnswer(group, item, r.given) || '(blank)',
        expected: describeAnswer(group, item, r.expected[0] ?? ''),
        explanation: item.explanation,
      });
    }
  }
  return out;
}

/** Keys of this set's questions the learner got right, so the mistakes log can mark old entries as resolved. */
export function fixedKeys(setId: string, result: MarkResult): string[] {
  return Object.entries(result.items).flatMap(([n, r]) => (r.ok ? [`listening/${setId}#${n}`] : []));
}

export type ResultMood = 'cheer' | 'proud' | 'happy' | 'think';

export interface Headline {
  title: string;
  sub: string;
  mood: ResultMood;
  /** Worth a small confetti burst. */
  party: boolean;
}

export function headlineFor(correct: number, total: number, mode: 'exam' | 'practice' = 'exam'): Headline {
  const pct = total > 0 ? correct / total : 0;
  if (total > 0 && correct === total) return { title: 'Full marks!', sub: 'Every answer right. Nimbus is very impressed.', mood: 'cheer', party: true };
  if (pct >= 0.8) return { title: 'Brilliant listening!', sub: 'Have a quick look at the one or two you missed.', mood: 'proud', party: true };
  if (pct >= 0.6) return { title: 'Good work!', sub: 'Each explanation shows the exact words you needed to hear.', mood: 'happy', party: false };
  if (pct >= 0.3) return { title: 'Nice effort', sub: 'Tap "Show in text" on a question to see where its answer was.', mood: 'happy', party: false };
  const sub =
    mode === 'practice'
      ? 'Read each explanation, then try the set again: the second listen is always easier.'
      : 'Try Practice mode next time: pause, replay and slow it down.';
  return { title: 'A useful practice run', sub, mood: 'think', party: false };
}

/** A part's score scaled to the 40-question test, for "about 32 of 40". */
export function scaledTo40(correct: number, total: number): number {
  if (!(total > 0)) return 0;
  return Math.round((Math.min(Math.max(correct, 0), total) / total) * 40);
}

/** "6:05" from seconds. */
export function clock(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
