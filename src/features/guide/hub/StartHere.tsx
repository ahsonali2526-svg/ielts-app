import { Link } from 'react-router';
import { ArrowRight, Check, ChevronRight, Footprints, PartyPopper, Sparkles as SparklesIcon } from 'lucide-react';
import type { ArticleEntry } from '@/content';
import { Mascot, SkyScene, type MascotMood } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, Card, cx } from '@/ui';
import { countRead, isRead, nextUnread, shelfDef, shelfIdFor, startHere } from '../logic';

type Stage = 'start' | 'next' | 'finished';

interface Plan {
  stage: Stage;
  trio: ArticleEntry[];
  primary?: ArticleEntry;
}

/** What the hero offers: the starter trio, then the next three unread articles, then a well-done message. */
function planFor(articles: readonly ArticleEntry[], done: Readonly<Record<string, number>>): Plan {
  const starters = startHere(articles);
  const firstStarter = nextUnread(starters, done);
  if (firstStarter) return { stage: 'start', trio: starters, primary: firstStarter };
  const rest = articles.filter((a) => !starters.some((s) => s.id === a.id) && !isRead(done, a.id));
  if (rest.length > 0) return { stage: 'next', trio: rest.slice(0, 3), primary: rest[0] };
  return { stage: 'finished', trio: [] };
}

const COPY: Record<Stage, { eyebrow: string; title: string; mood: MascotMood }> = {
  start: { eyebrow: 'Start here', title: 'New to IELTS? Read these three first', mood: 'read' },
  next: { eyebrow: 'Up next', title: 'Great start. Here is what to read next', mood: 'wave' },
  finished: { eyebrow: 'All read', title: 'You have read the whole guide', mood: 'cheer' },
};

/** The hero of the guide hub: one obvious next read, with Nimbus on a dawn sky. */
export function StartHere({ articles, className }: { articles: readonly ArticleEntry[]; className?: string }) {
  const done = useProgress((s) => s.done);
  const plan = planFor(articles, done);
  const copy = COPY[plan.stage];
  const minutes = plan.trio.reduce((sum, a) => sum + a.minutes, 0);
  const readInTrio = countRead(plan.trio, done);

  return (
    <Card padding="none" className={cx('overflow-hidden', className)}>
      <div className="grid md:grid-cols-[minmax(0,1fr)_16rem] lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <div className="p-5 sm:p-6 md:p-7">
          <p className="inline-flex h-7 items-center gap-1.5 rounded-full bg-skill-soft px-3 text-[0.8125rem] font-bold text-skill-ink">
            {plan.stage === 'finished' ? <PartyPopper aria-hidden="true" className="size-3.5" /> : plan.stage === 'next' ? <SparklesIcon aria-hidden="true" className="size-3.5" /> : <Footprints aria-hidden="true" className="size-3.5" />}
            {copy.eyebrow}
          </p>
          <h2 className="mt-3 font-display text-[1.375rem] leading-tight font-extrabold tracking-tight text-balance text-ink [word-spacing:0.06em] sm:text-2xl">{copy.title}</h2>
          <p className="mt-1.5 text-[0.9375rem] text-muted">
            {plan.stage === 'finished'
              ? 'Every article is ticked off. Keep your knowledge fresh with the myths and the questions people ask most.'
              : `About ${minutes} minutes in all, a few minutes each.`}
          </p>

          {plan.trio.length > 0 ? (
            <ol className="mt-4 space-y-2">
              {plan.trio.map((a, i) => {
                const read = isRead(done, a.id);
                return (
                  <li key={a.id}>
                    <Link
                      to={`/guide/article/${a.id}`}
                      className="group flex min-h-14 items-center gap-3 rounded-2xl border border-line/70 bg-surface-2/70 px-3 py-2.5 transition-[border-color,background-color,transform] duration-200 hover:border-skill/45 hover:bg-surface active:scale-[0.99]"
                    >
                      <span
                        className={cx(
                          'tabular grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold',
                          read ? 'bg-good text-white' : 'bg-linear-to-br from-skill-from to-skill-to text-white',
                        )}
                      >
                        {read ? <Check aria-hidden="true" className="size-4" strokeWidth={3} /> : i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate font-display text-[0.9375rem] font-bold', read ? 'text-muted' : 'text-ink')}>{a.title}</span>
                        <span className="block text-[0.8125rem] text-muted">
                          {shelfDef(shelfIdFor(a.section)).label} · {a.minutes} min{read ? ' · Read' : ''}
                        </span>
                      </span>
                      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-skill-ink" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            {plan.primary ? (
              <Button size="lg" to={`/guide/article/${plan.primary.id}`} iconRight={ArrowRight} className="max-sm:w-full">
                {plan.stage === 'start' && readInTrio === 0 ? 'Start reading' : 'Read next'}
              </Button>
            ) : (
              <Button size="lg" to="/guide/myths" iconRight={ArrowRight} className="max-sm:w-full">
                Bust some myths
              </Button>
            )}
            {plan.trio.length > 0 ? (
              <span className="text-sm font-semibold text-muted">
                <span className="tabular text-ink">{readInTrio}</span> of {plan.trio.length} done
              </span>
            ) : null}
          </div>
        </div>

        <div aria-hidden="true" className="relative order-first h-32 overflow-hidden sm:h-40 md:order-none md:h-auto">
          <SkyScene className="absolute inset-0" />
          <div className="absolute inset-x-0 bottom-2 flex justify-center md:bottom-6">
            <Mascot mood={copy.mood} size={132} animated className="max-md:h-auto max-md:w-24" />
          </div>
        </div>
      </div>
    </Card>
  );
}
