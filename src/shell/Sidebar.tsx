import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { LevelEmblem, Logo, StreakFlame } from '@/graphics/art';
import { cx, IconButton, Kbd, ProgressBar, SkillScope, Tooltip, useReducedMotion } from '@/ui';
import { formatCount } from './contentStats';
import { NAV_SECTIONS, type NavId, type NavItem } from './nav';
import { openSearch, shortcutLabel } from './search/searchStore';
import { statusCaption, useShellStatus, xpToNext } from './status';

export const SIDEBAR_WIDTH = { expanded: 'lg:pl-[17.5rem]', collapsed: 'lg:pl-[5.5rem]' } as const;

/*
 * Height tiers, so every destination and the status block fit without the nav scrolling on real laptops (a 1366 x
 * 768 screen leaves a browser viewport of about 650px):
 *   > 900px   roomy rows and a search field
 *   <= 900px  denser rows, search moves into the logo row
 *   <= 810px  compact rows and headings (fits 1280 x 800 and 1024 x 768)
 *   <= 720px  group headings become thin dividers (still read out), tighter rows, no status caption (fits ~630px)
 * Below that the nav scrolls, with a thin visible scrollbar, and the current item is kept in view.
 * Measured with tests/e2e at 1280 wide: the expanded nav fits at 900, 800, 768, 720, 680 and 650px tall.
 * Tiers that set the same property use disjoint ranges (Tailwind does not order two arbitrary media variants).
 * Tailwind needs literal class names, hence the repetition.
 */
const ROW = 'h-10 [@media(min-height:811px)_and_(max-height:900px)]:h-[2.375rem] [@media(min-height:721px)_and_(max-height:810px)]:h-[2.125rem] [@media(max-height:720px)]:h-8';
const ROW_COLLAPSED = 'h-10 [@media(min-height:811px)_and_(max-height:900px)]:h-9 [@media(max-height:810px)]:h-8';
const TILE = 'size-8 [@media(max-height:810px)]:size-7';

