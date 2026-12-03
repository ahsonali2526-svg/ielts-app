import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { CalendarClock, ListChecks, Sparkles } from 'lucide-react';
import { loadDeck, manifest, useContent, type DeckEntry } from '@/content';
import { Mascot } from '@/graphics/art';
import { Button, Card, ErrorState, Page, PageHeader, ProgressRing, Skeleton, SkillScope, useMediaQuery } from '@/ui';
import { categoryMeta } from './logic/categories';
import { learnedShare, type DeckProgress } from './logic/progress';
import { WordList } from './deck/WordList';
import { DeckGlyph, learnHref, plural, quizHref, reviewHref, useDeckProgress, useDeckRows } from './parts';

/** `/vocabulary/deck/:id`: what the deck is, how far you are, Learn / Quiz, and every word. */
export function DeckScreen() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const entry = manifest.vocabDecks.find((d) => d.id === id);
  const [attempt, setAttempt] = useState(0);
  const deck = useContent(() => loadDeck(id), [id, attempt]);
  const scope = categoryMeta(entry?.category ?? deck.data?.category ?? 'topic').scope;
  const { now } = useDeckRows();
  const phone = useMediaQuery('(max-width: 639px)');
  const progress = useDeckProgress(id, entry?.count ?? deck.data?.items.length ?? 0);

  if (!entry && !deck.loading && !deck.data) {
    return (
      <Page skill="vocabulary" title="Deck not found">
        <PageHeader back="/vocabulary" backLabel="Vocabulary" title="Deck not found" />
        <ErrorState title="We could not find that deck" message="It may have moved. Every deck is on the vocabulary page." back="/vocabulary" backLabel="All decks" />
      </Page>
    );
  }

  const title = entry?.title ?? deck.data?.title ?? 'Deck';
  return (
    <Page skill={scope} title={title}>
      <PageHeader
        back="/vocabulary"
        backLabel="Vocabulary"
        eyebrow={categoryMeta(entry?.category ?? '').short}
        title={title}
        subtitle={entry?.description ?? deck.data?.description}
        art={entry ? <DeckGlyph deck={entry} size={phone ? 64 : 104} /> : undefined}
      />

      {entry ? <DeckSummary entry={entry} progress={progress} phone={phone} /> : null}

      {deck.loading ? (
        <div className="mt-10 space-y-2.5" aria-busy="true">
          <Skeleton variant="text" width="30%" />
          {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} variant="block" height={68} className="rounded-3xl" />)}
        </div>
      ) : deck.error || !deck.data ? (
        <ErrorState className="mt-8" title="The words did not load" error={deck.error} onRetry={() => setAttempt((n) => n + 1)} back="/vocabulary" backLabel="All decks" />
      ) : (
        <WordList deckId={id} items={deck.data.items} now={now} initialWord={params.get('word')} />
      )}
    </Page>
  );
}

function DeckSummary({ entry, progress, phone }: { entry: DeckEntry; progress: DeckProgress; phone: boolean }) {
  const second = phone ? 'md' : 'lg';
  const share = learnedShare(progress);
  const allSeen = progress.fresh === 0;
  const reviewFirst = progress.due > 0 && allSeen;
  return (
    <SkillScope skill={categoryMeta(entry.category).scope}>
      <Card padding="none" className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-7 sm:p-6">
        <div className="flex items-center gap-5">
          <ProgressRing value={share * 100} size={112} thickness={11} label="Words learned" tone={share >= 1 ? 'gold' : 'skill'}>
            <span className="flex flex-col items-center leading-none">
              <span className="font-display text-2xl font-extrabold text-ink tabular">{Math.round(share * 100)}%</span>
              <span className="mt-1 text-[0.75rem] font-semibold text-muted">learned</span>
            </span>
          </ProgressRing>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-2 text-[0.9375rem] sm:hidden">
            <MiniStat label="New" value={progress.fresh} />
            <MiniStat label="Learning" value={progress.learning} />
            <MiniStat label="Learned" value={progress.learned} />
            <MiniStat label="Due" value={progress.due} warn={progress.due > 0} />
          </dl>
        </div>
        <div className="min-w-0">
          <dl className="hidden grid-cols-5 gap-3 sm:grid">
            <MiniStat label="New" value={progress.fresh} />
            <MiniStat label="Learning" value={progress.learning} />
            <MiniStat label="Learned" value={progress.learned} />
            <MiniStat label="Mastered" value={progress.mastered} />
            <MiniStat label="Due now" value={progress.due} warn={progress.due > 0} />
          </dl>
          <div className="grid grid-cols-2 gap-2.5 sm:mt-5 sm:flex sm:flex-wrap [&>*:first-child]:col-span-2 [&>*:only-child]:col-span-2">
            {reviewFirst ? (
              <Button to={reviewHref(entry.id)} size="lg" icon={CalendarClock}>Review {plural(progress.due, 'due card')}</Button>
            ) : allSeen ? (
              <Button to={quizHref(entry.id)} size="lg" icon={ListChecks}>Quiz me</Button>
            ) : (
              <Button to={learnHref(entry.id)} size="lg" icon={Sparkles}>Learn new words</Button>
            )}
            {!allSeen && progress.due > 0 ? <Button to={reviewHref(entry.id)} variant="soft" size={second} icon={CalendarClock}>Review {progress.due}</Button> : null}
            {reviewFirst || !allSeen ? <Button to={quizHref(entry.id)} variant="outline" size={second} icon={ListChecks}>Quiz me</Button> : null}
          </div>
          {allSeen && progress.due === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-[0.9375rem] text-muted">
              <Mascot mood="proud" size={36} /> You have met every word here. Nimbus will bring them back when they are due.
            </p>
          ) : null}
        </div>
      </Card>
    </SkillScope>
  );
}

function MiniStat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[0.8125rem] font-semibold text-muted">{label}</dt>
      <dd className={warn ? 'font-display text-xl font-extrabold text-warn-ink tabular sm:text-2xl' : 'font-display text-xl font-extrabold text-ink tabular sm:text-2xl'}>{value}</dd>
    </div>
  );
}
