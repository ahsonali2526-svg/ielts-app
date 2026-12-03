/**
 * Word of the day: the same word all day for everyone (picked by date from every deck in the bank), with its
 * meaning, an example, read-aloud buttons and "Add to my review", which puts it into the flashcard schedule.
 */
import { useState } from 'react';
import { BookMarked, Check, ChevronRight, Plus, Sparkles as SparklesIcon } from 'lucide-react';
import { manifest, loadDeck, useContent } from '@/content';
import { SpeakButton } from '@/engine/audio';
import { EmptyArt } from '@/graphics/art';
import { play } from '@/lib/sound';
import { useSrs } from '@/store';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, SkillScope, toast } from '@/ui';
import { wordAt, wordOfDayRef } from '../logic/dashboard';

/** Parts of speech are stored as plain words already; only "linker" reads better spelt out. */
const posLabel = (pos: string) => (pos === 'linker' ? 'linking word' : pos);

export function WordOfDay({ day }: { day: string }) {
  const ref = wordOfDayRef(manifest.vocabDecks, day);
  const [retry, setRetry] = useState(0);
  const deckId = ref?.deckId ?? '';
  const { data, loading, error } = useContent(() => (deckId ? loadDeck(deckId) : Promise.resolve(null)), [deckId, retry]);
  const item = ref && data ? wordAt(data.items, ref.index) : undefined;
  const key = item ? `${deckId}/${item.id}` : '';
  const inReview = useSrs((s) => (key ? s.cards[key] !== undefined : false));

  const add = () => {
    if (!key || inReview) return;
    try {
      // "hard" puts a new card on the 10-minute learning step: it comes straight back in the next review.
      useSrs.getState().grade(key, 'hard');
      play('correct');
      toast.success('Added to your review', { description: 'You will see it again in about 10 minutes.' });
    } catch {
      toast.error('Could not add this word', { description: 'Please try again in a moment.' });
    }
  };

  return (
    <SkillScope skill="vocabulary" as="section" aria-label="Word of the day">
      <Card className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-linear-to-br from-skill-from to-skill-to opacity-[0.12] blur-2xl" />
        <div className="relative flex items-center justify-between gap-3">
          <Badge tone="skill" icon={SparklesIcon}>Word of the day</Badge>
        </div>

        {!ref || (data && data.items.length === 0) ? (
          <EmptyState compact outlined={false} art={<EmptyArt kind="no-content" size={120} />} title="Words are on their way" body="New vocabulary decks will appear here soon." />
        ) : loading ? (
          <div aria-busy="true" className="mt-4 space-y-3">
            <Skeleton className="h-9 w-2/3" />
            <Skeleton variant="text" lines={3} />
            <Skeleton className="h-11 w-44" />
          </div>
        ) : error || !item || !data ? (
          <ErrorState compact className="mt-3" title="Today's word did not load" error={error} onRetry={() => setRetry((n) => n + 1)} />
        ) : (
          <div className="relative">
            <div className="mt-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p lang="en" className="break-words font-display text-3xl font-extrabold leading-tight tracking-tight text-skill-ink">{item.term}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  <span className="font-semibold text-skill-ink">{posLabel(item.pos)}</span>
                  {item.ipa ? <span className="font-serif">{item.ipa}</span> : null}
                  <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs font-bold text-muted">Band {item.band}</span>
                </p>
              </div>
              <SpeakButton text={item.term} variant="solid" />
            </div>
            <p className="mt-3 text-pretty text-[0.9375rem] leading-relaxed text-ink">{item.definition}</p>
            <figure className="mt-3 flex items-start gap-2 rounded-2xl bg-skill-soft px-4 py-3">
              <blockquote className="min-w-0 flex-1 text-pretty font-serif text-[0.9375rem] leading-relaxed text-ink">“{item.example}”</blockquote>
              <SpeakButton text={item.example} size="sm" variant="ghost" label="Listen to the example" className="-my-1 -mr-2" />
            </figure>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {inReview ? (
                <span className="inline-flex h-11 items-center gap-2 rounded-2xl bg-good-soft px-4 font-display text-[0.9375rem] font-bold text-good-ink animate-pop">
                  <Check aria-hidden="true" className="size-4" strokeWidth={3} />
                  In your review
                </span>
              ) : (
                <Button variant="soft" icon={Plus} onClick={add}>
                  Add to my review
                </Button>
              )}
              <Button variant="ghost" size="sm" icon={BookMarked} iconRight={ChevronRight} to={`/vocabulary/deck/${deckId}`} className="max-w-full">
                <span className="truncate">{data.title}</span>
              </Button>
            </div>
          </div>
        )}
      </Card>
    </SkillScope>
  );
}
