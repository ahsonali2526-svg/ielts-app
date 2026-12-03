import { useState } from 'react';
import { BookOpenCheck, Play } from 'lucide-react';
import type { ListeningSet } from '@/content';
import { ScriptPlayer } from '@/engine/audio';
import { QuestionSetView, rangeLabel } from '@/engine/questions';
import { Button, Card, ProgressBar } from '@/ui';
import type { MockAction, MockState } from '../logic/machine';
import { locate } from '../logic/plan';
import { QuestionDock } from './QuestionDock';
import { useNumbering } from './useNumbering';

interface ListeningStageProps {
  sets: readonly ListeningSet[];
  state: MockState;
  part: number;
  step: 'preview' | 'play';
  /** The learner tapped "Play" (so the player may start without its own gate). */
  tapped: boolean;
  dispatch: (action: MockAction) => void;
  onReady: () => void;
}

/** One listening part: 30 seconds to read its questions, then one play of the recording while answering. */
export function ListeningStage({ sets, state, part, step, tapped, dispatch, onReady }: ListeningStageProps) {
  const set = sets[part];
  const numbering = useNumbering(sets, state.listening);
  const offset = numbering.offsets[part] ?? 0;
  const [active, setActive] = useState<number | undefined>(undefined);
  const [jump, setJump] = useState(0);
  if (!set) return null;

  const partGroups = numbering.groupsOf(part);
  const first = offset + 1;
  const last = offset + Math.max(0, ...set.groups.flatMap((g) => g.items.map((i) => i.n)));
  const preview = step === 'preview';

  const select = (global: number) => {
    const slot = locate(numbering.slots, global);
    if (!slot || slot.part !== part) return;
    setActive(slot.n);
    setJump((k) => k + 1);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <Card padding="lg" className="flex flex-col gap-3 lg:w-80 lg:shrink-0">
          <p className="font-display text-sm font-bold uppercase tracking-wide text-skill-ink">Part {part + 1} of {sets.length}</p>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink tabular">Questions {first}-{last}</h2>
          <ProgressBar value={part + (preview ? 0 : 0.5)} max={sets.length} size="sm" aria-label="Listening progress" />
          <p className="text-[0.9375rem] leading-relaxed text-muted">{set.scenario}</p>
        </Card>

        <div className="min-w-0 flex-1">
          {preview ? (
            <Card tone="soft" padding="lg" className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <BookOpenCheck aria-hidden="true" className="size-9 shrink-0 text-skill" />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-extrabold text-ink">Read the questions first</h3>
                <p className="mt-1 text-[0.9375rem] text-muted">You have 30 seconds. The recording starts when the time is up, or when you are ready.</p>
              </div>
              <Button variant="primary" icon={Play} onClick={onReady}>
                I&apos;m ready
              </Button>
            </Card>
          ) : (
            <ScriptPlayer
              key={set.id}
              title={`Part ${part + 1} recording`}
              mode="exam"
              autoStart={tapped}
              scenario={set.scenario}
              speakers={set.speakers}
              script={set.script}
              onEnded={() => dispatch({ type: 'recordingEnded' })}
            />
          )}
        </div>
      </div>

      <section aria-label={`Part ${part + 1} questions`}>
        <h2 className="sr-only">{set.groups.map((g) => rangeLabel(g, offset)).join(', ')}</h2>
        <QuestionSetView
          key={set.id}
          groups={set.groups}
          answers={state.listening[part] ?? {}}
          onChange={(n, value) => dispatch({ type: 'answer', section: 'listening', part, n, value })}
          offset={offset}
          tips={false}
          activeQuestion={active}
          jumpKey={jump}
          onActiveQuestion={setActive}
        />
      </section>

      <QuestionDock
        groups={partGroups}
        answers={numbering.answers}
        flagged={state.flags.listening}
        active={active === undefined ? undefined : active + offset}
        onSelect={select}
        onFlag={(n) => dispatch({ type: 'flag', section: 'listening', n })}
      />
    </div>
  );
}
