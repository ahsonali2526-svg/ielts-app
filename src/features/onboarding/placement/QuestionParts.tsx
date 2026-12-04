/**
 * The Reading and Listening parts of the placement test. Reading: one short text with one question group, in the
 * exam split. Listening: one short recording played once by the phone's voices, with its questions. Both are
 * marked with the question engine and converted with the usual tables (see placement.ts).
 */
import { useMemo, useState } from 'react';
import { CheckCircle2, SkipForward } from 'lucide-react';
import { loadListening, loadReading, manifest, useContent, type QuestionGroup } from '@/content';
import { ScriptPlayer } from '@/engine/audio';
import { countAnswered, countQuestions, ExamSplit, PassageView, QuestionSetView, useAnswers } from '@/engine/questions';
import { useProfile } from '@/store';
import { Button, Card, ErrorState, Feedback, Skeleton, useConfirm, useIsMobile } from '@/ui';
import { numberingOffset, pickListeningEntry, pickReadingEntry, pickReadingGroups, scorePart, type SetScore } from '../placement';
import type { Module } from '@/store/profile';
import { PartFrame } from './PartFrame';

export interface QuestionPartProps {
  module: Module | null | undefined;
  seed: string;
  /** The part was answered: its score (or `null` when it could not be marked). */
  onDone: (score: SetScore | null) => void;
  onSkip: () => void;
  onLeave: () => void;
}

function Loading() {
  return (
    <Card padding="lg" className="space-y-4" aria-busy="true">
      <Skeleton variant="text" lines={3} />
      <Skeleton height={120} />
      <Skeleton height={56} />
    </Card>
  );
}

function LoadFailed({ error, onSkip }: { error: unknown; onSkip: () => void }) {
  return (
    <ErrorState
      error={error}
      message="This part did not load. You can skip it for now and retake the placement test later."
      action={
        <Button icon={SkipForward} onClick={onSkip}>
          Skip this part
        </Button>
      }
    />
  );
}

/** "3 of 6 answered" and the Finish button, with a gentle check for blanks. */
function FinishBar({ groups, answers, label, onFinish }: { groups: readonly QuestionGroup[]; answers: Record<number, string>; label: string; onFinish: () => void }) {
  const confirm = useConfirm();
  const total = countQuestions(groups);
  const answered = countAnswered(groups, answers);
  const finish = async () => {
    const blanks = total - answered;
    if (blanks > 0) {
      const ok = await confirm({
        title: `Finish with ${blanks} left blank?`,
        message: 'A blank answer scores zero, so a guess is worth a try.',
        confirmLabel: 'Finish now',
        cancelLabel: 'Keep going',
      });
      if (!ok) return;
    }
    onFinish();
  };
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-5 bg-linear-to-t from-bg from-70% to-transparent px-4 pb-[max(1rem,var(--sa-bottom))] pt-5 sm:-mx-6 sm:px-6">
      <Card padding="none" className="flex items-center gap-3 px-4 py-3 sm:px-5">
        <p className="min-w-0 flex-1 text-sm font-semibold text-muted tabular">
          {answered} of {total} answered
        </p>
        <Button icon={CheckCircle2} onClick={() => void finish()}>
          {label}
        </Button>
      </Card>
    </div>
  );
}

async function loadReadingPart(module: Module | null | undefined, seed: string) {
  const entry = pickReadingEntry(manifest.reading ?? [], module, seed);
  if (!entry) return null;
  const set = await loadReading(entry.id);
  const groups = pickReadingGroups(set.groups, seed);
  return groups.length > 0 ? { set, groups } : null;
}

export function ReadingPart({ module, seed, onDone, onSkip, onLeave }: QuestionPartProps) {
  const { data, loading, error } = useContent(() => loadReadingPart(module, seed), [module, seed]);
  const { answers, setAnswer } = useAnswers();
  const mobile = useIsMobile();
  const fontScale = useProfile((s) => s.settings.fontScale);
  const labels = useMemo(() => data?.set.texts.flatMap((t) => t.paragraphs.flatMap((p) => (p.label ? [p.label] : []))) ?? [], [data]);

  let body;
  if (loading) body = <Loading />;
  else if (error || !data) body = <LoadFailed error={error ?? new Error('No reading text is available yet.')} onSkip={onSkip} />;
  else {
    const { set, groups } = data;
    body = (
      <>
        <ExamSplit
          left={<PassageView texts={set.texts} fontScale={fontScale} />}
          right={<QuestionSetView groups={groups} answers={answers} onChange={setAnswer} offset={numberingOffset(groups)} paragraphLabels={labels} tips={false} />}
          leftLabel={set.texts.length > 1 ? 'Texts' : 'Passage'}
          rightLabel="Questions"
          height="calc(100dvh - 16rem)"
          className={mobile ? 'pt-1' : undefined}
        />
        <FinishBar groups={groups} answers={answers} label="Finish reading" onFinish={() => onDone(scorePart(groups, answers, 'reading', module))} />
      </>
    );
  }
  return (
    <PartFrame part="reading" onLeave={onLeave} width="wide" subtitle={data ? data.set.title : undefined}>
      {body}
    </PartFrame>
  );
}

async function loadListeningPart(seed: string) {
  const entry = pickListeningEntry(manifest.listening ?? [], seed);
  return entry ? loadListening(entry.id) : null;
}

export function ListeningPart({ module, seed, onDone, onSkip, onLeave }: QuestionPartProps) {
  const { data: set, loading, error } = useContent(() => loadListeningPart(seed), [seed]);
  const { answers, setAnswer } = useAnswers();
  const [ended, setEnded] = useState(false);

  let body;
  if (loading) body = <Loading />;
  else if (error || !set) body = <LoadFailed error={error ?? new Error('No recording is available yet.')} onSkip={onSkip} />;
  else {
    body = (
      <div className="space-y-5">
        <ScriptPlayer scenario={set.scenario} speakers={set.speakers} script={set.script} mode="exam" title="Recording" onEnded={() => setEnded(true)} />
        {ended ? (
          <Feedback state="info" title="That is the end of the recording">
            Check your spelling, then finish this part.
          </Feedback>
        ) : null}
        <QuestionSetView groups={set.groups} answers={answers} onChange={setAnswer} offset={numberingOffset(set.groups)} tips={false} />
        <FinishBar groups={set.groups} answers={answers} label="Finish listening" onFinish={() => onDone(scorePart(set.groups, answers, 'listening', module))} />
      </div>
    );
  }
  return (
    <PartFrame part="listening" onLeave={onLeave} width="default">
      {body}
    </PartFrame>
  );
}
