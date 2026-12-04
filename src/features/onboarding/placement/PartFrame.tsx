/** The page around each placement part, and the short card that opens it (Start, or skip the part). */
import type { ReactNode } from 'react';
import { ArrowRight, Clock, SkipForward } from 'lucide-react';
import { Badge, Button, Card, Feedback, Page, PageHeader, SKILL_META, type SkillKey } from '@/ui';
import { PART_META, PLACEMENT_PARTS, type PlacementPart } from '../placement';

/** Colour and icon of each part. */
export const PART_SKILL: Record<PlacementPart, SkillKey> = { language: 'grammar', reading: 'reading', listening: 'listening', writing: 'writing', speaking: 'speaking' };

export interface PartFrameProps {
  part: PlacementPart;
  onLeave: () => void;
  subtitle?: ReactNode;
  width?: 'narrow' | 'default' | 'wide';
  children: ReactNode;
}

export function PartFrame({ part, onLeave, subtitle, width = 'narrow', children }: PartFrameProps) {
  const index = PLACEMENT_PARTS.indexOf(part);
  return (
    <Page skill={PART_SKILL[part]} width={width} title="Placement test">
      <PageHeader back={onLeave} backLabel="Leave the test" eyebrow={`Part ${index + 1} of ${PLACEMENT_PARTS.length}`} title={PART_META[part].title} subtitle={subtitle} />
      {children}
    </Page>
  );
}

const NOTES: Partial<Record<PlacementPart, string>> = {
  reading: 'Answer as you would in the test. There is no timer, but try not to spend more than about five minutes.',
  listening: 'The recording plays once, read aloud by your phone. Answer while you listen, then check your spelling.',
  writing: 'You will not write anything here. Your answers give a self-estimate, not a marked score.',
  speaking: 'Recording is optional and stays on this device. Your answers give a self-estimate, not a marked score.',
};

export interface PartIntroProps {
  part: PlacementPart;
  onStart: () => void;
  onSkip: () => void;
  onLeave: () => void;
}

export function PartIntro({ part, onStart, onSkip, onLeave }: PartIntroProps) {
  const meta = PART_META[part];
  const Icon = SKILL_META[PART_SKILL[part]].icon;
  const note = NOTES[part];
  return (
    <PartFrame part={part} onLeave={onLeave}>
      <Card padding="lg" className="animate-rise space-y-5">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)]">
            <Icon aria-hidden className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.9375rem] leading-relaxed text-ink">{meta.blurb}</p>
            <Badge tone="skill" icon={Clock} className="mt-2">
              About {meta.minutes} {meta.minutes === 1 ? 'minute' : 'minutes'}
            </Badge>
          </div>
        </div>
        {note ? (
          <Feedback state="info" title="Good to know">
            {note}
          </Feedback>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" icon={SkipForward} onClick={onSkip}>
            Skip this part
          </Button>
          <Button iconRight={ArrowRight} onClick={onStart}>
            Start
          </Button>
        </div>
      </Card>
    </PartFrame>
  );
}
