/**
 * Six skill cards (art, one-line status, thin progress bar, band estimate) and a row of secondary cards
 * (mock tests, games, guide, tools). Every card is one big link to its section.
 */
import { ChevronRight, Wrench } from 'lucide-react';
import { SkillArt } from '@/graphics/art';
import { BandBadge, Card, ProgressBar, SKILL_META, SectionTitle, SkillScope } from '@/ui';
import type { SkillCard } from '../logic/dashboard';

export function SkillsGrid({ cards }: { cards: SkillCard[] }) {
  return (
    <section aria-label="Your skills">
      <SectionTitle title="Your skills" subtitle="Tap a skill to practise" action={{ label: 'All stats', to: '/progress' }} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {cards.map((card) => {
          const meta = SKILL_META[card.skill];
          return (
            <li key={card.skill} className="min-w-0">
              <SkillScope skill={card.skill} className="h-full">
                <Card to={meta.route} padding="none" className="flex h-full flex-col p-4 sm:p-5" aria-label={`${meta.label}: ${card.status}${card.band !== null ? `, estimated band ${card.band.toFixed(1)}${card.fromPlacement ? ' from your placement test' : ''}` : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <SkillArt skill={card.skill} size={56} className="-ml-1 -mt-1 shrink-0 sm:size-16" />
                    {card.band !== null ? <BandBadge band={card.band} size="sm" /> : null}
                  </div>
                  <h3 className="mt-2.5 font-display text-base font-extrabold tracking-tight text-ink sm:text-lg">{meta.label}</h3>
                  <p className="mt-0.5 text-pretty text-[0.8125rem] leading-snug text-muted sm:text-sm">{card.status}</p>
                  {card.fromPlacement ? <p className="mt-0.5 text-xs font-semibold text-skill-ink">Band from your placement test</p> : null}
                  <div className="mt-auto pt-3">
                    {card.max > 0 ? <ProgressBar value={card.value} max={card.max} size="sm" aria-label={`${meta.label} progress`} /> : <div className="h-1.5" />}
                  </div>
                </Card>
              </SkillScope>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export interface ExploreLines {
  mock: string;
  games: string;
  guide: string;
  tools: string;
}

const EXPLORE = [
  { key: 'mock', scope: 'mock', label: SKILL_META.mock.label, route: SKILL_META.mock.route, icon: SKILL_META.mock.icon },
  { key: 'games', scope: 'games', label: SKILL_META.games.label, route: SKILL_META.games.route, icon: SKILL_META.games.icon },
  { key: 'guide', scope: 'guide', label: SKILL_META.guide.label, route: SKILL_META.guide.route, icon: SKILL_META.guide.icon },
  { key: 'tools', scope: 'brand', label: 'Tools', route: '/tools', icon: Wrench },
] as const;

export function ExploreRow({ lines }: { lines: ExploreLines }) {
  return (
    <section aria-label="More to explore">
      <SectionTitle title="More to explore" as="h2" />
      <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4">
        {EXPLORE.map((item) => (
          <li key={item.key} className="min-w-0">
            <SkillScope skill={item.scope} className="h-full">
              <Card to={item.route} padding="none" className="group flex h-full items-center gap-3.5 p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)]">
                  <item.icon aria-hidden="true" className="size-5" strokeWidth={2.3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[0.9375rem] font-extrabold text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-pretty text-[0.8125rem] leading-snug text-muted">{lines[item.key]}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-skill" />
              </Card>
            </SkillScope>
          </li>
        ))}
      </ul>
    </section>
  );
}
