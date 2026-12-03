/** /games: the daily challenge banner with its week of ticks, a few numbers, and a card for every game. */
import { ArrowRight, CalendarCheck, Clock, Gamepad2, Play, Star, Trophy, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { Mascot, SkillArt, StarField, StreakFlame } from '@/graphics/art';
import { dayKey, formatDate } from '@/lib/dates';
import { useProgress } from '@/store';
import { Badge, Button, Card, Page, PageHeader, SectionTitle, SkillScope, Stat, cx } from '@/ui';
import { hasContent } from './content';
import { DAILY_ID, todaysDaily } from './logic/daily';
import { gameRecord, gamesPlayed, type GameRecord } from './logic/records';
import { GAMES, gameById, type GameMeta } from './meta';
import { DailyWeek, useDailyHistory } from './ui/DailyWeek';
import { GameArt } from './ui/GameArt';

function MiniStars({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center" role="img" aria-label={`Best round ${n} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <Star key={i} aria-hidden="true" className={cx('size-4', i < n ? 'fill-gold text-gold' : 'fill-surface-3 text-line-strong')} />
      ))}
    </span>
  );
}

function GameCard({ meta, record, index }: { meta: GameMeta; record: GameRecord; index: number }) {
  const ready = hasContent(meta.needs);
  return (
    <SkillScope skill={meta.scope} as="li" className="animate-rise list-none" style={{ animationDelay: `${index * 40}ms` }}>
      <Card to={ready ? `/games/${meta.id}` : undefined} padding="none" className={cx('group flex h-full flex-row overflow-hidden sm:flex-col', !ready && 'opacity-70')}>
        <div className="relative w-28 shrink-0 overflow-hidden sm:w-full">
          <GameArt game={meta.id} slice className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04] sm:h-auto" />
          <span className="absolute top-3 left-3 hidden items-center gap-1 rounded-full bg-surface/90 px-2.5 py-1 text-xs font-bold text-ink shadow-card backdrop-blur sm:inline-flex">
            <Clock className="size-3.5 text-skill" aria-hidden="true" /> {meta.length}
          </span>
          {record.plays === 0 && ready ? (
            <Badge tone="gold" variant="solid" size="sm" className="absolute top-2 right-2 shadow-card sm:top-3 sm:right-3">New</Badge>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4 sm:gap-2 sm:p-5">
          <div className="flex flex-col items-start gap-1">
            <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{meta.title}</h3>
            <Badge tone="skill" size="sm">{meta.trains}</Badge>
          </div>
          <p className="text-[15px] leading-snug text-muted">{meta.blurb}</p>
          <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
            {!ready ? (
              <span className="text-muted">Content on its way</span>
            ) : record.plays ? (
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
                <MiniStars n={record.bestStars} />
                <span>
                  Best{' '}
                  <strong className="font-display tabular text-ink">
                    {record.bestScore !== null ? `${record.bestScore.toLocaleString('en-GB')} pts` : `${Math.round((record.pct ?? 0) * 100)}%`}
                  </strong>
                </span>
              </span>
            ) : (
              <span className="text-muted">Not played yet</span>
            )}
            {ready ? (
              <span className="inline-flex items-center gap-1 font-bold text-skill-ink">
                Play <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            ) : null}
          </div>
        </div>
      </Card>
    </SkillScope>
  );
}

function DailyBanner({ today }: { today: string }) {
  const attempts = useProgress((s) => s.attempts);
  const done = todaysDaily(attempts, today, dayKey);
  const { streak } = useDailyHistory(today);
  const meta = gameById(DAILY_ID);
  const ready = meta ? hasContent(meta.needs) : false;
  return (
    <SkillScope skill="games" as="section" aria-labelledby="daily-title">
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-skill-from to-skill-to p-5 text-white shadow-raised sm:p-7">
        <StarField className="absolute inset-0 opacity-50" count={40} seed={11} />
        <div className="pointer-events-none absolute -right-10 -bottom-16 size-64 rounded-full bg-surface/10" aria-hidden="true" />
        <div className="relative grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/20 px-3 py-1 text-xs font-bold tracking-wide uppercase">
                <CalendarCheck className="size-3.5" aria-hidden="true" /> {formatDate(today, 'long')}
              </span>
              {streak > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface/20 px-3 py-1 text-xs font-bold">
                  <Zap className="size-3.5" aria-hidden="true" /> {streak}-day streak
                </span>
              ) : null}
            </div>
            <h2 id="daily-title" className="font-display text-2xl font-extrabold tracking-tight [text-shadow:0_1px_2px_rgb(0_0_0/0.2)] sm:text-3xl">
              {done ? 'Daily challenge: done!' : 'Daily challenge'}
            </h2>
            <p className="max-w-md text-[15px] text-white/90">
              {done
                ? `You scored ${done.correct ?? 0} of ${done.total ?? 10} today. Practise the same set or come back tomorrow for a new one.`
                : 'Ten mixed questions, the same for everyone today. Your first go counts.'}
            </p>
            <DailyWeek today={today} onGradient />
            <div className="mt-1">
              <Button
                to={ready ? `/games/${DAILY_ID}` : undefined}
                disabled={!ready}
                size="lg"
                variant="soft"
                icon={done ? Gamepad2 : Play}
                className="w-full bg-surface text-skill-ink hover:bg-surface-2 sm:w-auto"
              >
                {!ready ? 'Coming soon' : done ? 'Practise today’s set' : 'Play today’s challenge'}
              </Button>
            </div>
          </div>
          <div className="relative hidden flex-col items-center sm:flex">
            <Mascot mood={done ? 'proud' : 'cheer'} size={150} animated />
            {streak > 0 ? (
              <div className="-mt-4">
                <StreakFlame days={streak} active={!!done} size={56} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </SkillScope>
  );
}

export function GamesHub() {
  const today = useMemo(() => dayKey(), []);
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const games = GAMES.filter((g) => g.id !== DAILY_ID);
  const records = useMemo(() => Object.fromEntries(GAMES.map((g) => [g.id, gameRecord(g.id, attempts, best)])), [attempts, best]);
  const played = gamesPlayed(attempts);
  const tried = GAMES.filter((g) => (records[g.id]?.plays ?? 0) > 0).length;
  const stars = GAMES.reduce((sum, g) => sum + (records[g.id]?.bestStars ?? 0), 0);

  return (
    <Page skill="games" title="Games">
      <PageHeader
        eyebrow="Games"
        eyebrowIcon={Gamepad2}
        title="Play and practise"
        subtitle="Quick rounds that make practice fun. Fresh questions every time you play."
        art={<SkillArt skill="games" size={140} className="h-auto w-full" />}
      />
      <div className="flex flex-col gap-8">
        <DailyBanner today={today} />

        <div className="grid grid-cols-3 gap-3">
          <Stat icon={Gamepad2} label="Rounds played" value={played} />
          <Stat icon={Trophy} label="Games tried" value={tried} unit={`of ${GAMES.length}`} />
          <Stat icon={Star} label="Best stars" value={stars} unit={`of ${GAMES.length * 3}`} />
        </div>

        <section aria-labelledby="all-games">
          <SectionTitle title={<span id="all-games">All games</span>} count={games.length} subtitle="Pick one. Each round takes a minute or three." />
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {games.map((g, i) => (
              <GameCard key={g.id} meta={g} record={records[g.id] ?? gameRecord(g.id, [], {})} index={i} />
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
