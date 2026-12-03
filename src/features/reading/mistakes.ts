/**
 * Turns a marked reading set into readable mistakes-log entries: the question in words (with the gap shown as
 * ____ for completion tasks) and answers spelled out ("B. Rising costs", not a bare "B").
 */
import type { QuestionGroup, QuestionItem, ReadingSet } from '@/content';
import type { MarkResult } from '@/engine/questions';
import type { MistakeEntry } from '@/store';
import { progressKey } from './logic';

const LETTERS = 'ABCDEFGHIJ';
const MAX_PROMPT = 280;

const clip = (text: string) => (text.length > MAX_PROMPT ? `${text.slice(0, MAX_PROMPT - 1).trimEnd()}…` : text);

/** One line of context around gap [[n]], with that gap as ____ and any other gaps as an ellipsis. */
function gapLine(line: string, n: number): string {
  return line
    .replace(/^#\s+|^-\s+/, '')
    .replace(new RegExp(`\\[\\[${n}\\]\\]`, 'g'), '____')
    .replace(/\[\[\d+\]\]/g, '…')
    .replace(/\s+/g, ' ')
    .trim();
}

function bodyContext(group: QuestionGroup, n: number): string | null {
  const body = group.body;
  if (!body) return null;
  const tag = `[[${n}]]`;
  if (body.kind === 'text') {
    const line = body.text.split('\n').find((l) => l.includes(tag));
    return line ? gapLine(line, n) : null;
  }
  if (body.kind === 'flow') {
    const step = body.steps.find((s) => s.includes(tag));
    return step ? gapLine(step, n) : null;
  }
  const row = body.rows.find((r) => r.some((cell) => cell.includes(tag)));
  return row ? row.map((cell) => gapLine(cell, n)).filter(Boolean).join(' · ') : null;
}

/** The question as the learner saw it, in plain words. */
export function promptFor(group: QuestionGroup, item: QuestionItem): string {
  if (item.prompt) return clip(item.prompt.replace(/\s+/g, ' ').trim());
  if (group.type === 'multiple-select' && group.prompt) return clip(group.prompt);
  const context = bodyContext(group, item.n);
  if (context) return clip(context);
  return `Question ${item.n}`;
}

/** A stored response or key spelled out: the option text after its letter, when the question has one. */
export function answerText(group: QuestionGroup, item: QuestionItem, value: string): string {
  const v = value.trim();
  if (!v) return 'No answer';
  if (group.type === 'multiple-choice' && item.choices) {
    const index = LETTERS.indexOf(v.toUpperCase());
    const choice = index >= 0 ? item.choices[index] : undefined;
    return choice ? `${v.toUpperCase()}. ${choice}` : v;
  }
  const option = group.options?.find((o) => o.key.toLowerCase() === v.toLowerCase());
  return option && option.text.trim() ? `${option.key}. ${option.text.trim()}` : v;
}

export type MistakeInput = Omit<MistakeEntry, 'at' | 'resolved'>;

/** One mistakes-log entry per wrong or unanswered question. Keys are `reading/<set id>/<question number>`. */
export function buildMistakes(set: Pick<ReadingSet, 'id' | 'title' | 'groups'>, result: MarkResult): MistakeInput[] {
  const out: MistakeInput[] = [];
  for (const group of set.groups) {
    for (const item of group.items) {
      const verdict = result.items[item.n];
      if (!verdict || verdict.ok) continue;
      out.push({
        key: `${progressKey(set.id)}/${item.n}`,
        kind: 'reading',
        refId: set.id,
        title: set.title,
        tag: group.type,
        prompt: promptFor(group, item),
        given: answerText(group, item, verdict.given),
        expected: answerText(group, item, verdict.expected[0] ?? item.answer[0] ?? ''),
        explanation: item.explanation,
      });
    }
  }
  return out.sort((a, b) => Number(a.key.split('/').pop()) - Number(b.key.split('/').pop()));
}
