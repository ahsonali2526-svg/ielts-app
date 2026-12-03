/**
 * The hub's hero: three headline numbers, the week's review forecast and one big call to action (review what is
 * due, else learn new words in the suggested deck, else browse).
 */
import { useMemo } from 'react';
import { ArrowRight, CalendarClock, Layers, Sparkles, Trophy } from 'lucide-react';
import type { DeckEntry } from '@/content';
import { Mascot } from '@/graphics/art';
import { reviewForecast, useNow, useSrs, useSrsSummary } from '@/store';
import { Button, Card, cx } from '@/ui';
import { learnHref, plural, reviewHref } from '../parts';

interface HubHeroProps {
  /** Deck to suggest for new words (null when every word has been seen or there are no decks). */
  suggested: DeckEntry | null;
  totalWords: number;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function HubHero({ suggested, totalWords }: HubHeroProps) {
  const summary = useSrsSummary();
  const cards = useSrs((s) => s.cards);
  const now = useNow();
  const forecast = useMemo(() => reviewForecast(cards, 7, now), [cards, now]);
  const learned = summary.review + summary.mastered;
  const due = summary.due;
  const peak = Math.max(1, ...forecast.map((d) => d.count));
  const fresh = summary.total === 0;

  return (
    <Card padding="none" className="relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-skill-soft via-transparent to-transparent" />
      <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <dl className="grid grid-cols-3 gap-2 sm:gap-4">
            <HeroStat icon={Layers} label="Words learned" short="Learned" value={learned} />
            <HeroStat icon={Trophy} label="Mastered" value={summary.mastered} gold />
            <HeroStat icon={CalendarClock} label="Due today" short="Due" value={due} highlight={due > 0} />
          </dl>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            {due > 0 ? (
              <Button to={reviewHref()} size="lg" iconRight={ArrowRight} className="sm:min-w-64">
                Review {plural(due, 'due card')}
              </Button>
            ) : suggested ? (
              <Button to={learnHref(suggested.id)} size="lg" icon={Sparkles} className="sm:min-w-64">
                {fresh ? 'Learn your first words' : 'Learn new words'}
              </Button>
            ) : (
              <Button size="lg" iconRight={ArrowRight} onClick={() => document.getElementById('vocab-decks')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                Browse the decks
              </Button>
            )}
            <p className="text-[0.9375rem] text-muted">
              {due > 0
                ? 'A few minutes now keeps every word fresh.'
                : suggested
                  ? <>{fresh ? 'Ten words a day adds up fast. Start with' : 'All caught up. Next up:'} <strong className="font-semibold text-ink">{suggested.title}</strong>.</>
                  : `${plural(totalWords, 'word')} to explore.`}
            </p>
          </div>
        </div>

        <div className="flex items-end gap-5 lg:flex-col lg:items-center">
          <span className="hidden sm:block"><Mascot mood={due > 0 ? 'wave' : fresh ? 'wave' : 'proud'} size={fresh ? 140 : 112} animated /></span>
          {fresh ? null : <figure className="min-w-0 flex-1 lg:w-60 lg:flex-none">
            <figcaption className="mb-2 text-[0.8125rem] font-semibold text-muted">Reviews this week</figcaption>
            <ol className="flex h-16 items-end gap-1.5" aria-label="Cards due on each of the next seven days">
              {forecast.map((d, i) => {
                const date = new Date(`${d.day}T12:00:00`);
                const name = i === 0 ? 'Today' : DAY_NAMES[date.getDay()] ?? '';
                return (
                  <li key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="sr-only">{`${name}: ${d.count}`}</span>
                    <span
                      aria-hidden="true"
                      className={cx('w-full rounded-md transition-[height] duration-500', d.count > 0 ? (i === 0 ? 'bg-skill' : 'bg-skill/45') : 'bg-line')}
                      style={{ height: `${Math.max(8, (d.count / peak) * 100)}%` }}
                    />
                    <span aria-hidden="true" className={cx('text-[0.6875rem] font-semibold', i === 0 ? 'text-skill-ink' : 'text-faint')}>
                      {i === 0 ? 'Now' : name.slice(0, 2)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </figure>}
        </div>
      </div>
    </Card>
  );
}

function HeroStat({ icon: Icon, label, short, value, gold, highlight }: { icon: typeof Layers; label: string; short?: string; value: number; gold?: boolean; highlight?: boolean }) {
  return (
    <div className={cx('rounded-2xl border p-3 sm:p-4', highlight ? 'border-skill/40 bg-skill-soft' : 'border-line bg-surface')}>
      <dt className="flex items-center gap-1.5 text-[0.75rem] font-semibold text-muted sm:text-[0.8125rem]">
        <Icon aria-hidden="true" className={cx('hidden size-4 shrink-0 sm:block', gold ? 'text-gold' : 'text-skill')} />
        {short ? (
          <>
            <span className="truncate sm:hidden">{short}</span>
            <span className="hidden truncate sm:inline">{label}</span>
          </>
        ) : (
          <span className="truncate">{label}</span>
        )}
      </dt>
      <dd className="mt-1 font-display text-[1.75rem] font-extrabold leading-none tracking-tight text-ink tabular sm:text-4xl">{value.toLocaleString('en-GB')}</dd>
    </div>
  );
}
