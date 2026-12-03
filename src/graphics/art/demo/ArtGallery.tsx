import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Moon, Sun } from 'lucide-react';
import {
  BadgeArt, BADGE_GLYPHS, BADGE_TIERS, bandToProgress, ClimbScene, CloudDivider, EmptyArt, EMPTY_ART_KINDS, Flame,
  LevelEmblem, levelTier, Logo, Mascot, MASCOT_MOODS, SkillArt, SKILL_ART_KEYS, SkyScene, Sparkles, StarField,
  StreakFlame, StudyDeskScene, TopicArt, TOPIC_STYLES, TrophyScene, XpGem,
} from '../index';

type Theme = 'light' | 'dark';

function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  const set = document.documentElement.dataset.theme;
  if (set === 'dark' || set === 'light') return set;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="flex flex-col items-center justify-between gap-2 rounded-2xl bg-surface-2 p-3">
      <div className="flex min-h-12 flex-1 items-center justify-center">{children}</div>
      <figcaption className="text-center text-xs font-semibold text-muted">{label}</figcaption>
    </figure>
  );
}

const HERO_MOODS = ['happy', 'wave', 'cheer', 'listen'] as const;
/** First and last level of each tier for the 20 game levels, plus one far beyond the top. */
const LEVELS = [1, 3, 4, 6, 7, 10, 11, 14, 15, 19, 20, 120];
const STREAKS: Array<{ days: number; active: boolean }> = [
  { days: 0, active: false },
  { days: 3, active: true },
  { days: 12, active: true },
  { days: 12, active: false },
  { days: 128, active: true },
  { days: 1200, active: true },
];

