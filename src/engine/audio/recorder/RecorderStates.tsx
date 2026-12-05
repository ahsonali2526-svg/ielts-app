/**
 * The VoiceRecorder's non-recording screens: reviewing a take, a microphone problem, and practising without
 * recording. Pure views: everything arrives in props.
 */
import { Check, CircleCheck, Mic, MicOff, Play, RotateCcw, Timer } from 'lucide-react';
import { Badge, Button, cx, formatClock } from '@/ui';
import { issueView, type RecorderIssue, type Take } from '../logic/recorder';
import { TurnRing } from '../SpeakingTurnTimer';
import '../audio.css';

/* ------------------------------------------------------------------ a take to review */

export interface TakeReviewProps {
  take: Take;
  kept: boolean;
  onKeep: () => void;
  onRecordAgain: () => void;
}

/** The line under "Your take": only promise listening back when there is something to play. */
export function takeHint(take: Pick<Take, 'url' | 'transcript'>, kept: boolean): string {
  if (kept) return 'Kept for your report. You can still record again.';
  if (take.url) return 'Listen back, then keep it or try again.';
  if (take.transcript) return 'Read what was heard, then keep it or try again.';
  return 'Keep it for your report, or try again.';
}

/** Said where a player would be when the take has no audio. */
export function noAudioNote(take: Pick<Take, 'transcript'>): string {
  return take.transcript
    ? 'Your words were written down instead of recorded, so there is nothing to play back. Your speaking time was saved.'
    : 'There is no recording to play back, but your speaking time was saved.';
}

export function TakeReview({ take, kept, onKeep, onRecordAgain }: TakeReviewProps) {
  return (
    <div className="flex w-full flex-col gap-4">
      <div className={cx('rounded-3xl border p-4 sm:p-5', kept ? 'border-good/35 bg-good-soft' : 'border-line bg-surface-2')}>
        <div className="flex items-start gap-3">
          <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', kept ? 'bg-good text-white' : 'bg-skill-soft text-skill-ink')}>
            {kept ? <CircleCheck aria-hidden="true" className="size-5" /> : <Mic aria-hidden="true" className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline justify-between gap-2">
              <span className={cx('font-display text-base font-extrabold', kept ? 'text-good-ink' : 'text-ink')}>{kept ? 'Saved' : 'Your take'}</span>
              <span className="tabular font-display text-2xl leading-none font-extrabold text-ink" aria-label={`Length ${formatClock(take.seconds)}`}>
                {formatClock(take.seconds)}
              </span>
            </p>
            <p className="mt-0.5 text-sm text-muted">{takeHint(take, kept)}</p>
          </div>
        </div>
        {take.url ? (
          // Chrome's WebM takes report no duration, so the length above comes from the recorder's own clock.
          <audio controls preload="metadata" src={take.url} className="c9-audio mt-4" aria-label="Play your recording" />
        ) : (
          <p className="mt-3 text-sm text-muted">{noAudioNote(take)}</p>
        )}
        {take.transcript ? (
          <blockquote className="mt-4 rounded-2xl bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed text-ink">
            <span className="mb-1 block text-xs font-bold tracking-wide text-muted uppercase">What we heard</span>
            {take.transcript}
          </blockquote>
        ) : null}
      </div>
      <div className="flex flex-col-reverse gap-2.5 @sm:flex-row @sm:justify-end">
        <Button variant="outline" icon={RotateCcw} onClick={onRecordAgain}>
          Record again
        </Button>
        {!kept ? (
          <Button variant="skill" icon={Check} onClick={onKeep}>
            Keep this take
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the microphone is unavailable */

export interface IssuePanelProps {
  issue: RecorderIssue;
  message: string;
  embedded: boolean;
  onRetry: () => void;
  onPractise: () => void;
}

export function IssuePanel({ issue, message, embedded, onRetry, onPractise }: IssuePanelProps) {
  const view = issueView(issue, embedded);
  return (
    <div role="alert" className="flex w-full flex-col items-center gap-3 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-warn-soft text-warn-ink">
        <MicOff aria-hidden="true" className="size-7" strokeWidth={2.25} />
      </span>
      <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{view.title}</h3>
      <p className="max-w-md text-[0.9375rem] leading-relaxed text-muted">{view.body ?? message}</p>
      {view.hint ? <p className="max-w-md rounded-2xl bg-surface-2 px-4 py-2.5 text-sm text-ink">{view.hint}</p> : null}
      <div className="mt-2 flex w-full flex-col gap-2.5 @md:w-auto @md:flex-row">
        {view.retry ? (
          <Button variant="skill" icon={RotateCcw} onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        <Button variant={view.retry ? 'outline' : 'skill'} icon={Timer} onClick={onPractise} className="h-auto min-h-11 px-4 py-2 leading-snug whitespace-normal [&>span]:whitespace-normal">
          Practise without recording
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ practise without recording */

export interface PracticeViewProps {
  seconds: number;
  minSeconds: number;
  maxSeconds: number;
  running: boolean;
  /** Set once finished. */
  doneSeconds?: number;
  onStart: () => void;
  onFinish: () => void;
  /** Back to the microphone (hidden when recording is impossible here). */
  onTryRecording?: () => void;
}

export function PracticeView({ seconds, minSeconds, maxSeconds, running, doneSeconds, onStart, onFinish, onTryRecording }: PracticeViewProps) {
  const done = doneSeconds !== undefined;
  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      <Badge tone="info" icon={Timer}>
        Practising without recording
      </Badge>
      <TurnRing seconds={done ? doneSeconds : seconds} minSeconds={minSeconds} maxSeconds={maxSeconds} size={184} />
      <p className="max-w-sm text-[0.9375rem] text-muted" aria-live="polite">
        {done ? `Nicely done. You spoke for ${formatClock(doneSeconds)}.` : running ? 'Speak out loud, then press Finish when you are done.' : 'Press Start and speak out loud, as you would in the test.'}
      </p>
      <div className="flex flex-col items-center gap-2.5 @sm:flex-row">
        {done ? (
          <Button variant="skill" icon={RotateCcw} onClick={onStart}>
            Go again
          </Button>
        ) : running ? (
          <Button variant="skill" icon={Check} onClick={onFinish}>
            I have finished
          </Button>
        ) : (
          <Button variant="skill" icon={Play} onClick={onStart}>
            Start speaking
          </Button>
        )}
        {onTryRecording && !running ? (
          <Button variant="ghost" icon={Mic} onClick={onTryRecording}>
            Record instead
          </Button>
        ) : null}
      </div>
    </div>
  );
}
