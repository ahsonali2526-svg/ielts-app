import { ArrowRight, Flag, MessageCircle } from 'lucide-react';
import type { CueCard } from '@/content';
import { PrepTimer, SpeakButton, VoiceRecorder } from '@/engine/audio';
import { Mascot } from '@/graphics/art';
import { Button, Card, ProgressBar, Stepper, useConfirm } from '@/ui';
import { TIMING } from '../logic/constants';
import { speakingStep, type MockAction, type MockState } from '../logic/machine';
import type { MockPlan } from '../logic/plan';
import type { Part1Question } from '../content';

interface SpeakingStageProps {
  part1: readonly Part1Question[];
  card: CueCard | null;
  state: MockState;
  plan: MockPlan;
  dispatch: (action: MockAction) => void;
}

function CueCardView({ card }: { card: CueCard }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-skill/40 bg-surface p-5">
      <p className="font-display text-xs font-bold uppercase tracking-wide text-skill-ink">Candidate task card</p>
      <h3 className="mt-1 font-display text-xl font-extrabold tracking-tight text-ink">{card.title}</h3>
      <p className="mt-3 text-sm font-semibold text-muted">You should say:</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {card.bullets.map((b) => (
          <li key={b} className="flex gap-2 text-[0.9375rem] text-ink">
            <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-skill" />
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The examiner asks; Nimbus reads it aloud on request. Answer out loud, then move on. */
function ExaminerQuestion({ eyebrow, question, hint }: { eyebrow: string; question: string; hint: string }) {
  return (
    <Card padding="lg" className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <Mascot mood="listen" size={96} className="shrink-0 self-center sm:self-start" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-bold uppercase tracking-wide text-skill-ink">{eyebrow}</p>
        <p className="mt-2 font-display text-2xl font-extrabold leading-snug tracking-tight text-ink sm:text-[1.75rem]">{question}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <SpeakButton key={question} text={question} label="Hear the examiner" />
          <span className="text-sm text-muted">{hint}</span>
        </div>
      </div>
    </Card>
  );
}

/** The Speaking test in the simulator's order: Part 1 questions, the Part 2 card (prep, talk, follow-up), Part 3. */
export function SpeakingStage({ part1, card, state, plan, dispatch }: SpeakingStageProps) {
  const confirm = useConfirm();
  const pos = state.speaking;
  const step = speakingStep(pos, plan);
  const next = () => dispatch({ type: 'speakingNext' });
  const partIndex = pos.part - 1;
  const topicCount = part1.reduce((max, q) => Math.max(max, q.topicIndex + 1), 0);

  const endEarly = async () => {
    const ok = await confirm({ title: 'End Speaking here?', message: 'You will still mark yourself on what you said so far.', confirmLabel: 'End Speaking', cancelLabel: 'Carry on', icon: Flag });
    if (ok) dispatch({ type: 'submit' });
  };

  let body = null;
  if (pos.part === 1) {
    const q = part1[pos.q];
    if (q) body = <ExaminerQuestion eyebrow={`Part 1 · ${q.topic} · topic ${q.topicIndex + 1} of ${topicCount}`} question={q.q} hint="Answer in two or three sentences, then press Next." />;
  } else if (pos.part === 2 && card) {
    if (pos.step === 'prep') {
      body = (
        <PrepTimer key="prep" seconds={TIMING.speakingPrep} onDone={next}>
          <CueCardView card={card} />
        </PrepTimer>
      );
    } else if (pos.step === 'talk') {
      body = (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <CueCardView card={card} />
          <VoiceRecorder
              maxSeconds={TIMING.speakingTalkMax}
              minSeconds={TIMING.speakingTalkMin}
              autoTranscribe
              prompt="Talk for one to two minutes."
              onRecorded={(take) => {
                dispatch({ type: 'talked', take: { seconds: take.seconds, ...(take.transcript ? { transcript: take.transcript } : {}) } });
                next();
              }}
            />
        </div>
      );
    } else {
      body = (
        <ExaminerQuestion
          eyebrow="Part 2 · rounding off"
          question={card.followUps.join(' ')}
          hint="A short answer is fine here."
        />
      );
    }
  } else if (pos.part === 3 && card) {
    const q = card.part3[pos.q];
    if (q) body = <ExaminerQuestion eyebrow={`Part 3 · discussion · question ${pos.q + 1} of ${card.part3.length}`} question={q.q} hint="Give a reason and an example. Longer answers are welcome." />;
  }

  const showNext = !(pos.part === 2 && pos.step !== 'follow');

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <Card padding="md" className="flex flex-col gap-3">
        <Stepper steps={['Part 1', 'Part 2', 'Part 3']} current={partIndex} aria-label="Speaking parts" />
        <ProgressBar value={step.index} max={Math.max(1, step.count)} size="sm" aria-label="Speaking progress" />
      </Card>

      {body ?? (
        <Card padding="lg" className="flex items-center gap-3">
          <MessageCircle aria-hidden="true" className="size-6 text-skill" />
          <p className="text-[0.9375rem] text-muted">This part has no questions yet. Press Next to carry on.</p>
        </Card>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" icon={Flag} onClick={() => void endEarly()}>
          End Speaking
        </Button>
        <div className="flex items-center gap-3">
          {pos.part === 2 && pos.step === 'talk' ? (
            <Button variant="outline" onClick={next}>
              Skip recording
            </Button>
          ) : null}
          {showNext || !card ? (
            <Button size="lg" iconRight={ArrowRight} onClick={next}>
              Next
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