/** Dev gallery for every piece of artwork (route /dev/art). Add `?s=<section id>` to show one section only. */
export function ArtGallery() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const [params] = useSearchParams();
  const only = params.get('s');
  const show = (id: string) => !only || only === id;

  useEffect(() => {
    document.title = 'Art gallery · Cloud Nine';
    // The toggle is local to this page: hand the app back its own theme on the way out.
    const root = document.documentElement;
    const before = root.getAttribute('data-theme');
    return () => {
      if (before === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', before);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <main className="mx-auto max-w-[1120px] space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-brand-ink">Design system</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Art gallery</h1>
          <p className="mt-1 text-muted">Nimbus, emblems, scenes, badges and decorations, all hand-drawn SVG.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline underline-offset-4">
            Home
          </Link>
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink shadow-card"
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      </header>

      {show('logo') && (
        <Section id="logo" title="Logo" note="The mark alone, and with the wordmark and IELTS tag.">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-6">
            <Logo size={96} />
            <Logo size={56} />
            <Logo size={32} />
            <Logo size={20} />
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-6">
            <Logo size={64} withWordmark />
            <Logo size={40} withWordmark />
            <Logo size={28} withWordmark />
          </div>
        </Section>
      )}

      {show('mascot') && (
        <Section id="mascot" title="Nimbus" note="Hero size (240 px, animated), then every mood at 48, 96 and 128 px.">
          <div className="mb-5 flex flex-wrap items-end justify-center gap-x-1 gap-y-4 rounded-3xl bg-surface-2 px-3 py-6">
            {HERO_MOODS.map((mood) => (
              <Mascot key={mood} mood={mood} size={240} animated className="max-w-full" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MASCOT_MOODS.map((mood) => (
              <Tile key={mood} label={mood}>
                <div className="flex flex-wrap items-end justify-center gap-2">
                  <Mascot mood={mood} size={48} />
                  <Mascot mood={mood} size={96} />
                  <Mascot mood={mood} size={128} animated />
                </div>
              </Tile>
            ))}
          </div>
        </Section>
      )}

      {show('skills') && (
        <Section id="skills" title="Skill emblems" note="Each one takes its colours from the skill scope.">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
            {SKILL_ART_KEYS.map((skill) => (
              <Tile key={skill} label={skill}>
                <SkillArt skill={skill} size={88} />
              </Tile>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 justify-items-center gap-4 sm:flex sm:flex-wrap sm:items-end sm:justify-center">
            {SKILL_ART_KEYS.map((skill) => (
              <SkillArt key={skill} skill={skill} size={180} className="h-auto w-full max-w-[180px]" />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {SKILL_ART_KEYS.map((skill) => (
              <SkillArt key={skill} skill={skill} size={40} />
            ))}
          </div>
        </Section>
      )}

      {show('sky') && (
        <Section id="sky" title="Sky scene" note="Follows the theme by default; dawn, day and night can be forced.">
          <div className="relative h-56 overflow-hidden rounded-3xl sm:h-72">
            <SkyScene className="absolute inset-0" />
            <div className="relative p-6">
              <p className="font-display text-2xl font-extrabold text-ink">Good morning, Sam</p>
              <p className="text-sm font-semibold text-muted">Auto variant behind real content</p>
            </div>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {(['dawn', 'day', 'night'] as const).map((variant) => (
              <figure key={variant}>
                <div className="h-40 overflow-hidden rounded-2xl">
                  <SkyScene variant={variant} />
                </div>
                <figcaption className="mt-2 text-center text-xs font-semibold text-muted">{variant}</figcaption>
              </figure>
            ))}
          </div>
        </Section>
      )}

      {show('climb') && (
        <Section id="climb" title="Climb scene" note="Progress 0 to 1 places Nimbus on the path; bandToProgress(band) lands on a stone.">
          <div className="grid gap-4 md:grid-cols-2">
            <ClimbScene progress={bandToProgress(6.5)} band={6.5} />
            <ClimbScene progress={1} band={9} />
            <ClimbScene progress={0} />
            <ClimbScene progress={bandToProgress(5)} band={5} />
          </div>
        </Section>
      )}

      {show('scenes') && (
        <Section id="scenes" title="Study desk and trophy" note="Hero art for the study plan and for celebrations.">
          <div className="grid gap-4 md:grid-cols-2">
            <StudyDeskScene />
            <div className="rounded-3xl bg-surface-2">
              <TrophyScene />
            </div>
          </div>
        </Section>
      )}

      {show('empty') && (
        <Section id="empty" title="Empty states" note="Spot illustrations with Nimbus.">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {EMPTY_ART_KINDS.map((kind) => (
              <Tile key={kind} label={kind}>
                <EmptyArt kind={kind} size={220} className="h-auto max-w-full" />
              </Tile>
            ))}
          </div>
        </Section>
      )}

      {show('badges') && (
        <Section id="badges" title="Badges" note="Every glyph in every tier, then locked. Unknown glyph names fall back to the star.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {BADGE_GLYPHS.map((glyph) => (
              <Tile key={glyph} label={glyph}>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {BADGE_TIERS.map((tier) => (
                    <BadgeArt key={tier} glyph={glyph} tier={tier} size={56} />
                  ))}
                  <BadgeArt glyph={glyph} tier="gold" locked size={56} />
                </div>
              </Tile>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-center gap-4">
            <BadgeArt glyph="flame" tier="bronze" size={150} />
            <BadgeArt glyph="book" tier="silver" size={150} />
            <BadgeArt glyph="trophy" tier="gold" size={150} />
            <BadgeArt glyph="rocket" tier="diamond" size={150} />
            <BadgeArt glyph="crown" tier="gold" locked size={150} />
            <BadgeArt glyph="not-a-glyph" tier="silver" size={40} />
            <BadgeArt glyph="heart" tier="gold" size={32} />
          </div>
        </Section>
      )}

      {show('topics') && (
        <Section id="topics" title="Topic tiles" note="One hue and pictogram per content topic; unknown topics get the neutral tile.">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
            {[...Object.keys(TOPIC_STYLES), 'something-else'].map((topic) => (
              <Tile key={topic} label={topic}>
                <TopicArt topic={topic} size={52} />
              </Tile>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {Object.keys(TOPIC_STYLES).map((topic) => (
              <TopicArt key={topic} topic={topic} size={28} />
            ))}
            <TopicArt topic="space" size={96} />
            <TopicArt topic="food" size={96} />
          </div>
        </Section>
      )}

      {show('decor') && (
        <Section id="decor" title="Decorations and rewards" note="Sparkles, flames, the XP gem, level emblems, the cloud divider and the star field.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Tile label="Sparkles">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Sparkles size={24} />
                <Sparkles size={48} />
                <Sparkles size={48} color="var(--brand)" />
              </div>
            </Tile>
            <Tile label="Flame">
              <div className="flex flex-wrap items-end justify-center gap-2">
                <Flame size={20} />
                <Flame size={40} />
                <Flame size={72} />
              </div>
            </Tile>
            <Tile label="XpGem">
              <div className="flex flex-wrap items-end justify-center gap-2">
                <XpGem size={18} />
                <XpGem size={36} />
                <XpGem size={72} />
              </div>
            </Tile>
            <Tile label="StreakFlame">
              <div className="flex flex-wrap items-end justify-center gap-2">
                {STREAKS.map((s, i) => (
                  <StreakFlame key={i} days={s.days} active={s.active} size={i === 4 ? 72 : 48} />
                ))}
              </div>
            </Tile>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {LEVELS.map((level) => (
              <Tile key={level} label={`Level ${level} · ${levelTier(level).name}`}>
                <LevelEmblem level={level} size={76} />
              </Tile>
            ))}
            <Tile label="Level 17 at 28 px">
              <LevelEmblem level={17} size={28} />
            </Tile>
          </div>
          <div className="mt-4 overflow-hidden rounded-3xl bg-linear-to-br from-skill-from to-skill-to">
            <div className="relative px-6 pt-8 pb-2">
              <StarField className="absolute inset-0 opacity-70" count={50} />
              <p className="relative font-display text-xl font-extrabold text-white">CloudDivider and StarField</p>
              <p className="relative text-sm font-semibold text-white/80">The divider takes its colour from the text colour.</p>
            </div>
            <CloudDivider className="text-surface" height={44} />
          </div>
        </Section>
      )}
    </main>
  );
}
