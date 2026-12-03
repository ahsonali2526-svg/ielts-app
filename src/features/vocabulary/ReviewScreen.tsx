import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { ArrowRight, Sparkles } from 'lucide-react';
import { loadDeck, manifest, useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { formatInterval } from '@/lib/srs';
import { dayKey } from '@/lib/dates';
import { dueKeys, useSrs } from '@/store';
import { Button, EmptyState, ErrorState, Page, PageHeader } from '@/ui';
import { groupDecks } from './logic/categories';
import { deckOf, progressByDeck, suggestDeck } from './logic/progress';
import { buildReviewCards, type DeckContent, type PromptMode } from './logic/session';
import { FlashSession } from './study/FlashSession';
import { StudySkeleton } from './study/StudySkeleton';
import { deckHref, learnHref } from './parts';

/** Longest review session; the rest stay due for the next one. */
const MAX_REVIEW = 200;

/** `/vocabulary/review[?deck=id][&prompt=term|meaning]`: every due card, most overdue first, mixed prompts. */
export function ReviewScreen() {
  const location = useLocation();
  // A new key per visit, so "Review more" from the end screen collects the cards that are due now.
  return <ReviewLoader key={location.key} />;
}

function ReviewLoader() {
  const [params] = useSearchParams();
  const deckParam = params.get('deck');
  const deckId = deckParam && manifest.vocabDecks.some((d) => d.id === deckParam) ? deckParam : undefined;
  const promptParam = params.get('prompt');
  const mode: PromptMode = promptParam === 'term' || promptParam === 'meaning' ? promptParam : 'mixed';

  // Snapshot of what is due when the session opens: grading moves cards out of "due" as you go.
  const [keys] = useState(() =>
    dueKeys(useSrs.getState().cards, Date.now(), deckId).filter((k) => manifest.vocabDecks.some((d) => d.id === deckOf(k))).slice(0, MAX_REVIEW),
  );
  const deckIds = useMemo(() => [...new Set(keys.map(deckOf))], [keys]);
  const decks = useContent(async () => {
    const list = await Promise.all(deckIds.map((id) => loadDeck(id)));
    return new Map<string, DeckContent>(list.map((d) => [d.id, d]));
  }, [deckIds]);
  const [seed] = useState(() => `${dayKey()}|${Math.random().toString(36).slice(2, 6)}`);
  const cards = useMemo(
    () => (decks.data ? buildReviewCards(keys, decks.data, useSrs.getState().cards, mode, seed) : []),
    [decks.data, keys, mode, seed],
  );

  const deckTitle = deckId ? manifest.vocabDecks.find((d) => d.id === deckId)?.title : undefined;
  const title = deckTitle ? `Review: ${deckTitle}` : 'Review';
  const back = deckId ? deckHref(deckId) : '/vocabulary';

  if (keys.length === 0) return <NothingDue title={title} back={back} deckId={deckId} />;
  if (decks.loading) return <StudySkeleton title={title} />;
  if (decks.error || cards.length === 0) {
    return (
      <Page skill="vocabulary" width="narrow" title={title}>
        <PageHeader back={back} title={title} />
        <ErrorState title="The cards did not load" error={decks.error} back={back} backLabel="Back" />
      </Page>
    );
  }
  return <FlashSession cards={cards} mode="review" refId={deckId ?? 'all'} title={deckTitle ?? 'Daily review'} backTo={back} />;
}

function NothingDue({ title, back, deckId }: { title: string; back: string; deckId?: string }) {
  const cards = useSrs((s) => s.cards);
  // Fixed for the life of the screen, so the memos below only rerun when the cards change.
  const [now] = useState(() => Date.now());
  const next = useMemo(() => {
    let min = Infinity;
    for (const [key, card] of Object.entries(cards)) if ((!deckId || deckOf(key) === deckId) && card.due > now) min = Math.min(min, card.due);
    return Number.isFinite(min) ? min : null;
  }, [cards, deckId, now]);
  const suggested = useMemo(() => {
    const ordered = groupDecks(manifest.vocabDecks).flatMap((g) => g.decks);
    const rows = progressByDeck(cards, now);
    if (deckId) {
      const own = ordered.find((d) => d.id === deckId);
      if (own && (rows.get(own.id)?.seen ?? 0) < own.count) return own;
    }
    return suggestDeck(ordered, rows);
  }, [cards, deckId, now]);
  const started = Object.keys(cards).length > 0;

  return (
    <Page skill="vocabulary" width="narrow" title={title}>
      <PageHeader back={back} backLabel="Back" title={title} />
      <EmptyState
        art={<EmptyArt kind={started ? 'all-done' : 'first-time'} size={180} animated />}
        title={started ? 'All caught up!' : 'Nothing to review yet'}
        body={
          started
            ? `No cards are due right now.${next ? ` The next one comes back in ${formatInterval(next - now)}.` : ''} Learning a few new words is a great use of the time.`
            : 'Learn a few words first. Nimbus will bring each one back here right before you would forget it.'
        }
        action={
          suggested ? (
            <Button to={learnHref(suggested.id)} icon={Sparkles}>Learn new words</Button>
          ) : (
            <Button to="/vocabulary" iconRight={ArrowRight}>All decks</Button>
          )
        }
      />
    </Page>
  );
}
