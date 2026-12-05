/**
 * VoiceRecorder: a big friendly record button with a live input-level ring and a timer that counts up to
 * `maxSeconds` (and stops by itself there). States: idle, asking for permission, recording, then a take to play
 * back, re-record or keep. Optional live transcript where the browser can transcribe while recording. When the
 * microphone is unavailable it says why, kindly, and offers "Practise without recording" so the learner can go on.
 *
 *   <VoiceRecorder maxSeconds={120} minSeconds={60} autoTranscribe prompt={card.title} onRecorded={(r) => setTake(r)} />
 *
 * `onRecorded` fires when the learner keeps a take (or finishes practising without recording: then there is no
 * `url`). The take's object URL stays valid while the recorder is mounted.
 */
import type { ReactNode } from 'react';
import { MessageSquareText, Mic, Timer } from 'lucide-react';
import { Button, Card, Segmented, cx, formatClock } from '@/ui';
import { RecordDial, type DialState } from './recorder/RecordDial';
import { IssuePanel, PracticeView, TakeReview } from './recorder/RecorderStates';
import { useVoiceRecorder, type VoiceRecorderModel, type VoiceRecording } from './recorder/useVoiceRecorder';

export type { VoiceRecording } from './recorder/useVoiceRecorder';

export interface VoiceRecorderProps {
  /** Hard stop, in seconds. */
  maxSeconds: number;
  /** Start of the target zone shown on the ring (e.g. 60 for the Part 2 long turn). */
  minSeconds?: number;
  onRecorded: (recording: VoiceRecording) => void;
  /** Show a live transcript while recording, where the browser can. */
  autoTranscribe?: boolean;
  /** The question or task, shown above the button. */
  prompt?: ReactNode;
  className?: string;
}

export function VoiceRecorder({ maxSeconds, minSeconds, onRecorded, autoTranscribe = false, prompt, className }: VoiceRecorderProps) {
  const model = useVoiceRecorder({ maxSeconds, autoTranscribe, onRecorded });
  return <VoiceRecorderView model={model} minSeconds={minSeconds} prompt={prompt} className={className} />;
}

export interface VoiceRecorderViewProps {
  model: VoiceRecorderModel;
  minSeconds?: number;
  prompt?: ReactNode;
  /** Fixed mic level for static previews (the gallery). */
  level?: number;
  className?: string;
}

const STATUS: Record<DialState, string> = {
  idle: 'Tap the microphone to start.',
  requesting: 'Allow the microphone if you are asked.',
  recording: 'Recording. Tap the square to stop.',
  finishing: 'Saving your take.',
};

/** The recorder's look for a given model (the gallery draws every state with it). */
export function VoiceRecorderView({ model, minSeconds, prompt, level, className }: VoiceRecorderViewProps) {
  const { phase, seconds, maxSeconds, practiceSeconds, live, canTranscribe, transcriptNote, capture, meterRef, actions } = model;
  const target = minSeconds ?? Math.round(maxSeconds / 2);

  let body: ReactNode;
  if (phase.kind === 'recorded' || phase.kind === 'kept') {
    body = <TakeReview take={phase.take} kept={phase.kind === 'kept'} onKeep={actions.keep} onRecordAgain={() => void actions.record()} />;
  } else if (phase.kind === 'error') {
    body = <IssuePanel issue={phase.issue} message={phase.message} embedded={phase.embedded} onRetry={() => void actions.record()} onPractise={actions.practise} />;
  } else if (phase.kind === 'practice' || phase.kind === 'practised') {
    const done = phase.kind === 'practised';
    body = (
      <PracticeView
        seconds={practiceSeconds}
        minSeconds={target}
        maxSeconds={maxSeconds}
        running={phase.kind === 'practice' && phase.running}
        doneSeconds={done ? phase.seconds : undefined}
        onStart={
          done
            ? () => {
                actions.practise();
                actions.startPractice();
              }
            : actions.startPractice
        }
        onFinish={actions.finishPractice}
        onTryRecording={model.recordable ? actions.reset : undefined}
      />
    );
  } else {
    const dial: DialState = phase.kind;
    body = (
      <div className="flex w-full flex-col items-center gap-4">
        <RecordDial
          state={dial}
          seconds={seconds}
          maxSeconds={maxSeconds}
          minSeconds={minSeconds}
          meterRef={meterRef}
          level={level}
          onPress={dial === 'recording' ? actions.stop : () => void actions.record()}
        />
        <p className="tabular flex items-baseline font-display text-3xl font-extrabold tracking-tight text-ink" aria-hidden={dial !== 'recording'}>
          {dial === 'recording' ? <span aria-hidden="true" className="mr-2.5 size-3 -translate-y-1 animate-pulse rounded-full bg-bad" /> : null}
          {formatClock(seconds)}
          <span className="ml-1.5 text-lg font-bold text-faint">/ {formatClock(maxSeconds)}</span>
        </p>
        <p className="text-center text-[0.9375rem] text-muted" aria-live="polite">
          {STATUS[dial]}
          {dial === 'idle' ? ` It stops by itself at ${formatClock(maxSeconds)}.` : null}
        </p>
        {dial === 'requesting' ? (
          <Button size="sm" variant="ghost" onClick={actions.cancel}>
            Cancel
          </Button>
        ) : null}
        {canTranscribe && (dial === 'recording' || dial === 'finishing') ? <LiveBox final={live.final} interim={live.interim} /> : null}
        {dial === 'idle' ? (
          <div className="flex flex-col items-center gap-2">
            {capture ? (
              <Segmented
                size="sm"
                label="How to take your answer"
                value={capture.mode}
                onChange={capture.choose}
                options={[
                  { value: 'audio', label: 'Record to play back' },
                  { value: 'words', label: 'Write my words' },
                ]}
              />
            ) : null}
            {transcriptNote ? <p className="max-w-sm text-center text-xs text-faint">{transcriptNote}</p> : null}
            <Button size="sm" variant="ghost" icon={Timer} onClick={actions.practise}>
              Practise without recording
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Card className={cx('@container flex flex-col gap-5', className)}>
      {prompt ? (
        <div className="flex items-start gap-3 rounded-2xl bg-skill-soft p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-skill-ink shadow-card">
            <Mic aria-hidden="true" className="size-4.5" />
          </span>
          <div className="min-w-0 pt-1 text-[0.9375rem] font-semibold leading-snug text-ink">{prompt}</div>
        </div>
      ) : null}
      {body}
    </Card>
  );
}

function LiveBox({ final, interim }: { final: string; interim: string }) {
  const empty = !final && !interim;
  return (
    <div className="w-full rounded-2xl border border-line bg-surface-2 p-4">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
        <MessageSquareText aria-hidden="true" className="size-3.5" />
        Live transcript
      </p>
      <p className="min-h-12 text-[0.9375rem] leading-relaxed text-ink" aria-live="off">
        {empty ? <span className="text-faint">Start talking and your words will appear here.</span> : null}
        {final}
        {interim ? <span className="text-faint"> {interim}</span> : null}
      </p>
    </div>
  );
}
