/**
 * Daily Challenge: ten mixed questions fixed for the day (vocabulary, grammar, confusing pairs, paraphrase).
 * The first round each day is scored; replays are practice. Ends with a shareable result card.
 */
import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { answerText, ExerciseView, markExercise, promptText, responseText, type ExerciseResponse, type ExerciseState } from '@/engine/exercises';
import { Badge, Button, Card, Feedback } from '@/ui';
import { loadDailyPools } from '../content';
import { dailyPlan, type DailyArea, type DailyQuestion } from '../logic/daily';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { GameHud, RoundPill } from '../ui/Hud';
import { ShareCard } from '../ui/ShareCard';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const AREA_LABEL: Record<DailyArea, string> = {
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  confused: 'Confusing words',
  paraphrase: 'Paraphrase',
};

export function DailyChallenge({ api, active, options }: GameProps) {
  const { data, loading, error } = useContent(() => loadDailyPools(options.day), [options.day]);
  const plan = useMemo(() => (data ? dailyPlan(data, options.day) : []), [data, options.day]);
  if (loading) return <GameLoading tiles={4} />;
  if (error) return <GameError error={error} />;
  if (plan.length < 3) return <GameEmpty what="some vocabulary, grammar and paraphrase content" />;
  return <Challenge api={api} active={active} plan={plan} day={options.day} practice={options.practice} />;
}

function Challenge({ api, active, plan, day, practice }: Pick<GameProps, 'api' | 'active'> & { plan: DailyQuestion[]; day: string; practice: boolean }) {
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const [state, setState] = useState<ExerciseState>('answering');
  const marks = useRef<boolean[]>([]);
  const review = useRef<ReviewItem[]>([]);
  const shownAt = useRef(Date.now());
  const next = useRef<HTMLElement>(null);
  const q = plan[index];

  useEffect(() => {
    if (active) shownAt.current = Date.now();
  }, [active, index]);

  const check = () => {
    if (!q || !active || state !== 'answering' || response === null) return;
    const ok = markExercise(q.exercise, response);
    marks.current.push(ok);
    if (ok) api.hit(speedBonus(Date.now() - shownAt.current, { fast: 4000, slow: 15000, max: 50 }));
    else {
      api.miss();
      review.current.push({
        id: `${day}-${q.exercise.id}`,
        prompt: promptText(q.exercise),
        answer: answerText(q.exercise),
        given: responseText(q.exercise, response),
        why: 'explanation' in q.exercise ? q.exercise.explanation : undefined,
        tag: q.area,
      });
    }
    setState(ok ? 'correct' : 'wrong');
    window.setTimeout(() => next.current?.focus({ preventScroll: true }), 30);
  };

  const advance = () => {
    if (index + 1 >= plan.length) {
      const m = marks.current.slice();
      const correct = m.filter(Boolean).length;
      api.finish({
        correct,
        total: plan.length,
        review: review.current,
        detail: { day, areas: plan.map((p) => p.area) },
        extra: ({ score }) => <ShareCard day={day} correct={correct} total={plan.length} score={score} marks={m} practice={practice} />,
      });
      return;
    }
    setIndex((n) => n + 1);
    setResponse(null);
    setState('answering');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      if (state === 'answering') check();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!q) return null;
  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={index / plan.length}>
        {practice ? <Badge tone="info" size="sm">Practice</Badge> : null}
        <RoundPill current={index + 1} total={plan.length} />
      </GameHud>
      <Card padding="lg" className="flex flex-col gap-5">
        <Badge tone="skill" className="self-start">{AREA_LABEL[q.area]}</Badge>
        <ExerciseView key={q.exercise.id} exercise={q.exercise} state={state} onAnswer={setResponse} onSubmit={check} />
        {state === 'answering' ? (
          <Button size="lg" full variant="skill" icon={Check} disabled={response === null || !active} onClick={check}>
            Check
          </Button>
        ) : (
          <div className="flex flex-col gap-3">
            <Feedback state={state === 'correct' ? 'correct' : 'wrong'} title={state === 'correct' ? 'Correct!' : 'Not this time'}>
              {state === 'wrong' ? <strong className="block">{answerText(q.exercise)}</strong> : null}
              {'explanation' in q.exercise ? q.exercise.explanation : null}
            </Feedback>
            <Button ref={next} size="lg" full variant="skill" iconRight={ArrowRight} onClick={advance}>
              {index + 1 >= plan.length ? 'See my result' : 'Next question'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
