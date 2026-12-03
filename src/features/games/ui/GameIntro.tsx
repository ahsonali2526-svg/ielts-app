/** The screen before a round: what the game is, how to play, your record, options, and one big Start. */
import { CalendarCheck, Clock, Flame, Gamepad2, Play, Star, Trophy } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { manifest } from '@/content';
import { formatDate, formatRelative } from '@/lib/dates';
import { useProgress } from '@/store';
import { Badge, Button, Card, EmptyState, Page, PageHeader, Select, Stat, cx } from '@/ui';
import { EmptyArt } from '@/graphics/art';
import { hasContent } from '../content';
import { gameRecord } from '../logic/records';
import { DAILY_ID, type DailyAttemptLike } from '../logic/daily';
import type { GameMeta } from '../meta';
import { DailyWeek, useDailyHistory } from './DailyWeek';
import { GameArt } from './GameArt';

/** The deck picker's "play a mix" choice (any value that is not a deck id plays a mix). */
export const MIXED_DECK = 'mixed';

const NEEDS_TEXT: Record<GameMeta['needs'], string> = {
  vocab: 'vocabulary decks',
  synonyms: 'vocabulary with synonyms',
  spelling: 'the spelling list',
  sentences: 'grammar lessons or the mistakes bank',
  collocations: 'collocation decks',
  mistakes: 'the common mistakes bank',
  mixed: 'some practice content',
};

export interface GameIntroProps {
  meta: GameMeta;
  onStart: () => void;
  deckId?: string;
  onDeck: (id: string) => void;
  day: string;
  doneToday?: DailyAttemptLike;
}

export function GameIntro({ meta, onStart, deckId, onDeck, day, doneToday }: GameIntroProps) {
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const record = useMemo(() => gameRecord(meta.id, attempts, best), [meta.id, attempts, best]);
  const ready = hasContent(meta.needs);
  const isDaily = meta.id === DAILY_ID;
  const daily = useDailyHistory(day);
  const decks = manifest.vocabDecks;
  // No saved deck (or one that has gone) plays a fresh mix, and the picker says so.
  const chosenDeck = decks.find((d) => d.id === deckId);

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key === 'Enter' && !e.defaultPrevented && target?.tagName !== 'SELECT' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, onStart]);

  const startLabel = isDaily ? (doneToday ? 'Practise today’s set' : 'Start today’s challenge') : record.plays ? 'Play' : 'Start';

  return (
    <Page skill={meta.scope} title={meta.title}>
      <PageHeader
        back="/games"
        backLabel="All games"
        eyebrow={meta.trains}
        eyebrowIcon={Gamepad2}
        title={meta.title}
        subtitle={meta.blurb}
        art={<GameArt game={meta.id} className="w-full overflow-hidden rounded-2xl shadow-raised sm:rounded-3xl" />}
      />

      {!ready ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title="Not enough to play with yet"
          body={`This game needs ${NEEDS_TEXT[meta.needs]}. New content arrives often, so check back soon.`}
          action={<Button to="/games" variant="skill" icon={Gamepad2}>Try another game</Button>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] lg:gap-6">
          <Card padding="lg" className="flex flex-col gap-5">
            <div>
              <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">How to play</h2>
              <ol className="mt-4 flex flex-col gap-3">
                {meta.rules.map((rule, i) => (
                  <li key={rule} className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-skill-soft font-display text-sm font-extrabold text-skill-ink">
                      {i + 1}
                    </span>
                    <span className="pt-1 text-ink">{rule}</span>
                  </li>
                ))}
              </ol>
            </div>

            {meta.id === 'word-match' && decks.length > 0 ? (
              <Select
                label="Deck"
                hint={chosenDeck ? `${chosenDeck.count} words in this deck` : 'A fresh mix of words every round'}
                value={chosenDeck?.id ?? MIXED_DECK}
                onValueChange={onDeck}
                options={[{ value: MIXED_DECK, label: 'Mixed words' }, ...decks.map((d) => ({ value: d.id, label: d.title }))]}
              />
            ) : null}

            {isDaily ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{formatDate(day, 'long')}</span>
                  {doneToday ? (
                    <Badge tone="good" icon={CalendarCheck}>
                      Done today: {doneToday.correct ?? 0}/{doneToday.total ?? 10}
                    </Badge>
                  ) : (
                    <Badge tone="skill">Counts today</Badge>
                  )}
                </div>
                <DailyWeek today={day} />
                {doneToday ? <p className="text-sm text-muted">Replays are practice: they do not change today’s score. A new set arrives tomorrow.</p> : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" /> About {meta.length}</span>
              <span aria-hidden="true">·</span>
              <span>New questions every round</span>
            </div>

            <Button size="lg" full variant="skill" icon={Play} onClick={onStart} className="mt-auto">
              {startLabel}
            </Button>
          </Card>

          <Card padding="lg" className="flex flex-col gap-4">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Your record</h2>
            {record.plays === 0 && !isDaily ? (
              <p className="text-muted">No rounds yet. Your best score and stars will show here.</p>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <Stat icon={Trophy} label="Best score" value={record.bestScore !== null ? record.bestScore.toLocaleString('en-GB') : '–'} />
              <Stat icon={Star} label="Best accuracy" value={record.pct !== null ? Math.round(record.pct * 100) : '–'} unit={record.pct !== null ? '%' : undefined} />
              <Stat icon={Gamepad2} label="Rounds" value={record.plays} />
              {isDaily ? (
                <Stat icon={Flame} label="Daily streak" value={daily.streak} unit={daily.streak === 1 ? 'day' : 'days'} />
              ) : (
                <Stat icon={Clock} label="Last played" value={record.lastAt ? formatRelative(record.lastAt) : '–'} />
              )}
            </div>
            <div className={cx('flex items-center gap-1', record.bestStars === 0 && 'opacity-60')} role="img" aria-label={`Best round: ${record.bestStars} of 3 stars`}>
              {[0, 1, 2].map((i) => (
                <Star key={i} aria-hidden="true" className={cx('size-6', i < record.bestStars ? 'fill-gold text-gold' : 'fill-surface-3 text-line-strong')} />
              ))}
              <span className="ml-2 text-sm text-muted">Best round</span>
            </div>
          </Card>
        </div>
      )}
    </Page>
  );
}
