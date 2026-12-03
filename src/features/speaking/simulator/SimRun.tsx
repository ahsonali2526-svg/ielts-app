/**
 * The running test: the examiner tile (speaking / listening / waiting), the parts stepper, the examiner's words as a
 * caption (or hidden for a realistic test), and the learner's side: "Start answering", the live turn, or the Part 2
 * preparation minute with the task card. "End test" keeps what was answered.
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, LogOut, Mic, SkipForward, Volume2 } from 'lucide-react';
import type { CueCard } from '@/content';
import { PrepTimer } from '@/engine/audio';
import { Button, Card, Stepper, askConfirm, useIsMobile, useReducedMotion } from '@/ui';
import { CueCardSheet } from '../components/CueCardSheet';
import { ExaminerTile, type ExaminerState } from '../components/ExaminerTile';
import { LiveTurn } from '../components/LiveTurn';
import type { AnswerMode } from '../hooks/useAnswerRecorder';
import type { Examiner } from '../hooks/useExaminer';
import type { Takes } from '../hooks/useTakes';
import { useWakeLock } from '../hooks/useWakeLock';
import { ANSWER_LIMITS, partsOf, type InterviewStep } from '../logic/interview';
import type { AnswerRecord } from '../logic/session';
import { useInterview } from './useInterview';

const PART_NAMES = { 1: 'Part 1 · Interview', 2: 'Part 2 · Long turn', 3: 'Part 3 · Discussion' } as const;

export interface SimRunProps {
  steps: readonly InterviewStep[];
  card: CueCard | null;
  examiner: Examiner;
  mode: AnswerMode;
  captions: boolean;
  takes: Takes;
  onComplete: (records: AnswerRecord[], early: boolean) => void;
}

export function SimRun({ steps, card, examiner, mode, captions, takes, onComplete }: SimRunProps) {
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const run = useInterview({ steps, examiner, mode, takes, onComplete: (r) => onComplete(r, false) });
  const [peek, setPeek] = useState<string | null>(null);
  useWakeLock(true);
  const { step, phase, rec } = run;
  if (!step) return null;

  const parts = partsOf(steps);
  const partAt = Math.max(0, parts.indexOf(step.part));
  const tileState: ExaminerState = phase === 'say' ? (examiner.speaking ? 'speaking' : 'idle') : phase === 'prep' ? 'thinking' : step.kind === 'end' ? 'done' : 'listening';
  const showText = captions || !examiner.canSpeak || peek === step.id;
  const question = step.kind === 'ask' ? step.question : null;
  const longTurn = step.kind === 'long-turn' || step.kind === 'prep';

  const endEarly = async () => {
    const ok = await askConfirm({ title: 'End the test now?', message: 'Your answers so far are kept, and you can play them back and rate yourself.', confirmLabel: 'End the test', cancelLabel: 'Keep going', skill: 'speaking' });
    if (!ok) return;
    const kept = await run.quit();
    if (kept) onComplete(kept, true);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Stepper steps={parts.map((p) => PART_NAMES[p])} current={partAt} className="max-w-xl flex-1" />
        <Button size="sm" variant="ghost" icon={LogOut} onClick={() => void endEarly()}>
          End test
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
        <div className="flex flex-col gap-4">
          {mobile ? (
            <Card padding="sm" className="px-4 py-3">
              <ExaminerTile compact state={tileState} />
            </Card>
          ) : (
            <ExaminerTile state={tileState} />
          )}
          <Card aria-live="polite" className="flex flex-col gap-3">
            <p className="font-display text-xs font-extrabold tracking-[0.14em] text-skill-ink uppercase">{PART_NAMES[step.part]}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0 }} transition={{ duration: 0.2 }}>
                {showText ? (
                  <>
                    {step.lead || (!question && step.say) ? <p className="mb-2 text-[0.9375rem] leading-relaxed text-muted">{question ? step.lead : step.say}</p> : null}
                    {question ? <p className="text-balance font-display text-2xl font-extrabold leading-snug tracking-tight text-ink">{question}</p> : null}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-muted">
                      <Volume2 aria-hidden="true" className="size-4.5 text-skill" /> Listen to the examiner
                    </p>
                    <Button size="sm" variant="ghost" icon={Eye} onClick={() => setPeek(step.id)}>
                      Show the words
                    </Button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </Card>
          {longTurn && card ? <CueCardSheet compact title={card.title} bullets={card.bullets} category={card.category} className="max-lg:hidden" /> : null}
        </div>

        <Card className="flex min-h-72 flex-col items-center justify-center gap-4 py-8 text-center">
          {phase === 'say' ? (
            <>
              <p className="font-display text-lg font-extrabold text-ink">{examiner.speaking ? 'The examiner is speaking…' : 'Getting ready…'}</p>
              <Button variant="soft" icon={SkipForward} onClick={run.skipSay}>
                {step.kind === 'end' ? 'See my results' : 'Skip to my answer'}
              </Button>
            </>
          ) : phase === 'ready' ? (
            <>
              <p className="max-w-sm text-[0.9375rem] text-muted">{step.kind === 'long-turn' ? 'Talk for one to two minutes. The examiner will stop you at two.' : 'Read the question, then answer out loud. The examiner will move on when time is up.'}</p>
              <Button variant="primary" size="lg" icon={Mic} onClick={run.startAnswer}>
                {step.kind === 'long-turn' ? 'Start my talk' : 'Start answering'}
              </Button>
            </>
          ) : phase === 'prep' && card ? (
            <PrepTimer seconds={ANSWER_LIMITS.prep} onDone={run.finishPrep} className="w-full text-left">
              <CueCardSheet compact title={card.title} bullets={card.bullets} category={card.category} className="lg:hidden" />
            </PrepTimer>
          ) : phase === 'answer' || phase === 'saving' ? (
            step.kind === 'ask' || step.kind === 'long-turn' ? (
              <LiveTurn
                rec={rec}
                minSeconds={step.kind === 'long-turn' ? step.minSeconds : Math.round(step.maxSeconds / 2)}
                maxSeconds={step.maxSeconds}
                size={step.kind === 'long-turn' ? 200 : 168}
                finishLabel={step.kind === 'long-turn' ? 'I have finished my talk' : 'Next question'}
                onFinish={() => void run.finishAnswer()}
              />
            ) : null
          ) : null}
          {step.kind === 'long-turn' && run.notes.trim() ? (
            <p className="max-w-md text-left text-sm text-muted">
              <span className="font-bold text-ink">Your notes: </span>
              {run.notes.split(/\n+/).filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
