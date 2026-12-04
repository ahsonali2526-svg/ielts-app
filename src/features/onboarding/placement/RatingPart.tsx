/**
 * The Writing and Speaking parts of the placement test: a real prompt to picture (an essay question, or one
 * Part 1 question to answer aloud with the recorder if the learner likes), then three band-descriptor choices.
 * The result is plainly a self-estimate.
 */
import { useState } from 'react';
import { CheckCircle2, MessageCircleQuestion } from 'lucide-react';
import { loadPart1, manifest, useContent } from '@/content';
import { VoiceRecorder } from '@/engine/audio';
import { pick } from '@/lib/random';
import { BandBadge, Button, Card, RadioCard, RadioCardGroup } from '@/ui';
import { RATING_QUESTIONS, scoreRating, type RatedSkill } from '../placement';
import { PartFrame } from './PartFrame';

export interface RatingPartProps {
  skill: RatedSkill;
  seed: string;
  onDone: (band: number) => void;
  onLeave: () => void;
}

/** Used when the content cannot load: the rating still works without a prompt from the bank. */
const FALLBACK_PROMPT: Record<RatedSkill, string> = {
  writing: 'Some people think that young people should be free to choose any career they like. Others believe they should choose a career that is useful to society. Discuss both views and give your own opinion.',
  speaking: 'Tell me about the place where you live. What do you like about it?',
};

async function loadPrompt(skill: RatedSkill, seed: string): Promise<string> {
  if (skill === 'writing') return pick(manifest.task2 ?? [], seed)?.prompt ?? FALLBACK_PROMPT.writing;
  const entry = pick((manifest.part1 ?? []).filter((e) => e.frame === 'core'), seed) ?? pick(manifest.part1 ?? [], seed);
  if (!entry) return FALLBACK_PROMPT.speaking;
  const topic = await loadPart1(entry.id).catch(() => null);
  return topic?.questions[0]?.q ?? FALLBACK_PROMPT.speaking;
}

export function RatingPart({ skill, seed, onDone, onLeave }: RatingPartProps) {
  const { data } = useContent(() => loadPrompt(skill, seed), [skill, seed]);
  const prompt = data ?? null;
  const [chosen, setChosen] = useState<Record<string, number | undefined>>({});
  const band = scoreRating(skill, chosen);
  const questions = RATING_QUESTIONS[skill];

  return (
    <PartFrame
      part={skill}
      onLeave={onLeave}
      subtitle={skill === 'writing' ? 'Picture yourself answering this in the test, then choose what fits best.' : 'Answer out loud if you can, then choose what fits best.'}
    >
      <div className="space-y-5">
        <Card tone="soft" padding="lg" aria-busy={prompt === null}>
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-skill-ink">
            <MessageCircleQuestion aria-hidden className="size-4" />
            {skill === 'writing' ? 'Writing Task 2' : 'Speaking Part 1'}
          </p>
          <p className="mt-2 text-pretty text-[1.0625rem] leading-relaxed text-ink">{prompt ?? ' '}</p>
          {skill === 'writing' ? <p className="mt-2 text-sm text-muted">Write at least 250 words. You would have 40 minutes.</p> : null}
        </Card>

        {skill === 'speaking' && prompt ? <VoiceRecorder maxSeconds={45} minSeconds={20} prompt="Optional: record a short answer and listen back" onRecorded={() => undefined} /> : null}

        {questions.map((q) => (
          <section key={q.id} aria-labelledby={`pl-${skill}-${q.id}`} className="space-y-2.5">
            <h2 id={`pl-${skill}-${q.id}`} className="font-display text-base font-extrabold text-ink">
              {q.label}
            </h2>
            <RadioCardGroup
              label={q.label}
              value={chosen[q.id] === undefined ? null : String(chosen[q.id])}
              onChange={(value) => setChosen((c) => ({ ...c, [q.id]: Number(value) }))}
            >
              {q.options.map((o) => (
                <RadioCard key={o.band} value={String(o.band)} title={o.text} />
              ))}
            </RadioCardGroup>
          </section>
        ))}

        <Card padding="md" className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-sm text-muted">
            {band === null ? (
              `Choose one statement in each of the ${questions.length} groups.`
            ) : (
              <span className="inline-flex flex-wrap items-center gap-2">
                Your self-estimate: about <BandBadge band={band} size="sm" />
              </span>
            )}
          </p>
          <Button icon={CheckCircle2} disabled={band === null} onClick={() => (band === null ? undefined : onDone(band))}>
            Save and continue
          </Button>
        </Card>
      </div>
    </PartFrame>
  );
}
