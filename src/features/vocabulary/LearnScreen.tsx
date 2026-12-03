import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { CalendarClock, ListChecks, Settings } from 'lucide-react';
import { loadDeck, manifest, useContent, type VocabDeck } from '@/content';
import { EmptyArt, Mascot } from '@/graphics/art';
import { newLeftToday, useSrs } from '@/store';
import { Button, EmptyState, ErrorState, Page, PageHeader } from '@/ui';
import { buildLearnCards, pickNewWords } from './logic/session';
import { FlashSession } from './study/FlashSession';
import { StudySkeleton } from './study/StudySkeleton';
import { deckHref, quizHref, reviewHref } from './parts';

/** `/vocabulary/learn/:id`: up to `newPerDay` words of the deck the learner has never seen, as flashcards. */
export function LearnScreen() {
  const { id = '' } = useParams();
  const location = useLocation();
  const entry = manifest.vocabDecks.find((d) => d.id === id);
  const deck = useContent(() => loadDeck(id), [id]);

  if (deck.loading) return <StudySkeleton title={entry?.title ?? 'Learn'} />;
  if (deck.error || !deck.data) {
    return (
      <Page skill="vocabulary" width="narrow" title="Learn">
        <PageHeader back="/vocabulary" backLabel="Vocabulary" title={entry?.title ?? 'Deck not found'} />
        <ErrorState title={entry ? 'The words did not load' : 'We could not find that deck'} error={entry ? deck.error : undefined} back="/vocabulary" backLabel="All decks" />
      </Page>
    );
  }
  // A new key per visit, so "Learn more" from the end screen starts a fresh set.
  return <LearnSession key={location.key} deck={deck.data} />;
}

function LearnSession({ deck }: { deck: VocabDeck }) {
  const newPerDay = useSrs((s) => s.newPerDay);
  // Past today's new-word goal the words are a bonus (still allowed: practice is never rationed).
  const [bonus] = useState(() => newLeftToday(useSrs.getState().log, newPerDay) === 0);
  // Picked once: grading adds cards to the store, which must not reshuffle the session.
  const [cards] = useState(() => {
    const size = newPerDay > 0 ? newPerDay : 0;
    return buildLearnCards(pickNewWords(deck.items, useSrs.getState().cards, deck.id, size), deck.id, deck.title);
  });
  const back = deckHref(deck.id);

  if (cards.length === 0) {
    const paused = newPerDay === 0;
    return (
      <Page skill="vocabulary" width="narrow" title={`Learn: ${deck.title}`}>
        <PageHeader back={back} backLabel="Deck" title={deck.title} />
        <EmptyState
          art={paused ? <Mascot mood="sleep" size={130} /> : <EmptyArt kind="all-done" size={170} />}
          title={paused ? 'New words are paused' : 'You have met every word here'}
          body={paused ? 'Your daily new words are set to zero. Turn them back on in Settings, or review what is due.' : 'Lovely work. Quiz yourself on the deck or pick another one.'}
          action={
            paused ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button to="/settings" icon={Settings}>Open Settings</Button>
                <Button to={reviewHref(deck.id)} variant="outline" icon={CalendarClock}>Review</Button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                <Button to={quizHref(deck.id)} icon={ListChecks}>Quiz me</Button>
                <Button to="/vocabulary" variant="outline">All decks</Button>
              </div>
            )
          }
        />
      </Page>
    );
  }

  return (
    <FlashSession
      cards={cards}
      mode="learn"
      refId={deck.id}
      title={bonus ? `${deck.title} · bonus words` : deck.title}
      backTo={back}
      quizDeckId={deck.id}
    />
  );
}
