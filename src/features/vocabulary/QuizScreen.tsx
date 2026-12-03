import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { loadDeck, manifest, useContent, type VocabDeck } from '@/content';
import { ExerciseRunner, fromVocab, recordSession, type PracticeExercise, type RunnerResult } from '@/engine/exercises';
import { dayKey } from '@/lib/dates';
import { useSrs } from '@/store';
import { ErrorState, Page, PageHeader, useDocumentTitle } from '@/ui';
import { planQuiz, quizGrades } from './logic/quiz';
import { StudySkeleton } from './study/StudySkeleton';
import { deckHref } from './parts';

/** Questions in a deck quiz. */
const QUIZ_SIZE = 10;

/** `/vocabulary/quiz/:id[?words=a,b]`: a 10-question mixed quiz on the deck (or on the words just learned). */
export function QuizScreen() {
  const { id = '' } = useParams();
  const entry = manifest.vocabDecks.find((d) => d.id === id);
  const deck = useContent(() => loadDeck(id), [id]);

  if (deck.loading) return <StudySkeleton title="Quiz" />;
  if (deck.error || !deck.data) {
    return (
      <Page skill="vocabulary" width="narrow" title="Quiz">
        <PageHeader back="/vocabulary" backLabel="Vocabulary" title={entry?.title ?? 'Deck not found'} />
        <ErrorState title={entry ? 'The quiz did not load' : 'We could not find that deck'} error={entry ? deck.error : undefined} back="/vocabulary" backLabel="All decks" />
      </Page>
    );
  }
  return <DeckQuiz deck={deck.data} />;
}

function DeckQuiz({ deck }: { deck: VocabDeck }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const words = useMemo(() => (params.get('words') ?? '').split(',').map((w) => w.trim()).filter(Boolean), [params]);
  const plan = useMemo(() => planQuiz(deck.items, useSrs.getState().cards, deck.id, words), [deck, words]);
  const exercises = useMemo(
    () => fromVocab(plan.items, { count: Math.min(QUIZ_SIZE, Math.max(4, plan.items.length)), seed: `${deck.id}|${dayKey()}`, pool: plan.pool, deckId: deck.id }),
    [plan, deck.id],
  );
  const back = deckHref(deck.id);
  useDocumentTitle(`Quiz: ${deck.title}`);

  const onFinish = (r: RunnerResult) => {
    recordSession(r, { kind: 'vocabulary', refId: deck.id, title: `Quiz: ${deck.title}`, mode: 'quiz' });
    // Feed spaced repetition: a miss sends a studied word back to learning; a hit on a due word counts as a review.
    const answers = r.answers.map((a) => ({ ref: (a.exercise as PracticeExercise).extras?.ref, correct: a.correct, round: a.round }));
    const srs = useSrs.getState();
    for (const [key, rating] of quizGrades(answers, srs.cards, Date.now())) srs.grade(key, rating);
  };

  return (
    <ExerciseRunner
      exercises={exercises}
      title={plan.focus === 'chosen' ? `${deck.title}: your new words` : deck.title}
      skill="vocabulary"
      xpKind="vocabulary"
      xpMode="quiz"
      onFinish={onFinish}
      onExit={() => navigate(back)}
      onDone={() => navigate(back)}
    />
  );
}
