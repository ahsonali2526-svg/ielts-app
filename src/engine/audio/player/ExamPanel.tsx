/**
 * Exam mode: a clear start gate, then the recording plays once with no pause or seek, a calm progress bar and an
 * equaliser. Only an interruption (another tab, the page hidden, an engine error) offers a way to carry on.
 */
import { CircleCheck, FileText, Headphones, Lock, Play } from 'lucide-react';
import { Badge, Button, ProgressBar, cx } from '@/ui';
import { Mascot } from '@/graphics/art';
import { Equaliser } from '../parts/Equaliser';
import { SoundCheck } from '../parts/SoundCheck';
import { durationLabel, remainingLabel } from '../logic/timeline';
import type { ScriptPlayerModel } from './useScriptPlayer';

export interface ExamPanelProps {
  model: ScriptPlayerModel;
  className?: string;
}

const RULES = ['The recording plays once, as in the real test.', 'You cannot pause or go back.', 'Answer the questions while you listen.'];

export function ExamPanel({ model, className }: ExamPanelProps) {
  const { state, started, progress, estimatedSeconds, error, actions, support } = model;
  const loading = support === 'checking';

  if (!started) {
    return (
      <div className={cx('flex flex-col items-center gap-6 text-center @xl:flex-row @xl:items-center @xl:gap-8 @xl:text-left', className)}>
        <div className="relative grid size-36 shrink-0 place-items-center rounded-full bg-linear-to-br from-skill-soft to-surface-2">
          <Mascot mood="listen" size={124} animated />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-extrabold tracking-tight text-ink @xl:text-2xl">Ready when you are</h3>
          <ul className="mt-3 inline-flex flex-col gap-2 text-left">
            {RULES.map((rule) => (
              <li key={rule} className="flex items-start gap-2.5 text-[0.9375rem] text-muted">
                <span aria-hidden="true" className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-skill" />
                {rule}
              </li>
            ))}
          </ul>
          {error ? <p className="mt-3 text-sm font-medium text-warn-ink">{error.message}</p> : null}
          <div className="mt-5 flex flex-col items-stretch gap-3 @md:flex-row @md:items-start @md:justify-center @xl:justify-start">
            <Button variant="skill" size="lg" icon={Play} loading={loading} onClick={actions.start}>
              Start recording
            </Button>
            <SoundCheck size="lg" align="center" className="[&>button]:w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (state === 'ended') {
    return (
      <div className={cx('flex flex-col items-center gap-3 py-4 text-center', className)} role="status">
        <span className="grid size-16 place-items-center rounded-full bg-good-soft text-good-ink animate-pop">
          <CircleCheck aria-hidden="true" className="size-8" strokeWidth={2.25} />
        </span>
        <h3 className="font-display text-xl font-extrabold tracking-tight text-ink">That is the end of the recording</h3>
        <p className="max-w-md text-[0.9375rem] text-muted">Check your spelling, then finish any answers you left blank.</p>
      </div>
    );
  }

  const playing = state === 'playing';
  return (
    <div className={cx('flex flex-col items-center gap-5 text-center', className)}>
      <div className="flex w-full items-center justify-between gap-3">
        <Badge tone={playing ? 'skill' : 'warn'} dot icon={playing ? Headphones : undefined}>
          {playing ? 'Playing' : 'Paused'}
        </Badge>
        <span className="tabular text-sm font-semibold text-muted">{remainingLabel(estimatedSeconds, progress)}</span>
      </div>
      <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-3xl bg-surface-2 px-4 @2xl:h-28">
        <Equaliser playing={playing} bars={27} height={68} barWidth={5} gap={4} className="@2xl:hidden" />
        <Equaliser playing={playing} bars={41} height={80} barWidth={6} gap={5} className="hidden @2xl:inline-flex" />
      </div>
      {playing ? (
        <p className="font-display text-lg font-bold text-ink" aria-live="polite">
          Listen carefully
        </p>
      ) : (
        <div className="flex flex-col items-center gap-3" role="alert">
          <p className="max-w-md text-[0.9375rem] text-ink">{error ? error.message : 'The recording was paused. Carry on from where it stopped.'}</p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button variant="skill" icon={Play} onClick={actions.start}>
              Carry on
            </Button>
            {error ? (
              <Button variant="soft" icon={FileText} onClick={actions.openTranscript}>
                Read the transcript instead
              </Button>
            ) : null}
          </div>
        </div>
      )}
      <ProgressBar value={progress * 100} size="md" aria-label="Recording progress" className="w-full" />
      <p className="flex items-center gap-1.5 text-xs font-medium text-faint">
        <Lock aria-hidden="true" className="size-3.5" />
        Exam mode: {durationLabel(estimatedSeconds).toLowerCase()} in total, heard once only
      </p>
    </div>
  );
}
