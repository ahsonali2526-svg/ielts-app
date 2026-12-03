/**
 * Sentence Builder: tap or drag tiles into a correct sentence. Tiles come from grammar "order" exercises and the
 * corrected sentences of the mistakes bank; the exercise engine's order view and marking do the heavy lifting.
 */
import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '@/content';
import { answerText, ExerciseView, markExercise, type ExerciseResponse, type ExerciseState } from '@/engine/exercises';
import { Button, Card, Feedback } from '@/ui';
import { loadMistakeItems, loadOrderExercises } from '../content';
import { sentenceRounds, type OrderExercise } from '../logic/builders';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { GameHud, RoundPill } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const ROUNDS = 8;

export function SentenceBuilder({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(
    () => Promise.all([loadOrderExercises(seed).catch(() => []), loadMistakeItems().catch(() => [])]),
    [seed],
  );
  const rounds = useMemo(() => (data ? sentenceRounds(data[0], data[1], ROUNDS, seed) : []), [data, seed]);
  if (loading) return <GameLoading tiles={6} />;
  if (error) return <GameError error={error} />;
  if (rounds.length < 3) return <GameEmpty what="grammar lessons or the mistakes bank" />;
  return <Builder api={api} active={active} rounds={rounds} />;
}

function Builder({ api, active, rounds }: Pick<GameProps, 'api' | 'active'> & { rounds: OrderExercise[] }) {
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<ExerciseResponse | null>(null);
  const [state, setState] = useState<ExerciseState>('answering');
  const shownAt = useRef(Date.now());
  const tally = useRef({ correct: 0, total: 0, review: [] as ReviewItem[] });
  const next = useRef<HTMLElement>(null);
  const ex = rounds[index];

  useEffect(() => {
    if (active) shownAt.current = Date.now();
  }, [active, index]);

  const check = () => {
    if (!ex || !active || state !== 'answering' || !response) return;
    const ok = markExercise(ex, response);
    const t = tally.current;
    t.total += 1;
    if (ok) {
      t.correct += 1;
      api.hit(speedBonus(Date.now() - shownAt.current, { fast: 8000, slow: 30000, max: 80 }));
    } else {
      api.miss();
      t.review.push({ id: ex.id, prompt: 'Build the sentence', answer: answerText(ex), given: Array.isArray(response) ? response.join(' ') : '', why: ex.explanation, tag: 'sentence' });
    }
    setState(ok ? 'correct' : 'wrong');
    window.setTimeout(() => next.current?.focus({ preventScroll: true }), 30);
  };

  const advance = () => {
    if (index + 1 >= rounds.length) {
      const t = tally.current;
      api.finish({ correct: t.correct, total: t.total, review: t.review });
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
      if (tag === 'BUTTON' || tag === 'A') return;
      if (state === 'answering') check();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!ex) return null;
  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={index / rounds.length}>
        <RoundPill current={index + 1} total={rounds.length} />
      </GameHud>
      <Card padding="lg" className="flex flex-col gap-5">
        <ExerciseView key={ex.id} exercise={ex} state={state} onAnswer={setResponse} hideInstruction={false} />
        {state === 'answering' ? (
          <Button size="lg" full variant="skill" icon={Check} disabled={!response || !active} onClick={check}>
            Check
          </Button>
        ) : (
          <div className="flex flex-col gap-3">
            <Feedback state={state === 'correct' ? 'correct' : 'wrong'} title={state === 'correct' ? 'Perfect sentence!' : 'Here is the right order'}>
              {state === 'wrong' ? <strong className="block">{answerText(ex)}</strong> : null}
              {ex.explanation}
            </Feedback>
            <Button ref={next} size="lg" full variant="skill" iconRight={ArrowRight} onClick={advance}>
              {index + 1 >= rounds.length ? 'See my score' : 'Next sentence'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