function SidebarLink({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const reduce = useReducedMotion();
  const Icon = item.icon;
  const link = (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cx(
        'group relative flex items-center rounded-2xl font-display text-[0.9375rem] transition-colors',
        collapsed ? cx(ROW_COLLAPSED, 'mx-auto w-12 justify-center') : cx(ROW, 'gap-3 px-2'),
        active ? 'font-extrabold text-skill-ink' : 'font-semibold text-muted hover:bg-surface-2 hover:text-ink',
      )}
    >
      {active ? (
        <motion.span
          layoutId="c9-sidebar-active"
          aria-hidden="true"
          className="absolute inset-0 rounded-2xl bg-skill-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--skill)_18%,transparent)]"
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
        />
      ) : null}
      <span
        aria-hidden="true"
        className={cx(
          TILE,
          'relative grid shrink-0 place-items-center rounded-xl transition-transform [&>svg]:size-[1.125rem]',
          active ? 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_6px_14px_-6px_var(--skill)]' : 'text-skill group-hover:scale-110',
        )}
      >
        <Icon strokeWidth={2.25} />
      </span>
      {collapsed ? null : <span className="relative min-w-0 truncate">{item.label}</span>}
    </Link>
  );
  return (
    <SkillScope skill={item.scope} as="li">
      {collapsed ? (
        <Tooltip content={item.label} side="right" describe={false}>
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </SkillScope>
  );
}

/** Streak flame and level shield (each draws its own number), the level title and the XP bar to the next level. */
function StatusBlock({ collapsed }: { collapsed: boolean }) {
  const { streak, practisedToday, xp, level } = useShellStatus();
  const toNext = xpToNext(level, xp);
  const streakText = streak > 0 ? `${streak}-day streak${practisedToday ? '' : ', practise today to keep it'}` : 'No streak yet, practise today to start one';
  const xpText = toNext === null ? `${formatCount(xp)} XP` : `${formatCount(toNext)} XP to level ${level.level + 1}`;
  const label = `${streakText}. Level ${level.level}, ${level.title}, ${xpText}. Open progress`;

  if (collapsed) {
    return (
      <Tooltip content={`${streak}-day streak · Level ${level.level}`} side="right" describe={false}>
        <Link to="/progress" aria-label={label} className="mx-auto flex w-14 flex-col items-center gap-1 rounded-2xl py-1.5 transition-colors hover:bg-surface-2">
          <StreakFlame days={streak} active={practisedToday} size={34} />
          <LevelEmblem level={level.level} size={34} />
        </Link>
      </Tooltip>
    );
  }

  return (
    <Link
      to="/progress"
      aria-label={label}
      className="flex items-center rounded-3xl border border-line/70 bg-surface py-2.5 pl-2 pr-3.5 shadow-card transition-[box-shadow,transform] hover:-translate-y-px hover:shadow-raised [@media(max-height:810px)]:py-2"
    >
      <StreakFlame days={streak} active={practisedToday} size={44} />
      <LevelEmblem level={level.level} size={44} className="-ml-1.5" />
      <div aria-hidden="true" className="ml-2 min-w-0 flex-1">
        <p className="truncate font-display text-sm font-extrabold text-ink">{level.title}</p>
        <ProgressBar value={level.progress * 100} size="sm" tone="brand" glow className="mt-1.5" />
        <p className="mt-1 truncate text-xs font-semibold tabular text-muted [@media(max-height:720px)]:hidden">{statusCaption(streak, toNext, level.level)}</p>
      </div>
    </Link>
  );
}

export interface SidebarProps {
  active: NavId | null;
  collapsed: boolean;
  onToggle: () => void;
}

/** Desktop navigation (1024px and up): logo, search, grouped destinations and the learner's status. */
export function Sidebar({ active, collapsed, onToggle }: SidebarProps) {
  const shortcut = shortcutLabel();
  const navRef = useRef<HTMLElement>(null);

  // On a screen short enough for the nav to scroll, keep the current destination in view (e.g. Settings).
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollHeight <= nav.clientHeight) return;
    try {
      nav.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
    } catch {
      /* old engines without scrollIntoView options */
    }
  }, [active, collapsed]);

  const searchIcon = (
    <Tooltip content={`Search (${shortcut})`} side="right" describe={false}>
      <button
        type="button"
        onClick={() => openSearch()}
        aria-label="Search"
        aria-keyshortcuts="Control+K Meta+K"
        className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <Search aria-hidden="true" className="size-[1.125rem]" />
      </button>
    </Tooltip>
  );
  const toggle = (
    <IconButton
      label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      icon={collapsed ? PanelLeftOpen : PanelLeftClose}
      size="sm"
      tooltip="right"
      onClick={onToggle}
      aria-expanded={!collapsed}
      className="text-muted hover:text-ink"
    />
  );
  return (
    <aside
      className={cx(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line/70 bg-surface/80 backdrop-blur-xl transition-[width] duration-300 ease-out lg:flex',
        collapsed ? 'w-[5.5rem]' : 'w-[17.5rem]',
      )}
    >
      {collapsed ? (
        <div className="flex shrink-0 flex-col items-center gap-2 px-1.5 pb-2 pt-4 [@media(max-height:810px)]:gap-1 [@media(max-height:810px)]:pt-3">
          <Link to="/" aria-label="Cloud Nine IELTS, home" className="rounded-2xl">
            <Logo size={40} />
          </Link>
          <div className="flex items-center gap-0.5">
            {searchIcon}
            {toggle}
          </div>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-1 pb-3 pl-5 pr-3 pt-5 [@media(min-height:811px)_and_(max-height:900px)]:pt-4 [@media(max-height:810px)]:pb-2 [@media(max-height:810px)]:pt-3">
          <Link to="/" aria-label="Cloud Nine IELTS, home" className="mr-auto rounded-2xl">
            <Logo size={38} withWordmark />
          </Link>
          <span className="hidden [@media(max-height:900px)]:inline-flex">{searchIcon}</span>
          {toggle}
        </div>
      )}

      {collapsed ? null : (
        <div className="shrink-0 px-4 pb-2 [@media(max-height:900px)]:hidden">
          <button
            type="button"
            onClick={() => openSearch()}
            aria-keyshortcuts="Control+K Meta+K"
            className="flex h-10 w-full items-center gap-2.5 rounded-2xl border border-line-strong/70 bg-surface-2/70 pl-3 pr-2 text-left text-[0.9375rem] text-muted shadow-[inset_0_1px_2px_rgb(23_26_46/0.04)] transition-colors hover:border-faint hover:text-ink"
          >
            <Search aria-hidden="true" className="size-[1.125rem] shrink-0" />
            <span className="flex-1 truncate">Search everything</span>
            <Kbd aria-hidden="true">{shortcut}</Kbd>
          </button>
        </div>
      )}

      <nav
        ref={navRef}
        aria-label="Main"
        className={cx(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin]',
          collapsed ? 'px-2' : 'px-3',
        )}
      >
        {NAV_SECTIONS.map((section, index) => (
          <div
            key={section.id}
            className={cx(
              index > 0 && !section.label && (collapsed ? 'mt-1.5 border-t border-line/70 pt-1.5' : 'mt-2 border-t border-line/70 pt-2 [@media(max-height:810px)]:mt-1 [@media(max-height:810px)]:pt-1'),
              // Very short screens: the group headings give way to the same thin divider (still read out, see below).
              section.label && !collapsed && '[@media(max-height:720px)]:mt-1 [@media(max-height:720px)]:border-t [@media(max-height:720px)]:border-line/70 [@media(max-height:720px)]:pt-1',
            )}
          >
            {section.label ? (
              collapsed ? (
                <span aria-hidden="true" className="mx-auto my-1.5 block h-px w-8 bg-line [@media(max-height:810px)]:my-1" />
              ) : (
                <h2 className="px-3 pb-1 pt-3 font-display text-xs font-extrabold uppercase tracking-[0.12em] text-faint [@media(min-height:811px)_and_(max-height:900px)]:pt-2 [@media(min-height:721px)_and_(max-height:810px)]:pb-0.5 [@media(min-height:721px)_and_(max-height:810px)]:pt-1.5 [@media(max-height:720px)]:sr-only">
                  {section.label}
                </h2>
              )
            ) : null}
            <ul className="space-y-0.5 [@media(max-height:900px)]:space-y-0">
              {section.items.map((item) => (
                <SidebarLink key={item.id} item={item} active={item.id === active} collapsed={collapsed} />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cx('shrink-0 border-t border-line/60 pb-3 pt-2.5 [@media(max-height:810px)]:pb-2 [@media(max-height:810px)]:pt-2', collapsed ? 'px-2' : 'px-3')}>
        <StatusBlock collapsed={collapsed} />
      </div>
    </aside>
  );
}
