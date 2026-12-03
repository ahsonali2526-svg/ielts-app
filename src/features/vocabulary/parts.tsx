/**
 * Small pieces shared by the vocabulary screens: deck art, the strength dots, progress hooks and link helpers.
 */
import { memo, useEffect, useMemo, type MouseEvent, type ReactNode } from 'react';
import {
  BookA, GraduationCap, Layers, Link2, MessagesSquare, Puzzle, Quote, Repeat2, TrendingUp, type LucideIcon,
} from 'lucide-react';
import type { DeckEntry } from '@/content';
import { TopicArt } from '@/graphics/art';
import { useNow, useSrs } from '@/store';
import { cx, skillScopeClass } from '@/ui';
import { categoryMeta } from './logic/categories';
import { deckProgress, progressByDeck, type DeckProgress, type DeckRow } from './logic/progress';

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  topic: BookA,
  academic: GraduationCap,
  collocations: Link2,
  'phrasal-verbs': Puzzle,
  idioms: Quote,
  linking: Repeat2,
  'task1-language': TrendingUp,
  'speaking-phrases': MessagesSquare,
};

export const categoryIcon = (category: string): LucideIcon => CATEGORY_ICONS[category] ?? Layers;

/** Bookmark key of one word (`${kind}/${refId}` with refId = the SRS card key). */
export const bookmarkKey = (deckId: string, itemId: string) => `vocabulary/${deckId}/${itemId}`;

/** Item ids of one deck the learner saved. */
export function savedIds(bookmarks: Readonly<Record<string, number>>, deckId: string): Set<string> {
  const prefix = `vocabulary/${deckId}/`;
  const out = new Set<string>();
  for (const key of Object.keys(bookmarks)) if (key.startsWith(prefix)) out.add(key.slice(prefix.length));
  return out;
}

export const deckHref = (id: string, word?: string) => `/vocabulary/deck/${encodeURIComponent(id)}${word ? `?word=${encodeURIComponent(word)}` : ''}`;
export const learnHref = (id: string) => `/vocabulary/learn/${encodeURIComponent(id)}`;
export const quizHref = (id: string, words?: readonly string[]) =>
  `/vocabulary/quiz/${encodeURIComponent(id)}${words && words.length > 0 ? `?words=${words.map(encodeURIComponent).join(',')}` : ''}`;
export const reviewHref = (deck?: string) => `/vocabulary/review${deck ? `?deck=${encodeURIComponent(deck)}` : ''}`;

/** Per-deck counts from the SRS store, re-derived every minute so due badges stay right. */
export function useDeckRows(): { rows: Map<string, DeckRow>; now: number } {
  const cards = useSrs((s) => s.cards);
  const now = useNow();
  const rows = useMemo(() => progressByDeck(cards, now), [cards, now]);
  return { rows, now };
}

export function useDeckProgress(deckId: string, total: number): DeckProgress {
  const { rows } = useDeckRows();
  return useMemo(() => deckProgress(rows, deckId, total), [rows, deckId, total]);
}

interface DeckGlyphProps {
  deck: Pick<DeckEntry, 'category' | 'topic'>;
  size?: number;
  className?: string;
}

/** Topic decks show their TopicArt tile; the other decks a gradient tile in their category colour with an icon. */
export const DeckGlyph = memo(function DeckGlyph({ deck, size = 48, className }: DeckGlyphProps) {
  if (deck.category === 'topic' && deck.topic) return <TopicArt topic={deck.topic} size={size} className={cx('shrink-0', className)} />;
  const Icon = categoryIcon(deck.category);
  const scope = categoryMeta(deck.category).scope;
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cx(
        skillScopeClass(scope),
        'relative grid shrink-0 place-items-center overflow-hidden rounded-[30%] bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-3px_0_rgb(0_0_0/0.14)]',
        className,
      )}
    >
      <span className="absolute -right-1/4 -top-1/4 size-3/4 rounded-full bg-white/15" />
      <Icon className="relative" style={{ width: size * 0.48, height: size * 0.48 }} strokeWidth={2.2} />
    </span>
  );
});

/** Four dots for memory strength 0-4 (the label is always printed next to it, so colour is not the only signal). */
export function StrengthDots({ strength, className }: { strength: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('inline-flex items-center gap-0.5', className)}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cx('size-1.5 rounded-full transition-colors', i <= strength ? (strength === 4 ? 'bg-gold' : 'bg-skill') : 'bg-line-strong')} />
      ))}
    </span>
  );
}

/** Stops a click inside a clickable surface (a flashcard, an expandable row) from reaching it. */
export function Contain({ children, className }: { children: ReactNode; className?: string }) {
  const stop = (e: MouseEvent) => e.stopPropagation();
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <span className={className} onClick={stop} onKeyDown={(e) => e.stopPropagation()}>
      {children}
    </span>
  );
}

/** "1 word" / "12 words". */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** Scroll to the top once on mount (an end screen replaces a long session on the same route). */
export function useScrollTopOnMount(): void {
  useEffect(() => {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* not available (tests) */
    }
  }, []);
}
