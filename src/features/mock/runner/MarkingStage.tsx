import { useState } from 'react';
import { ArrowRight, CheckCircle2, Mic, PenLine } from 'lucide-react';
import { wordCount } from '@/content/text';
import { Mascot } from '@/graphics/art';
import { SelfAssess, type SelfAssessKind } from '@/engine/writing';
import { Accordion, BandBadge, Button, Card, PageHeader, SkillScope } from '@/ui';
import { canFinish, requiredMarks, type MarkKey, type MockAction, type MockState } from '../logic/machine';
import type { MockPlan } from '../logic/plan';

interface MarkingStageProps {
  state: MockState;
  plan: MockPlan;
  task1Kind: 'writing-task1' | 'writing-letter';
  dispatch: (action: MockAction) => void;
}

const TITLES: Record<MarkKey, string> = { task1: 'Writing Task 1', task2: 'Writing Task 2', speaking: 'Speaking' };

/** Self-marking with the examiner criteria: one card per task that needs a band, then the result. */
export function MarkingStage({ state, plan, task1Kind, dispatch }: MarkingStageProps) {
  const keys = requiredMarks(state, plan);
  const [open, setOpen] = useState<MarkKey | null>(() => keys.find((k) => !state.marks[k]) ?? null);
  const ready = canFinish(state, plan);
  const emptyTasks = plan.sections.includes('writing') ? (['task1', 'task2'] as const).filter((_, i) => wordCount(state.writing[i] ?? '') === 0) : [];

  const kindOf = (key: MarkKey): SelfAssessKind => (key === 'task1' ? task1Kind : key === 'task2' ? 'writing-task2' : 'speaking');

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <PageHeader
        eyebrow="Nearly there"
        title="Mark your own work"
        subtitle="Read each answer again, then pick the band that fits best for each criterion. Be honest: a fair band is more useful than a kind one."
        art={<Mascot mood="write" size={110} />}
      />
      {emptyTasks.length ? (
        <p className="rounded-2xl bg-warn-soft px-4 py-3 text-[0.9375rem] text-warn-ink">
          {emptyTasks.map((k) => TITLES[k]).join(' and ')} {emptyTasks.length === 1 ? 'is' : 'are'} empty, so {emptyTasks.length === 1 ? 'it scores' : 'they score'} 0, as in the real test.
        </p>
      ) : null}

      {keys.map((key) => {
        const mark = state.marks[key];
        const text = key === 'task1' ? state.writing[0] : key === 'task2' ? state.writing[1] : (state.talk?.transcript ?? '');
        const Icon = key === 'speaking' ? Mic : PenLine;
        return (
          <SkillScope key={key} skill={key === 'speaking' ? 'speaking' : 'writing'}>
            <Card padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-extrabold text-ink">{TITLES[key]}</h2>
                  <p className="text-sm text-muted">{key === 'speaking' ? (state.talk ? `Part 2 talk: ${Math.round(state.talk.seconds)} seconds` : 'Think back over all three parts') : `${wordCount(text)} words`}</p>
                </div>
                {mark ? (
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 aria-hidden="true" className="size-5 text-good" />
                    <BandBadge band={mark.band} />
                  </span>
                ) : null}
              </div>

              {text ? (
                <Accordion
                  items={[{ id: 'text', title: key === 'speaking' ? 'What we heard in Part 2' : 'Read your answer again', content: <p className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-ink">{text}</p> }]}
                />
              ) : null}

              {open === key ? (
                <SelfAssess
                  kind={kindOf(key)}
                  initial={mark?.criteria}
                  submitLabel="Save this band"
                  onResult={(r) => {
                    const criteria: Record<string, number> = {};
                    for (const [k, v] of Object.entries(r.criteria)) if (typeof v === 'number') criteria[k] = v;
                    dispatch({ type: 'mark', key, mark: { band: r.band, criteria } });
                    setOpen(keys.find((k) => k !== key && !state.marks[k]) ?? null);
                  }}
                />
              ) : (
                <Button variant={mark ? 'ghost' : 'soft'} onClick={() => setOpen(key)} className="self-start">
                  {mark ? 'Change this band' : 'Mark this now'}
                </Button>
              )}
            </Card>
          </SkillScope>
        );
      })}

      <Button size="lg" full iconRight={ArrowRight} disabled={!ready} onClick={() => dispatch({ type: 'finish' })}>
        {ready ? 'See my result' : 'Mark everything above to see your result'}
      </Button>
    </div>
  );
}
