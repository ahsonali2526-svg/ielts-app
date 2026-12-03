import { ArrowRight, CheckCircle2, Clock, Headphones, SkipForward } from 'lucide-react';
import { SkillArt } from '@/graphics/art';
import type { Module } from '@/store';
import { Button, Card, Feedback, SkillScope } from '@/ui';
import { SECTION_LABEL, sectionInfo, type SectionId } from '../logic/constants';
import type { Notice } from '../logic/machine';

interface SectionIntroProps {
  section: SectionId;
  module: Module;
  /** Position in a full test (null for a single section). */
  step: { index: number; count: number } | null;
  notice: Notice | null;
  resumed: boolean;
  onBegin: () => void;
  onSkip?: () => void;
}

/** The screen before each section: official timing and rules in plain words, one big Start button. */
export function SectionIntro({ section, module, step, notice, resumed, onBegin, onSkip }: SectionIntroProps) {
  const info = sectionInfo(section, module);
  return (
    <SkillScope skill={section} className="mx-auto flex w-full max-w-3xl flex-col gap-5 animate-rise">
      {notice ? (
        <Feedback state="info" title={`Time is up for ${SECTION_LABEL[notice.section]}`}>
          Your answers are saved and will be marked at the end. Take a breath before the next part.
        </Feedback>
      ) : null}
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col items-center gap-4 bg-linear-to-br from-skill-from to-skill-to px-6 py-8 text-center text-white sm:flex-row sm:text-left">
          <SkillArt skill={section} size={112} className="shrink-0 drop-shadow-lg" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold uppercase tracking-wide text-white/80">
              {step ? `Section ${step.index + 1} of ${step.count}` : 'One section'}
              {resumed ? ' · welcome back' : ''}
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{info.label}</h1>
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-display text-[0.9375rem] font-bold text-white/90 sm:justify-start">
              <span className="inline-flex items-center gap-1.5"><Clock aria-hidden="true" className="size-4" />{info.time}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>{info.shape}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <p className="text-[1.0625rem] leading-relaxed text-ink">{info.blurb}</p>
          <ul className="flex flex-col gap-3">
            {info.rules.map((rule) => (
              <li key={rule} className="flex items-start gap-3 text-[0.9375rem] leading-relaxed text-muted">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-skill" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          {section === 'listening' ? (
            <p className="flex items-start gap-3 rounded-2xl bg-skill-soft p-4 text-[0.9375rem] text-ink">
              <Headphones aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-skill-ink" />
              Put on headphones and turn the sound up. The recordings use your device&apos;s voices.
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button size="lg" variant="primary" iconRight={ArrowRight} onClick={onBegin} data-autofocus>
              Start {info.label}
            </Button>
            {onSkip ? (
              <Button size="lg" variant="ghost" icon={SkipForward} onClick={onSkip}>
                Skip Speaking
              </Button>
            ) : null}
          </div>
          {onSkip ? <p className="text-sm text-faint">Speaking is optional here. Without it you still get Listening, Reading and Writing bands, but no overall band.</p> : null}
        </div>
      </Card>
    </SkillScope>
  );
}
