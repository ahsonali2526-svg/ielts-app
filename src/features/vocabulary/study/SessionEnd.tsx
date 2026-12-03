/**
 * The end of a flashcard session: Nimbus, XP, what you knew, every word with when it comes back, and the next step
 * ("Quiz these words" after Learn, "Done" after Review).
 */
import { useMemo } from 'react';
import { ArrowRight, Check, ListChecks, RotateCcw } from 'lucide-react';
import { Mascot, Sparkles, XpGem } from '@/graphics/art';
import { manifest } from '@/content';
import { isDue } from '@/lib/srs';
import { useNow, useSrs, type Attempt } from '@/store';
import { Badge, Button, Card, EmptyState, Page, PageHeader, ProgressRing } from '@/ui';
import { flashSummary, type FlashState, type StudyCard } from '../logic/session';
import { deckOf, wordStage } from '../logic/progress';
import { plural, quizHref, reviewHref, useScrollTopOnMount } from '../parts';
import { RATING_META } from './RatingBar';

interface SessionEndProps {
  mode: 'learn' | 'review';
  title: string;
  backTo: string;
  state: FlashState;
  attempt: Attempt | null;
  quizDeckId?: string;
  /** The cards the session started with (for the word list). */
  studied: readonly StudyCard[];
  /** Nothing was rated (closed straight away). */
  empty?: boolean;
}

export function SessionEnd({ mode, title, backTo, state, attempt, quizDeckId, studied, empty }: SessionEndProps) {
  useScrollTopOnMount();
  const cards = useSrs((s) => s.cards);
  const now = useNow();
  const summary = flashSummary(state);
  const terms = useMemo(() => new Map(studied.map((c) => [c.key, c.item.term])), [studied]);
  // Only cards the review screen can show: vocabulary decks that still exist (other features may share the SRS store).
  const stillDue = useMemo(() => {
    const decks = new Set(manifest.vocabDecks.map((d) => d.id));
    return Object.entries(cards).filter(([key, c]) => decks.has(deckOf(key)) && isDue(c, now)).length;
  }, [cards, now]);

  if (empty) {
    return (
      <Page skill="vocabulary" width="narrow" title={title}>
        <PageHeader back={backTo} title={title} />
        <EmptyState art={<Mascot mood="sleep" size={120} />} title="No cards rated this time" body="Come back whenever you are ready. Your place is saved." action={<Button to={backTo}>Back</Button>} />
      </Page>
    );
  }

  const pct = summary.seen > 0 ? summary.known / summary.seen : 0;
  const mood = pct >= 0.9 ? 'cheer' : pct >= 0.6 ? 'proud' : 'happy';
  const headline = mode === 'learn' ? (summary.seen === 1 ? 'One new word met!' : `${summary.seen} new words met!`) : pct >= 0.9 ? 'Brilliant memory!' : 'Review done!';
  const learnedKeys = state.order.filter((k) => k in state.first);
  const itemIds = learnedKeys.map((k) => k.slice(k.indexOf('/') + 1));

  return (
    <Page skill="vocabulary" width="narrow" title={`${title}: done`}>
      <Card padding="none" className="relative mt-2 overflow-hidden text-center">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-skill-soft to-transparent" />
        <div className="relative flex flex-col items-center px-5 pb-6 pt-8 sm:px-8">
          <div className="relative">
            <Sparkles size={44} className="absolute -left-8 top-2" />
            <Mascot mood={mood} size={140} animated label={`Nimbus is ${mood === 'cheer' ? 'cheering' : 'proud of you'}`} />
            <Sparkles size={32} className="absolute -right-6 bottom-6" />
          </div>
          <h1 className="mt-3 font-display text-[1.75rem] font-extrabold tracking-tight text-ink sm:text-3xl">{headline}</h1>
          <p className="mt-1 text-[0.9375rem] text-muted">{title}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-6">
            <ProgressRing value={pct * 100} size={96} thickness={10} label="Known first time" tone={pct >= 0.9 ? 'good' : 'skill'}>
              <span className="font-display text-xl font-extrabold text-ink tabular">{summary.known}/{summary.seen}</span>
            </ProgressRing>
            <div className="text-left">
              <p className="text-[0.875rem] font-semibold text-muted">Known first time</p>
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 font-display text-lg font-extrabold text-ink ring-1 ring-line">
                <XpGem size={22} /> +{attempt?.xp ?? 0} XP
              </p>
            </div>
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Your ratings">
            {(['again', 'hard', 'good', 'easy'] as const).map((r) =>
              summary.counts[r] > 0 ? (
                <li key={r} className={`rounded-full border px-3 py-1 text-[0.875rem] font-bold ${RATING_META[r].tone}`}>
                  {RATING_META[r].label} · {summary.counts[r]}
                </li>
              ) : null,
            )}
          </ul>

          <div className="mt-7 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
            {mode === 'learn' && quizDeckId ? (
              <>
                <Button to={quizHref(quizDeckId, itemIds)} size="lg" icon={ListChecks}>Quiz these words</Button>
                <Button to={backTo} variant="outline" size="lg">Back to the deck</Button>
              </>
            ) : (
              <>
                <Button to={backTo} size="lg" icon={Check}>Done</Button>
                {stillDue > 0 ? <Button to={reviewHref()} variant="outline" size="lg" icon={RotateCcw}>Review {stillDue} more</Button> : null}
              </>
            )}
          </div>
        </div>
      </Card>

      <section aria-labelledby="session-words" className="mt-6">
        <h2 id="session-words" className="mb-3 font-display text-lg font-extrabold tracking-tight text-ink">{plural(learnedKeys.length, 'word')} in this session</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {learnedKeys.map((key) => {
            const stage = wordStage(cards[key], now);
            const first = state.first[key];
            const term = terms.get(key) ?? key.slice(key.indexOf('/') + 1).replace(/-/g, ' ');
            return (
              <li key={key} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                <span className="min-w-0 flex-1 truncate font-display font-bold text-ink">{term}</span>
                {first === 'again' ? <Badge tone="warn" size="sm">Practised</Badge> : <Badge tone="good" size="sm" icon={Check}>Knew it</Badge>}
                <span className="w-20 shrink-0 text-right text-[0.8125rem] text-muted tabular">{stage.when.replace('Next in ', 'in ')}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex items-center gap-1.5 text-[0.875rem] text-muted">
          <ArrowRight aria-hidden="true" className="size-4" /> Nimbus brings each word back right before you would forget it.
        </p>
      </section>
    </Page>
  );
}
