/** Achievements tab: progress wording per badge, where to go to earn one, tier tallies and the level ladder. Pure. */
import { LEVELS, levelFor, type BadgeGroup, type BadgeTier } from '@/lib/gamification';
import { formatBand } from '@/lib/scoring';
import type { BadgeShelfGroup, BadgeShelfItem } from '@/store';
import { formatCount } from './format';

const hours = (seconds: number) => {
  const h = Math.max(0, seconds) / 3600;
  return h >= 10 || Number.isInteger(h) ? String(Math.floor(h)) : (Math.floor(h * 10) / 10).toFixed(1);
};

/** "8 of 10 sets" style progress for a locked badge (the bar itself uses `item.pct`). */
export function badgeProgressText(item: Pick<BadgeShelfItem, 'badge' | 'earnedAt' | 'value' | 'target'>): string {
  if (item.earnedAt !== null) return 'Earned';
  const { value, target } = item;
  switch (item.badge.group) {
    case 'time':
      return `${hours(value)} of ${hours(target)} hours`;
    case 'band':
      return value > 0 ? `Band ${formatBand(value)} of ${formatBand(target)}` : 'No band estimate yet';
    case 'level':
      return `Level ${formatCount(value)} of ${formatCount(target)}`;
    case 'streak':
      return `${formatCount(value)} of ${formatCount(target)} days`;
    case 'xp':
      return `${formatCount(value)} of ${formatCount(target)} XP`;
    default:
      return target <= 1 ? 'Not yet' : `${formatCount(value)} of ${formatCount(target)}`;
  }
}

const GROUP_ROUTES: Record<BadgeGroup, string> = {
  start: '/path',
  streak: '/path',
  habit: '/path',
  xp: '/path',
  level: '/path',
  vocabulary: '/vocabulary',
  reading: '/reading',
  listening: '/listening',
  writing: '/writing',
  speaking: '/speaking',
  grammar: '/grammar',
  accuracy: '/path',
  mock: '/mock',
  band: '/mock',
  games: '/games',
  guide: '/guide',
  quests: '/',
  time: '/path',
};

/** The screen where a badge of this group is earned. */
export function badgeRoute(group: BadgeGroup): string {
  return GROUP_ROUTES[group];
}

export const TIER_ORDER: readonly BadgeTier[] = ['bronze', 'silver', 'gold', 'diamond'];

export const TIER_LABEL: Record<BadgeTier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', diamond: 'Diamond' };

export function tierCounts(groups: readonly BadgeShelfGroup[]): Record<BadgeTier, { earned: number; total: number }> {
  const out = Object.fromEntries(TIER_ORDER.map((t) => [t, { earned: 0, total: 0 }])) as Record<BadgeTier, { earned: number; total: number }>;
  for (const group of groups) {
    for (const item of group.items) {
      const row = out[item.badge.tier];
      row.total += 1;
      if (item.earnedAt !== null) row.earned += 1;
    }
  }
  return out;
}

export type BadgeFilter = 'all' | 'earned' | 'locked';

/** Groups with only the badges the filter keeps; empty groups are dropped. */
export function filterShelf(groups: readonly BadgeShelfGroup[], filter: BadgeFilter): BadgeShelfGroup[] {
  if (filter === 'all') return [...groups];
  return groups
    .map((g) => ({ ...g, items: g.items.filter((item) => (filter === 'earned') === (item.earnedAt !== null)) }))
    .filter((g) => g.items.length > 0);
}

/** The most recently earned badge, if any. */
export function latestBadge(groups: readonly BadgeShelfGroup[]): BadgeShelfItem | null {
  let latest: BadgeShelfItem | null = null;
  for (const group of groups) {
    for (const item of group.items) if (item.earnedAt !== null && (latest === null || item.earnedAt > (latest.earnedAt ?? 0))) latest = item;
  }
  return latest;
}

export interface LadderRung {
  level: number;
  title: string;
  xp: number;
  altitude: number;
  state: 'reached' | 'current' | 'ahead';
  /** 0..1 through this level (current rung only; reached rungs are 1, rungs ahead 0). */
  progress: number;
}

/** All 20 levels with the learner's place on them. */
export function levelLadder(xp: number): LadderRung[] {
  const now = levelFor(xp);
  return LEVELS.map((l) => {
    const state: LadderRung['state'] = l.level < now.level ? 'reached' : l.level === now.level ? 'current' : 'ahead';
    return { level: l.level, title: l.title, xp: l.xp, altitude: l.altitude, state, progress: state === 'reached' ? 1 : state === 'current' ? now.progress : 0 };
  });
}
