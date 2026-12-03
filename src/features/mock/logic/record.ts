/**
 * Turning a finished sitting into what the stores keep: ONE mock Attempt (core's contract: `kind: 'mock'`, a section
 * `mode` for a single section, `detail.bands` for a full test) and mistakes-log entries for wrong Listening and
 * Reading answers, filed under the skill and the set so `/progress` groups them with the learner's other practice.
 */
import type { QuestionGroup, QuestionItem } from '@/content';
import type { MarkResult } from '@/engine/questions';
import type { AttemptInput, MistakeEntry } from '@/store';
import type { Module } from '@/store';
import type { MockState } from './machine';
import { testTitle, type MockPlan } from './plan';
import { buildDetail, type MockScore, type ScoredSet } from './score';

export type MistakeInput = Omit<MistakeEntry, 'at' | 'resolved'>;

const LETTERS = 'ABCDEFGHIJ';
const MAX_PROMPT = 280;
const clip = (text: string) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > MAX_PROMPT ? `${flat.slice(0, MAX_PROMPT - 1).trimEnd()}…` : flat;
};

/** The line of the group body that holds gap [[n]], with that gap as ____ and other gaps as an ellipsis. */
function gapContext(group: QuestionGroup, n: number): string | null {
  const body = group.body;
  if (!body) return null;
  const tag = `[[${n}]]`;
  const tidy = (line: string) => line.replace(/^#\s+|^-\s+/, '').split(tag).join('____').replace(/\[\[\d+\]\]/g, '…');
  if (body.kind === 'text') {
    const line = body.text.split('\n').find((l) => l.includes(tag));
    return line ? tidy(line) : null;
  }
  if (body.kind === 'flow') {
    const step = body.steps.find((s) => s.includes(tag));
    return step ? tidy(step) : null;
  }
  const row = body.rows.find((r) => r.some((cell) => cell.includes(tag)));
  return row ? row.map(tidy).filter((c) => c.trim()).join(' · ') : null;
}

/** The question in plain words, as the learner saw it. */
export function promptFor(group: QuestionGroup, item: QuestionItem, shown: number): string {
  if (item.prompt) return clip(item.prompt);
  if (group.type === 'multiple-select' && group.prompt) return clip(group.prompt);
  const context = gapContext(group, item.n);
  return context ? clip(context) : `Question ${shown}`;
}

/** A stored value spelled out ("B. Rising costs" rather than "B"). */
export function answerText(group: QuestionGroup, item: QuestionItem, value: string): string {
  const v = value.trim();
  if (!v) return 'No answer';
  if (group.type === 'multiple-choice' && item.choices) {
    const choice = item.choices[LETTERS.indexOf(v.toUpperCase())];
    return choice ? `${v.toUpperCase()}. ${choice}` : v;
  }
  const option = group.options?.find((o) => o.key.toLowerCase() === v.toLowerCase());
  return option && option.text.trim() ? `${option.key}. ${option.text.trim()}` : v;
}

/** Mistakes for one section's marked sets. `offsets` turn each set's own numbers into the test's (for the prompt). */
export function sectionMistakes(
  kind: 'listening' | 'reading',
  sets: readonly ScoredSet[],
  results: readonly MarkResult[],
  offsets: readonly number[],
): MistakeInput[] {
  const out: MistakeInput[] = [];
  sets.forEach((set, index) => {
    const result = results[index];
    if (!result) return;
    for (const group of set.groups) {
      for (const item of group.items) {
        const verdict = result.items[item.n];
        if (!verdict || verdict.ok) continue;
        out.push({
          key: `${kind}/${set.id}/${item.n}`,
          kind,
          refId: set.id,
          title: set.title,
          tag: group.type,
          prompt: promptFor(group, item, item.n + (offsets[index] ?? 0)),
          given: answerText(group, item, verdict.given),
          expected: answerText(group, item, verdict.expected[0] ?? item.answer[0] ?? ''),
          explanation: item.explanation,
        });
      }
    }
  });
  return out;
}

/** The single attempt a sitting records. */
export function attemptInput(
  state: MockState,
  plan: MockPlan,
  score: MockScore,
  test: { id: string; module: Module; number: number },
  target: number,
): AttemptInput {
  const single = plan.scope === 'full' ? null : plan.scope;
  const band = single ? (score.bands[single] ?? undefined) : (score.overall ?? undefined);
  const input: AttemptInput = {
    kind: 'mock',
    refId: test.id,
    title: testTitle(test, plan.scope),
    seconds: Math.max(0, Math.round(state.elapsed)),
    detail: { ...buildDetail(state, score, test.module, target) },
  };
  if (score.total > 0) {
    input.correct = score.correct;
    input.total = score.total;
  }
  if (band !== undefined) input.band = band;
  if (single) input.mode = single;
  return input;
}
