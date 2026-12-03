import { useLocation } from 'react-router';
import { House, Search, Sparkles as SparklesIcon } from 'lucide-react';
import { manifest } from '@/content';
import { Mascot, SkillArt } from '@/graphics/art';
import { useProfile } from '@/store';
import { Button, Card, cx, Page, PageHeader, Skeleton } from '@/ui';
import { formatCount, sectionStats } from './contentStats';
import { activeNavId, isUnder, navItem, normalizePath } from './nav';
import { openSearch } from './search/searchStore';

/** "Good morning, Sam" (or without the name): the eyebrow on Home, where the section name would repeat the title. */
export function greeting(hour: number, name: string): string {
  const part = hour < 5 || hour >= 18 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon';
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first ? `${part}, ${first}` : part;
}

/**
 * Stand-in screen used until a feature is built. It still looks finished: the section's colour and artwork, the
 * real size of its content bank, and clear ways onward.
 */
export function Placeholder({ name }: { name: string }) {
  const { pathname } = useLocation();
  const learner = useProfile((s) => s.profile.name);
  const id = activeNavId(pathname);
  const item = id ? navItem(id) : null;
  const isHub = item ? normalizePath(pathname) === item.to : true;
  const stats = id ? sectionStats(id, manifest) : [];
  const art = item?.art ? <SkillArt skill={item.art} size={176} className="h-auto w-full" /> : <Mascot mood="wave" size={176} className="h-auto w-full" />;

  return (
    <Page skill={item?.scope} title={name === 'Home' ? '' : name}>
      <PageHeader
        back={!isHub && item ? item.to : undefined}
        backLabel={item ? item.label : 'Back'}
        eyebrow={id === 'home' ? greeting(new Date().getHours(), learner) : item ? item.label : 'Cloud Nine'}
        eyebrowIcon={item?.icon}
        title={name}
        subtitle={item?.blurb ?? 'Your next step is on its way.'}
        art={art}
      />

      {stats.length > 0 ? (
        <Card as="section" padding="none" aria-label="What is inside" className={cx('grid divide-x divide-line/80', stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0 px-3 py-4 sm:px-6 sm:py-5">
              <p className="font-display text-2xl font-extrabold tabular tracking-tight text-ink sm:text-3xl">{formatCount(stat.value)}</p>
              <p className="mt-0.5 text-sm leading-snug text-muted sm:text-[0.9375rem]">{stat.label}</p>
            </div>
          ))}
        </Card>
      ) : null}

      <Card padding="lg" className="mt-5 flex flex-col items-center gap-5 text-center sm:mt-6 sm:flex-row sm:text-left">
        <Mascot mood="write" size={112} animated className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-skill-ink">
            <SparklesIcon aria-hidden="true" className="size-4" />
            Coming soon
          </p>
          <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-ink">Nimbus is building this screen</h2>
          <p className="mt-1.5 max-w-xl text-pretty text-[0.9375rem] leading-relaxed text-muted">
            It will be ready shortly. Everything you practise elsewhere is already saved and counts towards your streak.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            {normalizePath(pathname) === '/' || isUnder(pathname, '/welcome') ? null : (
              <Button to="/" icon={House} variant="soft">
                Back to home
              </Button>
            )}
            <Button variant="outline" icon={Search} onClick={() => openSearch()}>
              Search everything
            </Button>
          </div>
        </div>
      </Card>

      <div aria-hidden="true" className="mt-6 grid gap-4 opacity-70 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton variant="card" />
        <Skeleton variant="card" className="max-sm:hidden" />
        <Skeleton variant="card" className="max-lg:hidden" />
      </div>
    </Page>
  );
}
