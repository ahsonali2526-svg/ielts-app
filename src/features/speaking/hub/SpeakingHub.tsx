/**
 * `/speaking`: the simulator first (the one obvious next step), then the pronunciation lab and today's cue card,
 * then every Part 1 topic and Part 2 card from the manifest.
 */
import { useMemo } from 'react';
import { ArrowRight, AudioWaveform, Ear, Mic, Repeat2, Shuffle, Sparkle } from 'lucide-react';
import { manifest } from '@/content';
import { SkillArt } from '@/graphics/art';
import { dayKey } from '@/lib/dates';
import { dailySeed, pick } from '@/lib/random';
import { Card, Page, PageHeader, cx } from '@/ui';
import { categoryMeta } from '../logic/topics';
import { CueSection } from './CueSection';
import { Part1Section } from './Part1Section';
import { SimulatorHero } from './SimulatorHero';

export function SpeakingHub() {
  const counts = manifest.counts;
  const subtitle =
    manifest.part1.length + manifest.cueCards.length > 0
      ? `${manifest.part1.length} Part 1 topics, ${manifest.cueCards.length} cue cards and ${counts.part3Questions ?? 0} Part 3 questions, each with a sample answer you can listen to.`
      : 'Practise all three parts out loud, with an examiner who asks the questions.';

  return (
    <Page skill="speaking" title="Speaking">
      <PageHeader eyebrow="Speaking" eyebrowIcon={Mic} title="Speak up, sound natural" subtitle={subtitle} art={<SkillArt skill="speaking" size={150} className="h-auto w-full" />} />
      <SimulatorHero available={manifest.part1.length > 0} />
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:mt-5 lg:gap-5">
        <LabCard />
        <CardOfTheDay />
      </div>
      <Part1Section />
      <CueSection />
    </Page>
  );
}

const LAB_BITS = [
  { icon: Ear, label: 'Minimal pairs' },
  { icon: AudioWaveform, label: 'Word stress' },
  { icon: Repeat2, label: 'Tongue twisters' },
  { icon: Sparkle, label: 'Shadowing' },
] as const;

function LabCard() {
  const items = manifest.counts.pronunciationItems ?? 0;
  return (
    <Card to="/speaking/pronunciation" className="group flex h-full flex-col gap-4">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
          <AudioWaveform className="size-7" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-xl font-extrabold tracking-tight text-ink">Pronunciation lab</span>
          <span className="mt-0.5 block text-[0.9375rem] text-muted">
            {items > 0 ? `${items} sounds, words and sentences to train your ear and mouth.` : 'Train your ear and your mouth with short games.'}
          </span>
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {LAB_BITS.map(({ icon: Icon, label }) => (
          <li key={label} className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3 py-2 text-sm leading-tight font-semibold text-ink">
            <Icon aria-hidden="true" className="size-4 shrink-0 text-skill" />
            <span className="min-w-0">{label}</span>
          </li>
        ))}
      </ul>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-bold text-skill-ink">
        Open the lab <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Card>
  );
}

function CardOfTheDay() {
  const card = useMemo(() => pick(manifest.cueCards, dailySeed(dayKey(), 'cue')), []);
  if (!card) {
    return (
      <Card tone="soft" className="flex h-full flex-col justify-center gap-2">
        <p className="font-display text-lg font-extrabold text-ink">Today’s cue card</p>
        <p className="text-[0.9375rem] text-muted">Task cards are on their way. Part 1 topics are ready below.</p>
      </Card>
    );
  }
  const meta = categoryMeta(card.category);
  return (
    <Card to={`/speaking/cue/${card.id}`} tone="skill" className="group relative flex h-full flex-col gap-3 overflow-hidden">
      <span aria-hidden="true" className="c9-sp-fold absolute top-0 right-0 size-8 rounded-bl-2xl" />
      <p className="flex items-center gap-2 font-display text-xs font-extrabold tracking-[0.14em] text-skill-ink uppercase">
        <Shuffle aria-hidden="true" className="size-3.5" /> Today’s cue card · {meta.label}
      </p>
      <p className={cx('text-balance font-display text-xl font-extrabold leading-snug tracking-tight text-ink sm:text-2xl')}>{card.title}</p>
      <p className="text-[0.9375rem] text-muted">One minute to plan, up to two minutes to talk. A new card every day.</p>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-bold text-skill-ink">
        Take today’s card <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Card>
  );
}
