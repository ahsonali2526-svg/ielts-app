/** Demo helpers: the last onFinish payload, and the summary screen with a realistic sample result. */
import { useMemo } from 'react';
import { CircleCheck } from 'lucide-react';
import type { GrammarLesson } from '@/content';
import { Card, formatClock, SkillScope } from '@/ui';
import { xpFor } from '@/lib/gamification';
import { answerText } from '../mark';
import { Summary } from '../runner/Summary';
import type { AnswerRecord, RunnerResult } from '../types';

export function ResultPanel({ result }: { result: RunnerResult }) {
  const payload = { correct: result.correct, total: result.total, seconds: result.seconds, wrong: result.wrong.map((e) => e.id), bestStreak: result.bestStreak, endedEarly: result.endedEarly };
  return (
    <Card tone="soft" className="mt-6 flex flex-col gap-3">
      <p className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
        <CircleCheck aria-hidden="true" className="size-5 text-good" />
        Last run: {result.correct} of {result.total} in {formatClock(result.seconds)}
      </p>
      <pre className="overflow-x-auto rounded-2xl bg-surface p-4 font-mono text-[0.8125rem] leading-relaxed text-muted">onFinish({JSON.stringify(payload, null, 2)})</pre>
    </Card>
  );
}

/** Three slips (one fixed in the review round) on the lesson's own exercises. */
export function SummaryPreview({ lesson }: { lesson: GrammarLesson }) {
  const result = useMemo<RunnerResult>(() => {
    const slips = new Set(lesson.exercises.filter((e) => e.kind === 'gap' || e.kind === 'spot').slice(0, 3).map((e) => e.id));
    const answers: AnswerRecord[] = lesson.exercises.map((exercise) => {
      const wrong = slips.has(exercise.id);
      const given = !wrong ? answerText(exercise) : exercise.kind === 'gap' ? 'do' : exercise.kind === 'spot' ? 'No error' : '';
      return { exercise, round: 'main', correct: !wrong, skipped: false, given, expected: answerText(exercise) };
    });
    const first = lesson.exercises.find((e) => slips.has(e.id));
    if (first) answers.push({ exercise: first, round: 'review', correct: true, skipped: false, given: answerText(first), expected: answerText(first) });
    const correct = answers.filter((a) => a.round === 'main' && a.correct).length;
    return { correct, total: lesson.exercises.length, seconds: 263, wrong: lesson.exercises.filter((e) => slips.has(e.id)), answers, bestStreak: 7, endedEarly: false };
  }, [lesson]);
  return (
    <SkillScope skill="grammar" className="rounded-3xl border border-line/70 bg-bg/60 px-4 shadow-card sm:px-8">
      <Summary result={result} xp={xpFor({ kind: 'grammar', correct: result.correct, total: result.total })} title={lesson.title} onAgain={() => undefined} onDone={() => undefined} autoFocus={false} />
    </SkillScope>
  );
}
