/**
 * Review (after "Finish"): instant offline checks, guided self-marking that sets the recorded band, and a
 * side-by-side comparison with the model answer. Before any submission it points back to the editor.
 */
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Award, ClipboardCheck, PenLine } from 'lucide-react';
import { EmptyArt, Sparkles } from '@/graphics/art';
import { analyzeWriting, CompareWithModel, SelfAssess, WritingFeedback, type SelfAssessResult } from '@/engine/writing';
import { haptic, play } from '@/lib/sound';
import { BandBadge, Button, Card, EmptyState, SectionTitle, useReducedMotion } from '@/ui';
import type { Submission } from '../session';
import { analyzeOptionsOf, selfAssessKindOf, type LoadedTask } from '../taskModel';

export interface ReviewStepProps {
  task: LoadedTask;
  submission: Submission | null;
  onRecord: (band?: number, criteria?: Record<string, number>) => void;
  onWrite: () => void;
  onModel: () => void;
}

function Saved({ band, onModel }: { band: number; onModel: () => void }) {
  const reduced = useReducedMotion();
  return (
    <motion.div initial={reduced ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
      <Card tone="gradient" padding="none" className="relative overflow-hidden p-5 text-white sm:p-6">
        <Sparkles className="pointer-events-none absolute -right-2 -top-2 opacity-80" size={96} />
        <div className="relative flex flex-wrap items-center gap-4">
          <BandBadge band={band} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-extrabold">Saved to your progress</p>
            <p className="text-sm text-white/85">Your own estimate. Now see how a band 9 answer handles the same task.</p>
          </div>
          <Button variant="soft" iconRight={ArrowRight} onClick={onModel}>See the model answer</Button>
        </div>
      </Card>
    </motion.div>
  );
}

export function ReviewStep({ task, submission, onRecord, onWrite, onModel }: ReviewStepProps) {
  // The saved band belongs to this submission: a new "Finish" starts unmarked, and a second save cannot change it.
  const band = submission?.recorded && submission.band !== undefined ? submission.band : null;
  const analysis = useMemo(
    () => (submission ? analyzeWriting(submission.text, task.kind, analyzeOptionsOf(task)) : null),
    [submission, task],
  );

  if (!submission || !analysis) {
    return (
      <EmptyState
        art={<EmptyArt kind="no-content" size={160} />}
        title="Finish your answer to see the checks"
        body="Write in the Write step, then tap Finish and check. You will get instant feedback, mark yourself and compare with the model."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" icon={PenLine} onClick={onWrite}>Go to Write</Button>
            <Button variant="ghost" icon={Award} onClick={onModel}>Show the model answer</Button>
          </div>
        }
      />
    );
  }

  const result = (r: SelfAssessResult) => {
    if (submission.recorded) return;
    onRecord(r.band, r.criteria);
    play('complete');
    haptic('success');
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <section aria-labelledby="w-checks">
        <SectionTitle
          id="w-checks"
          icon={ClipboardCheck}
          title="Instant checks"
          subtitle={`Answer ${submission.n > 1 ? `${submission.n} · ` : ''}${submission.words} words. Signals to act on, not a band.`}
          action={<Button size="sm" variant="ghost" icon={PenLine} onClick={onWrite}>Edit answer</Button>}
        />
        <WritingFeedback analysis={analysis} task={task.kind} />
      </section>

      <section aria-label="Mark it yourself">
        <SelfAssess key={submission.n} kind={selfAssessKindOf(task.kind)} onResult={result} submitLabel="Save my band" />
        {band !== null ? <div className="mt-4"><Saved band={band} onModel={onModel} /></div> : null}
      </section>

      <section aria-labelledby="w-compare">
        <SectionTitle id="w-compare" title="Yours beside the model" subtitle="Length, shape and the main differences at a glance." />
        <CompareWithModel yours={submission.text} model={task.item.modelAnswer} task={task.kind} modelBand={task.item.modelBand} />
      </section>

      <div className="flex justify-end">
        <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={onModel}>Study the model answer</Button>
      </div>
    </div>
  );
}
