/**
 * Achievements: a summary (earned count, tiers, newest badge), every badge grouped with locked or unlocked art,
 * progress hints and earned dates, a detail modal, and the 20-level ladder with titles.
 */
import { useMemo, useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { BadgeArt, TrophyScene } from '@/graphics/art';
import { dayKey, formatDate } from '@/lib/dates';
import { useBadgeShelf, useGame, type BadgeShelfItem } from '@/store';
import { Badge, Button, Card, Modal, ProgressBar, Segmented, cx } from '@/ui';
import { TIER_LABEL, TIER_ORDER, badgeProgressText, badgeRoute, filterShelf, latestBadge, levelLadder, tierCounts, type BadgeFilter } from '../logic/badges';
import { rise } from '../parts';
import { LevelLadder } from './LevelLadder';

const TIER_TONE = { bronze: 'warn', silver: 'neutral', gold: 'gold', diamond: 'info' } as const;

export function AchievementsTab() {
  const shelf = useBadgeShelf();
  const xp = useGame((s) => s.xp);
  const [filter, setFilter] = useState<BadgeFilter>('all');
  const [open, setOpen] = useState<BadgeShelfItem | null>(null);

  const tiers = useMemo(() => tierCounts(shelf), [shelf]);
  const latest = useMemo(() => latestBadge(shelf), [shelf]);
  const groups = useMemo(() => filterShelf(shelf, filter), [shelf, filter]);
  const ladder = useMemo(() => levelLadder(xp), [xp]);
  const total = shelf.reduce((s, g) => s + g.items.length, 0);
  const earned = shelf.reduce((s, g) => s + g.earned, 0);

  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
        <Card padding="lg" {...rise(0, 'relative overflow-hidden')}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="mx-auto w-44 shrink-0 sm:mx-0 sm:w-52">
              <TrophyScene />
            </div>
            <div className="min-w-0 flex-1">
              <p className="tabular font-display text-4xl font-extrabold tracking-tight text-ink">
                {earned} <span className="text-xl font-bold text-muted">of {total} badges</span>
              </p>
              <ProgressBar value={earned} max={Math.max(1, total)} tone="gold" glow className="mt-3" aria-label="Badges earned" />
              <p className="mt-3 text-sm text-muted">
                {latest ? <>Newest: <strong className="text-ink">{latest.badge.title}</strong>, {formatDate(dayKey(latest.earnedAt ?? Date.now()), 'long')}.</> : 'Your first badge is one activity away. Finish any set to earn First Steps.'}
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap" aria-label="Badges by tier">
                {TIER_ORDER.map((t) => (
                  <li key={t} className="flex items-center gap-2 rounded-full bg-surface-2 py-1 pl-1 pr-3">
                    <BadgeArt glyph="star" tier={t} size={28} locked={tiers[t].earned === 0} />
                    <span className="tabular text-sm font-bold text-ink">{tiers[t].earned}<span className="font-semibold text-muted">/{tiers[t].total}</span></span>
                    <span className="sr-only">{TIER_LABEL[t]}</span>
                    <span aria-hidden="true" className="text-xs font-semibold text-muted max-sm:hidden">{TIER_LABEL[t]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        <Segmented<BadgeFilter>
          label="Show badges"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'earned', label: `Earned (${earned})` },
            { value: 'locked', label: `Locked (${total - earned})` },
          ]}
          className="self-start"
        />

        {groups.length === 0 ? (
          <Card tone="soft" padding="lg" className="text-center">
            <p className="font-bold text-ink">{filter === 'earned' ? 'No badges yet' : 'You have every badge!'}</p>
            <p className="mt-1 text-sm text-muted">{filter === 'earned' ? 'Finish any activity to earn your first.' : 'Cloud Nine indeed. Amazing work.'}</p>
          </Card>
        ) : (
          groups.map((g, gi) => (
            <section key={g.group} aria-labelledby={`bg-${g.group}`} {...rise(gi + 1)}>
              <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
                <h2 id={`bg-${g.group}`} className="font-display text-lg font-extrabold tracking-tight text-ink">{g.title}</h2>
                <span className="tabular text-sm font-semibold text-muted">{g.earned} of {shelf.find((s) => s.group === g.group)?.items.length ?? g.items.length}</span>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))]">
                {g.items.map((item) => (
                  <li key={item.badge.id}>
                    <BadgeTile item={item} onOpen={() => setOpen(item)} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      <aside aria-label="Levels" className="min-w-0 lg:sticky lg:top-6">
        <LevelLadder rungs={ladder} xp={xp} />
      </aside>

      <BadgeModal item={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function BadgeTile({ item, onOpen }: { item: BadgeShelfItem; onOpen: () => void }) {
  const got = item.earnedAt !== null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        'group flex h-full w-full flex-col items-center gap-2 rounded-3xl border p-4 text-center transition',
        'hover:-translate-y-0.5 hover:shadow-raised',
        got ? 'border-gold/40 bg-surface shadow-card' : 'border-line bg-surface-2/70',
      )}
      aria-label={`${item.badge.title}, ${TIER_LABEL[item.badge.tier]}, ${got ? 'earned' : `locked, ${badgeProgressText(item)}`}`}
    >
      <BadgeArt glyph={item.badge.glyph} tier={item.badge.tier} locked={!got} size={68} className={cx('transition-transform group-hover:scale-105', got ? '' : 'opacity-90')} />
      <span className={cx('line-clamp-2 font-display text-[0.9375rem] font-extrabold leading-tight', got ? 'text-ink' : 'text-muted')}>{item.badge.title}</span>
      {got ? (
        <span className="text-xs font-semibold text-muted">{formatDate(dayKey(item.earnedAt ?? 0), 'short')}</span>
      ) : (
        <span className="w-full">
          <ProgressBar value={item.pct} max={1} size="sm" tone="brand" aria-hidden="true" />
          <span className="tabular mt-1 block truncate text-xs font-semibold text-muted">{badgeProgressText(item)}</span>
        </span>
      )}
    </button>
  );
}

function BadgeModal({ item, onClose }: { item: BadgeShelfItem | null; onClose: () => void }) {
  const got = item?.earnedAt != null;
  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      size="sm"
      title={item?.badge.title ?? ''}
      footer={
        item ? (
          <>
            <Button variant="outline" onClick={onClose}>Close</Button>
            {got ? null : <Button to={badgeRoute(item.badge.group)} iconRight={ArrowRight} data-autofocus>Go and earn it</Button>}
          </>
        ) : null
      }
    >
      {item ? (
        <div className="flex flex-col items-center gap-4 text-center">
          <div className={cx('rounded-full p-4', got ? 'bg-linear-to-br from-gold/25 to-brand/15' : 'bg-surface-2')}>
            <BadgeArt glyph={item.badge.glyph} tier={item.badge.tier} locked={!got} size={132} className={got ? 'animate-pop' : ''} />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Badge tone={TIER_TONE[item.badge.tier]}>{TIER_LABEL[item.badge.tier]}</Badge>
            {got ? <Badge tone="good">Earned {formatDate(dayKey(item.earnedAt ?? 0), 'long')}</Badge> : <Badge tone="neutral" icon={Lock}>Locked</Badge>}
          </div>
          <p className="text-ink">{item.badge.description}</p>
          {got ? null : (
            <div className="w-full">
              <ProgressBar value={item.pct} max={1} tone="brand" showValue={badgeProgressText(item)} aria-label="Progress" />
              <p className="mt-2 text-sm text-muted">{item.pct >= 0.75 ? 'So close! One more push.' : item.pct > 0 ? 'You are on your way.' : 'Not started yet. You can do this.'}</p>
            </div>
          )}
          {got ? <p className="text-sm font-semibold text-good-ink">Earned it. Well done!</p> : null}
        </div>
      ) : null}
    </Modal>
  );
}
