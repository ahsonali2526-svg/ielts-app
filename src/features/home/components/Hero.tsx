/**
 * The dashboard hero: a sky for the time of day, the greeting, Nimbus, and a frosted panel with today's plan and
 * its one Start button (the screen's only primary button) beside the band estimate and its test-day projection.
 * A brand-new learner sees the single first step instead of a plan.
 */
import { ArrowRight, CalendarDays, Route, TrendingUp } from 'lucide-react';
import { BandGauge } from '@/graphics/charts';
import { Mascot, SkillArt, SkyScene, type MascotMood } from '@/graphics/art';
import { Button, Card, PageHeader, SKILL_META, SkillScope, cx, formatBand } from '@/ui';
import type { BandEstimates } from '@/store';
import { KIND_LABEL, skillOf, type HeroBand } from '../logic/dashboard';
import type { DailyPlan } from '../logic/dailyPlan';
import type { NextStep } from '../logic/nextStep';
import type { Projection } from '../logic/projection';
import { TodayPlan } from './TodayPlan';

export interface HeroProps {
  greeting: string;
  dateLabel: string;
  message: string;
  mood: MascotMood;
  sky: 'dawn' | 'day' | 'night';
  countdown: string | null;
  step: NextStep;
  hero: HeroBand;
  bands: BandEstimates;
  targetBand: number;
  /** Today's plan; left out (or ignored) while the learner is on their very first step. */
  plan?: DailyPlan | null;
  projection?: Projection | null;
}

const FOUR = ['listening', 'reading', 'writing', 'speaking'] as const;

export function Hero({ greeting, dateLabel, message, mood, sky, countdown, step, hero, bands, targetBand, plan, projection }: HeroProps) {
  const showPlan = plan && plan.blocks.length > 0 && step.reason !== 'start';
  return (
    <Card padding="none" className="isolate overflow-hidden shadow-raised">
      <SkyScene variant={sky} className="absolute inset-0 -z-10" />
      {/* A soft wash behind the greeting so stars, clouds and the sun never fight the heading for contrast. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_55%_at_0%_0%,color-mix(in_oklab,var(--bg)_72%,transparent),transparent)]"
      />
      <div className="relative px-5 pb-2 pt-5 sm:px-8 sm:pt-8">
        <Mascot mood={mood} size={128} animated className="absolute right-4 top-3 hidden sm:block lg:right-8" />
        <Mascot mood={mood} size={76} animated className="absolute right-2 top-3 sm:hidden" />
        <PageHeader
          className="mb-0 pr-20 sm:pr-40"
          eyebrow={dateLabel}
          eyebrowIcon={CalendarDays}
          title={greeting}
          subtitle={<span className="font-medium text-ink">{message}</span>}
        />
        {countdown ? (
          <p className="mt-3 inline-flex h-8 items-center gap-2 rounded-full bg-surface/85 px-3.5 text-sm font-bold text-ink shadow-card backdrop-blur-sm">
            <span aria-hidden="true" className="size-2 rounded-full bg-flame" />
            {countdown}
          </p>
        ) : null}
      </div>

      <div className="relative m-3 mt-5 grid gap-5 rounded-[1.25rem] border border-line/60 bg-surface/90 p-5 shadow-card backdrop-blur-md sm:m-4 sm:mt-7 sm:p-6 md:grid-cols-[minmax(0,1fr)_16.5rem] md:gap-8">
        {showPlan ? <TodayPlan plan={plan} step={step} /> : <NextStepPanel step={step} />}
        <div className="border-t border-line pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <BandPanel hero={hero} bands={bands} targetBand={targetBand} projection={projection ?? null} />
        </div>
      </div>
    </Card>
  );
}

function NextStepPanel({ step }: { step: NextStep }) {
  const skill = skillOf(step.kind);
  const art = skill === 'brand' ? 'guide' : skill;
  return (
    <SkillScope skill={skill} className="flex min-w-0 flex-col">
      <p className="inline-flex items-center gap-2 self-start rounded-full bg-skill-soft px-3 py-1 text-[0.8125rem] font-bold text-skill-ink">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-skill" />
        {step.lead}
      </p>
      <div className="mt-4 flex items-center gap-4">
        <SkillArt skill={art} size={68} className="shrink-0" />
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-bold uppercase tracking-wide text-skill-ink">{step.kind ? KIND_LABEL[step.kind] : 'Practice'}</p>
          <h2 className="mt-0.5 text-pretty font-display text-xl font-extrabold leading-snug tracking-tight text-ink sm:text-2xl">{step.title}</h2>
          {step.meta ? <p className="mt-1 text-[0.9375rem] text-muted">{step.meta}</p> : null}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 md:mt-auto md:pt-5">
        <Button size="lg" iconRight={ArrowRight} to={step.route} className="max-sm:w-full">
          {step.cta}
        </Button>
        <Button variant="ghost" size="sm" icon={Route} to="/path" className="max-sm:mx-auto">
          See your learning path
        </Button>
      </div>
    </SkillScope>
  );
}

function BandPanel({ hero, bands, targetBand, projection }: { hero: HeroBand; bands: BandEstimates; targetBand: number; projection: Projection | null }) {
  return (
    <div className="flex flex-col items-center text-center">
      <BandGauge band={hero.band} target={targetBand} label={hero.label} tone="brand" className="max-w-[13.5rem] sm:max-w-[16rem]" />
      {projection ? (
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[0.8125rem] font-semibold text-ink">
          <TrendingUp aria-hidden="true" className="size-4 text-brand" strokeWidth={2.4} />
          <span>
            Projected for test day (estimate): <span className="tabular font-display font-extrabold">{formatBand(projection.band)}</span>
          </span>
        </p>
      ) : null}
      {hero.band === null ? (
        <p className="mt-1 max-w-[16rem] text-sm text-muted">Finish a reading or listening set and Nimbus will estimate your band.</p>
      ) : (
        <ul className="mt-2 grid w-full grid-cols-4 gap-1.5" aria-label="Estimated band by skill">
          {FOUR.map((skill) => {
            const Icon = SKILL_META[skill].icon;
            const band = bands[skill];
            const placed = band !== null && (bands.fromPlacement ?? []).includes(skill);
            return (
              <li
                key={skill}
                className={cx(SKILL_META[skill].scope, 'flex flex-col items-center gap-1 rounded-2xl border py-2', placed ? 'border-dashed border-skill/60 bg-surface' : 'border-transparent bg-skill-soft')}
              >
                <Icon aria-hidden="true" className="size-4 text-skill" strokeWidth={2.4} />
                <span className="tabular font-display text-sm font-extrabold text-ink">{band === null ? '–' : formatBand(band)}</span>
                <span className="sr-only">
                  {SKILL_META[skill].label}: {band === null ? 'no estimate yet' : `band ${formatBand(band)}${placed ? ', from your placement test' : ''}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {hero.band !== null && hero.fromPlacement > 0 ? (
        <p className="mt-2 text-xs text-muted" aria-hidden="true">
          Dashed: from your placement test, a rough estimate until you practise that skill.
        </p>
      ) : null}
    </div>
  );
}
