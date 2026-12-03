/**
 * The app's navigation model: every destination the sidebar, the phone tab bar, the sheets and the search palette
 * offer, plus the pure rules the shell runs on each route change (which item is active, the fallback tab title,
 * first-run redirect, routes that hide the navigation chrome). No React here, so it is all unit-tested.
 */
import { ChartNoAxesColumnIncreasing, House, Route, Settings, Wrench, type LucideIcon } from 'lucide-react';
import { SKILL_META, type SkillKey, type SkillScopeKey } from '@/ui';

export type NavId = 'home' | 'path' | SkillKey | 'tools' | 'progress' | 'settings';
export type NavGroup = 'main' | 'practise' | 'build' | 'more' | 'account';

export interface NavItem {
  id: NavId;
  label: string;
  /** Hash-router path of the destination. */
  to: string;
  icon: LucideIcon;
  /** Colour scope used when the item is active (one of the skills, or the brand violet). */
  scope: SkillScopeKey;
  group: NavGroup;
  /** One friendly line, shown in the phone sheets and the search palette. */
  blurb: string;
  /** Set for the nine skills: the illustration key for `SkillArt`. */
  art?: SkillKey;
}

function skillItem(id: SkillKey, group: NavGroup): NavItem {
  const meta = SKILL_META[id];
  return { id, label: meta.label, to: meta.route, icon: meta.icon, scope: id, group, blurb: meta.blurb, art: id };
}

/** Every destination, in sidebar order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'home', label: 'Home', to: '/', icon: House, scope: 'brand', group: 'main', blurb: 'Your day at a glance and the next step.' },
  { id: 'path', label: 'Learning path', to: '/path', icon: Route, scope: 'brand', group: 'main', blurb: 'A guided route, one small step at a time.' },
  skillItem('listening', 'practise'),
  skillItem('reading', 'practise'),
  skillItem('writing', 'practise'),
  skillItem('speaking', 'practise'),
  skillItem('vocabulary', 'build'),
  skillItem('grammar', 'build'),
  skillItem('mock', 'more'),
  skillItem('games', 'more'),
  skillItem('guide', 'more'),
  { id: 'tools', label: 'Tools', to: '/tools', icon: Wrench, scope: 'brand', group: 'more', blurb: 'Band calculator, study plan and test-day help.' },
  { id: 'progress', label: 'Progress', to: '/progress', icon: ChartNoAxesColumnIncreasing, scope: 'brand', group: 'account', blurb: 'Stats, history, mistakes and badges.' },
  { id: 'settings', label: 'Settings', to: '/settings', icon: Settings, scope: 'brand', group: 'account', blurb: 'Theme, sound, voices and your data.' },
];

const BY_ID = new Map<NavId, NavItem>(NAV_ITEMS.map((item) => [item.id, item]));

/** Look up one destination. Every `NavId` exists, so this never returns undefined for a typed id. */
export function navItem(id: NavId): NavItem {
  const item = BY_ID.get(id);
  if (!item) throw new Error(`Unknown nav item: ${id}`);
  return item;
}

export interface NavSection {
  id: NavGroup;
  /** Heading shown above the group in the sidebar (`null`: no heading). */
  label: string | null;
  items: NavItem[];
}

const SECTION_LABELS: Record<NavGroup, string | null> = { main: null, practise: 'Practise', build: 'Build', more: 'More', account: null };
const SECTION_ORDER: readonly NavGroup[] = ['main', 'practise', 'build', 'more', 'account'];

/** The sidebar, grouped. */
export const NAV_SECTIONS: readonly NavSection[] = SECTION_ORDER.map((id) => ({ id, label: SECTION_LABELS[id], items: NAV_ITEMS.filter((item) => item.group === id) }));

/** Phone "Practise" sheet: the six areas you train in. */
export const PRACTISE_IDS: readonly NavId[] = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar'];
/** Phone "More" sheet, in the order the brief asks for. */
export const MORE_IDS: readonly NavId[] = ['games', 'guide', 'tools', 'mock', 'settings'];

export type TabId = 'home' | 'path' | 'practise' | 'progress' | 'more';

/** Path without query, hash or trailing slashes ("/reading/" -> "/reading"; "" -> "/"). */
export function normalizePath(pathname: string): string {
  const bare = (pathname.split(/[?#]/)[0] ?? '').trim();
  const trimmed = bare.replace(/\/+$/, '');
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/** Does `pathname` sit at or under `base`? Segment aware: "/pathway" is not under "/path". */
export function isUnder(pathname: string, base: string): boolean {
  const path = normalizePath(pathname);
  const root = normalizePath(base);
  if (root === '/') return path === '/';
  return path === root || path.startsWith(`${root}/`);
}

/** The destination a route belongs to (the deepest match), or `null` for screens outside the nav (welcome, kit). */
export function activeNavId(pathname: string): NavId | null {
  let best: NavItem | null = null;
  for (const item of NAV_ITEMS) {
    if (isUnder(pathname, item.to) && (!best || item.to.length > best.to.length)) best = item;
  }
  return best ? best.id : null;
}

/** Which phone tab is lit for a route. */
export function activeTab(pathname: string): TabId | null {
  const id = activeNavId(pathname);
  if (id === null) return null;
  if (id === 'home' || id === 'path' || id === 'progress') return id;
  if (PRACTISE_IDS.includes(id)) return 'practise';
  return 'more';
}

/** Colour scope for the active item (brand when nothing in the nav matches). */
export function scopeForPath(pathname: string): SkillScopeKey {
  const id = activeNavId(pathname);
  return id ? navItem(id).scope : 'brand';
}

const EXTRA_TITLES: readonly (readonly [string, string])[] = [
  ['/welcome', 'Welcome'],
  ['/kit', 'UI kit'],
  ['/dev', 'Developer gallery'],
];

/**
 * Tab title used until the screen sets its own: the section's label ("Reading"), '' for home (the app name alone).
 * Unknown routes give '' too, so a 404 never shows a stale title.
 */
export function titleForPath(pathname: string): string {
  const id = activeNavId(pathname);
  if (id === 'home') return '';
  if (id) return navItem(id).label;
  for (const [base, title] of EXTRA_TITLES) if (isUnder(pathname, base)) return title;
  return '';
}

/** Routes a learner may open before onboarding: the welcome flow itself and the developer galleries. */
const ONBOARDING_EXEMPT: readonly string[] = ['/welcome', '/kit', '/dev'];

/** First run: where to send a learner who has not finished onboarding (`null`: stay). */
export function onboardingRedirect(pathname: string, onboarded: boolean): string | null {
  if (onboarded) return null;
  return ONBOARDING_EXEMPT.some((base) => isUnder(pathname, base)) ? null : '/welcome';
}

/** Routes that never show navigation chrome. Screens can hide it too, while mounted, with `useChrome`. */
export function chromeHiddenForPath(pathname: string): boolean {
  return isUnder(pathname, '/welcome');
}
