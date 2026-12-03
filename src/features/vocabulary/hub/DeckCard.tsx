/**
 * One deck on the hub: art, title, word count, a learned / total bar and a due badge. The whole card links to the
 * deck screen.
 */
import { memo } from 'react';
import { CalendarClock, Check, Sparkle } from 'lucide-react';
import type { DeckEntry } from '@/content';
import { Badge, Card, ProgressBar, SkillScope } from '@/ui';
import { categoryMeta } from '../logic/categories';
import { learnedShare, type DeckProgress } from '../logic/progress';
import { DeckGlyph, deckHref, plural } from '../parts';

interface DeckCardProps {
  deck: DeckEntry;
  progress: DeckProgress;
  /** Compact tile (topic grid) or a fuller card with the description. */
  variant?: 'tile' | 'card';
}

export const DeckCard = memo(function DeckCard({ deck, progress, variant = 'card' }: DeckCardProps) {
  const meta = categoryMeta(deck.category);
  const share = learnedShare(progress);
  const complete = progress.total > 0 && progress.learned >= progress.total;
  return (
    <SkillScope skill={meta.scope} as="li" className="list-none">
      <Card to={deckHref(deck.id)} padding="none" className="flex h-full flex-col gap-3 p-4 sm:p-5" aria-label={`${deck.title}, ${plural(deck.count, 'word')}`}>
        <div className={variant === 'tile' ? 'flex flex-col items-start gap-2.5 sm:flex-row sm:gap-3' : 'flex items-start gap-3'}>
          <DeckGlyph deck={deck} size={variant === 'tile' ? 44 : 48} />
          <div className="min-w-0 flex-1">
            <h3 className="text-pretty font-display text-[1.0625rem] font-extrabold leading-snug tracking-tight text-ink">{shortTitle(deck)}</h3>
            <p className="mt-0.5 text-[0.8125rem] font-semibold text-muted tabular">{plural(deck.count, 'word')}</p>
          </div>
        </div>
        {variant === 'card' ? <p className="line-clamp-2 text-[0.9375rem] leading-relaxed text-muted">{deck.description}</p> : null}
        <div className="mt-auto">
          <ProgressBar value={share * 100} size="sm" tone={complete ? 'gold' : 'skill'} aria-label={`${progress.learned} of ${progress.total} learned`} />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[0.8125rem] text-muted tabular">
            <span>
              <strong className="font-semibold text-ink">{progress.learned}</strong> / {progress.total} learned
            </span>
            <StatusBadge progress={progress} complete={complete} />
          </div>
        </div>
      </Card>
    </SkillScope>
  );
});

function StatusBadge({ progress, complete }: { progress: DeckProgress; complete: boolean }) {
  if (progress.due > 0) {
    return (
      <Badge tone="warn" size="sm" icon={CalendarClock} className="shrink-0 tabular">
        {progress.due}<span className="sr-only"> due</span>
      </Badge>
    );
  }
  if (complete) {
    return (
      <Badge tone="gold" size="sm" icon={Check} className="shrink-0">
        Done
      </Badge>
    );
  }
  if (progress.seen === 0) {
    return (
      <Badge tone="skill" size="sm" icon={Sparkle} className="shrink-0">
        New
      </Badge>
    );
  }
  return null;
}

/** "Academic words: set 3" reads as "Set 3" inside its own section; other titles stay as written. */
function shortTitle(deck: DeckEntry): string {
  const label = categoryMeta(deck.category).label.toLowerCase();
  const [head, tail] = splitOnce(deck.title, ':');
  return tail && head.trim().toLowerCase() === label ? capitalise(tail.trim()) : deck.title;
}

function splitOnce(text: string, sep: string): [string, string | undefined] {
  const i = text.indexOf(sep);
  return i < 0 ? [text, undefined] : [text.slice(0, i), text.slice(i + 1)];
}

const capitalise = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
