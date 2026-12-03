/** Every exercise kind in its key states, side by side, from a real grammar lesson and a real vocabulary deck. */
import type { ReactNode } from 'react';
import type { Exercise, GrammarLesson, VocabDeck } from '@/content';
import { cx, SkillScope } from '@/ui';
import { ExerciseView } from '../ExerciseView';
import { fromVocab } from '../generators';
import type { ExerciseResponse, ExerciseState } from '../types';

interface Sample {
  label: string;
  state: ExerciseState;
  exercise: Exercise;
  response?: ExerciseResponse;
  skill: 'grammar' | 'vocabulary';
}

function Tile({ sample, className }: { sample: Sample; className?: string }) {
  const tone = sample.state === 'correct' ? 'bg-good-soft text-good-ink' : sample.state === 'wrong' ? 'bg-bad-soft text-bad-ink' : 'bg-surface-2 text-muted';
  return (
    <SkillScope skill={sample.skill} className={cx('min-w-0 rounded-3xl border border-line/70 bg-surface p-5 shadow-card sm:p-6', className)}>
      <p className={cx('mb-4 inline-flex rounded-full px-2.5 py-1 text-xs font-bold', tone)}>{sample.label}</p>
      <ExerciseView exercise={sample.exercise} state={sample.state} defaultResponse={sample.response} keyboard={false} autoFocus={false} />
    </SkillScope>
  );
}

function pick<K extends Exercise['kind']>(list: readonly Exercise[], kind: K, n = 0): Extract<Exercise, { kind: K }> | undefined {
  return list.filter((e): e is Extract<Exercise, { kind: K }> => e.kind === kind)[n];
}

export function StatesGallery({ lesson, deck }: { lesson: GrammarLesson; deck: VocabDeck | undefined }) {
  const ex = lesson.exercises;
  const samples: (Sample | null)[] = [];
  const mcq = pick(ex, 'mcq', 1);
  if (mcq) samples.push({ label: 'Multiple choice · chosen', state: 'answering', exercise: mcq, response: mcq.answer, skill: 'grammar' });
  const gap = pick(ex, 'gap', 2) ?? pick(ex, 'gap');
  if (gap) samples.push({ label: 'Gap fill · wrong, answer shown', state: 'wrong', exercise: gap, response: 'do', skill: 'grammar' });
  const order = pick(ex, 'order', 1) ?? pick(ex, 'order');
  if (order) samples.push({ label: 'Sentence builder · correct', state: 'correct', exercise: order, response: order.tokens, skill: 'grammar' });
  const order2 = pick(ex, 'order');
  if (order2) samples.push({ label: 'Sentence builder · in progress', state: 'answering', exercise: order2, response: order2.tokens.slice(0, 2), skill: 'grammar' });
  const spot = pick(ex, 'spot');
  if (spot) samples.push({ label: 'Spot the error · wrong, correction revealed', state: 'wrong', exercise: spot, response: spot.errorIndex === 0 ? 1 : 0, skill: 'grammar' });
  const match = pick(ex, 'match');
  if (match) {
    const partial = match.pairs.map((_, i) => (i < 2 ? i : -1));
    samples.push({ label: 'Match · two pairs joined', state: 'answering', exercise: match, response: partial, skill: 'grammar' });
    const wrong = match.pairs.map((_, i) => (i === 0 ? 1 : i === 1 ? 0 : i));
    samples.push({ label: 'Match · checked with two slips', state: 'wrong', exercise: match, response: wrong, skill: 'grammar' });
  }
  if (deck) {
    const quiz = fromVocab(deck.items, { count: 12, seed: 'gallery', deckId: deck.id });
    const word = quiz.find((e) => e.extras?.tag === 'meaning' && e.id.startsWith('word-'));
    if (word) samples.push({ label: 'Vocabulary · word to meaning', state: 'answering', exercise: word, skill: 'vocabulary' });
    const vgap = quiz.find((e) => e.kind === 'gap');
    if (vgap && vgap.kind === 'gap') samples.push({ label: 'Vocabulary · example gap, correct', state: 'correct', exercise: vgap, response: vgap.answers[0], skill: 'vocabulary' });
    const syn = quiz.find((e) => e.extras?.tag === 'synonym');
    if (syn && syn.kind === 'mcq') samples.push({ label: 'Vocabulary · synonym, wrong', state: 'wrong', exercise: syn, response: (syn.answer + 1) % syn.options.length, skill: 'vocabulary' });
  }
  const list = samples.filter((s): s is Sample => s !== null);
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
      {list.map((s, i) => (
        <Tile key={`${s.exercise.id}-${i}`} sample={s} />
      ))}
    </div>
  );
}

export function GalleryNote({ children }: { children: ReactNode }) {
  return <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-muted">{children}</p>;
}
