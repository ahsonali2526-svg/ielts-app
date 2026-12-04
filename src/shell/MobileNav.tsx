import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { ChevronRight, Dumbbell, LayoutGrid, Search } from 'lucide-react';
import { manifest } from '@/content';
import { Flame, Logo, SkillArt, XpGem } from '@/graphics/art';
import { Badge, cx, IconButton, Sheet, SkillScope, useReducedMotion, type SkillScopeKey } from '@/ui';
import { formatCount, sectionStats } from './contentStats';
import { activeNavId, activeTab, MORE_IDS, navItem, PRACTISE_IDS, scopeForPath, type NavId, type TabId } from './nav';
import { openSearch } from './search/searchStore';
import { useShellStatus } from './status';

/* ------------------------------------------------------------------ top bar */

/** Phone and tablet header: logo, streak, XP and search. Sticky, translucent over the sky. */
export function TopBar() {
  const { streak, practisedToday, xp, level } = useShellStatus();
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-surface/75 pt-[var(--sa-top)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-14 max-w-[70rem] items-center gap-2 px-4 sm:px-6">
        <Link to="/" aria-label="Cloud Nine IELTS, home" className="-ml-1 rounded-2xl p-1">
          <Logo size={32} withWordmark />
        </Link>
        <div className="ml-auto flex items-center gap-1.5">
          <Link
            to="/progress"
            aria-label={`${streak}-day streak${practisedToday ? '' : ', practise today to keep it'}. Open progress`}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-line/80 bg-surface pl-1.5 pr-3 font-display text-sm font-extrabold tabular text-ink shadow-[0_1px_2px_rgb(23_26_46/0.05)]"
          >
            <span className={cx('inline-flex', !practisedToday && 'opacity-50 grayscale')}>
              <Flame size={22} animated={practisedToday} />
            </span>
            {streak}
          </Link>
          <Link
            to="/progress"
            aria-label={`${formatCount(xp)} XP, level ${level.level}. Open progress`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line/80 bg-surface pl-1.5 pr-3 font-display text-sm font-extrabold tabular text-ink shadow-[0_1px_2px_rgb(23_26_46/0.05)]"
          >
            <XpGem size={20} />
            {formatCount(xp)}
          </Link>
          <IconButton label="Search" icon={Search} tooltip={false} onClick={() => openSearch()} className="-mr-2 text-ink" />
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ tab bar */

interface TabDef {
  id: TabId;
  label: string;
  icon: typeof Dumbbell;
}

const TABS: readonly TabDef[] = [
  { id: 'home', label: 'Home', icon: navItem('home').icon },
  { id: 'practise', label: 'Practise', icon: Dumbbell },
  { id: 'learn', label: 'Learn', icon: navItem('learn').icon },
  { id: 'progress', label: 'Progress', icon: navItem('progress').icon },
  { id: 'more', label: 'More', icon: LayoutGrid },
];

function TabInner({ tab, active, scope }: { tab: TabDef; active: boolean; scope: SkillScopeKey }) {
  const reduce = useReducedMotion();
  const Icon = tab.icon;
  return (
    <SkillScope skill={scope} className="flex flex-col items-center gap-0.5">
      <span className="relative grid h-8 w-14 place-items-center">
        {active ? (
          <motion.span
            layoutId="c9-tab-indicator"
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-skill-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--skill)_16%,transparent)]"
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 560, damping: 38 }}
          />
        ) : null}
        <Icon aria-hidden="true" strokeWidth={active ? 2.5 : 2} className={cx('relative size-[1.375rem] transition-colors', active ? 'text-skill-ink' : 'text-muted')} />
      </span>
      <span className={cx('text-xs leading-4 transition-colors', active ? 'font-extrabold text-skill-ink' : 'font-semibold text-muted')}>{tab.label}</span>
    </SkillScope>
  );
}

const TAB_CLASS =
  'flex h-full w-full flex-col items-center justify-center rounded-2xl outline-offset-[-2px] [-webkit-tap-highlight-color:transparent] active:scale-[0.97] transition-transform';

/** Phone and tablet navigation: Home, Practise, Learn, Progress, More. Practise and More open sheets; Learn opens its hub. */
export function TabBar() {
  const { pathname, key } = useLocation();
  const current = activeTab(pathname);
  const [sheet, setSheet] = useState<'practise' | 'more' | null>(null);

  // Any navigation (a sheet link, even to the screen you are on, the back button, search) closes an open sheet.
  useEffect(() => setSheet(null), [key]);

  const lit: TabId | null = sheet ?? current;
  const sectionScope = scopeForPath(pathname);

  return (
    <>
      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-surface/90 shadow-[0_-10px_30px_-18px_rgb(40_44_100/0.35)] backdrop-blur-xl lg:hidden">
        <ul className="mx-auto flex h-16 max-w-xl items-stretch px-1.5 pt-1">
          {TABS.map((tab) => {
            const active = lit === tab.id;
            // Practise, Learn and More take the colour of the section you are in; Home and Progress are brand.
            const scope: SkillScopeKey = (tab.id === 'practise' || tab.id === 'learn' || tab.id === 'more') && current === tab.id ? sectionScope : 'brand';
            const inner = <TabInner tab={tab} active={active} scope={scope} />;
            return (
              <li key={tab.id} className="flex-1">
                {tab.id === 'practise' || tab.id === 'more' ? (
                  <button
                    type="button"
                    className={TAB_CLASS}
                    aria-haspopup="dialog"
                    aria-expanded={sheet === tab.id}
                    aria-current={current === tab.id ? 'page' : undefined}
                    onClick={() => setSheet(tab.id === 'practise' ? 'practise' : 'more')}
                  >
                    {inner}
                  </button>
                ) : (
                  <Link to={navItem(tab.id).to} className={TAB_CLASS} aria-current={current === tab.id ? 'page' : undefined}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <PractiseSheet open={sheet === 'practise'} onClose={() => setSheet(null)} active={activeNavId(pathname)} />
      <MoreSheet open={sheet === 'more'} onClose={() => setSheet(null)} active={activeNavId(pathname)} />
    </>
  );
}

/* ------------------------------------------------------------------ sheets */

function PractiseSheet({ open, onClose, active }: { open: boolean; onClose: () => void; active: NavId | null }) {
  return (
    <Sheet open={open} onClose={onClose} side="bottom" title="Practise" description="Pick a skill or sit a full mock test. Every set counts towards your daily goal.">
      <ul className="grid grid-cols-2 gap-2.5 pb-1">
        {PRACTISE_IDS.map((id, index) => {
          const item = navItem(id);
          const headline = sectionStats(id, manifest)[0];
          // An odd last card (mock tests) spans the row, so the grid never ends with a gap.
          const wide = PRACTISE_IDS.length % 2 === 1 && index === PRACTISE_IDS.length - 1;
          return (
            <SkillScope key={id} skill={item.scope} as="li" className={wide ? 'col-span-2' : undefined}>
              <Link
                to={item.to}
                aria-current={active === id ? 'page' : undefined}
                className={cx(
                  'flex h-full flex-col items-start gap-1.5 rounded-3xl border bg-surface p-3 shadow-card transition-[transform,box-shadow] active:scale-[0.98]',
                  active === id ? 'border-skill shadow-[0_0_0_3px_color-mix(in_oklab,var(--skill)_22%,transparent)]' : 'border-line/70',
                )}
              >
                {item.art ? <SkillArt skill={item.art} size={52} /> : null}
                <span className="font-display text-base font-extrabold text-ink">{item.label}</span>
                <span className="line-clamp-3 text-sm leading-snug text-muted">{item.blurb}</span>
                {headline ? (
                  <Badge tone="skill" size="sm" className="mt-auto">
                    {formatCount(headline.value)} {headline.label}
                  </Badge>
                ) : null}
              </Link>
            </SkillScope>
          );
        })}
      </ul>
    </Sheet>
  );
}

function SheetRow({ to, art, label, blurb, active, scope }: { to: string; art: ReactNode; label: string; blurb: string; active: boolean; scope: SkillScopeKey }) {
  return (
    <SkillScope skill={scope} as="li">
      <Link
        to={to}
        aria-current={active ? 'page' : undefined}
        className={cx('flex min-h-16 items-center gap-3.5 rounded-2xl px-2.5 py-2 transition-colors', active ? 'bg-skill-soft' : 'hover:bg-surface-2 active:bg-surface-2')}
      >
        <span aria-hidden="true" className="shrink-0">
          {art}
        </span>
        <span className="min-w-0 flex-1">
          <span className={cx('block font-display text-base font-extrabold', active ? 'text-skill-ink' : 'text-ink')}>{label}</span>
          <span className="line-clamp-2 block text-sm leading-snug text-muted">{blurb}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-faint" />
      </Link>
    </SkillScope>
  );
}

function MoreSheet({ open, onClose, active }: { open: boolean; onClose: () => void; active: NavId | null }) {
  return (
    <Sheet open={open} onClose={onClose} side="bottom" title="More" description="Your learning path, tools and settings.">
      <ul className="-mx-2 space-y-1 pb-1">
        {MORE_IDS.map((id) => {
          const item = navItem(id);
          const Icon = item.icon;
          const art = item.art ? (
            <SkillArt skill={item.art} size={48} />
          ) : (
            <span className="grid size-12 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_16px_-10px_var(--skill)]">
              <Icon className="size-[1.375rem]" strokeWidth={2.25} />
            </span>
          );
          return <SheetRow key={id} to={item.to} art={art} label={item.label} blurb={item.blurb} active={active === id} scope={item.scope} />;
        })}
      </ul>
    </Sheet>
  );
}
