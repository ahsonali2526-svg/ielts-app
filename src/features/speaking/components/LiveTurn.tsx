/**
 * The learner's turn while it runs: the turn ring (SpeakingTurnTimer driven by the recorder's clock), a microphone
 * level halo, the live transcript where the browser can transcribe, a kind note when recording fell back to timing,
 * and one obvious "I have finished" button. Works the same for recorded and practised-aloud answers.
 */
import { ArrowRight, Hourglass, Mic, MicOff, Square } from 'lucide-react';
import { SpeakingTurnTimer } from '@/engine/audio';
import { Badge, Button, cx } from '@/ui';
import type { AnswerRecorder } from '../hooks/useAnswerRecorder';
import '../speaking.css';

export interface LiveTurnProps {
  rec: AnswerRecorder;
  minSeconds: number;
  maxSeconds: number;
  onFinish: () => void;
  finishLabel?: string;
  size?: number;
  className?: string;
}

export function LiveTurn({ rec, minSeconds, maxSeconds, onFinish, finishLabel = 'I have finished', size = 200, className }: LiveTurnProps) {
  const recording = rec.status === 'recording';
  const starting = rec.status === 'starting';
  const busy = rec.status === 'stopping';
  return (
    <div className={cx('flex flex-col items-center gap-4', className)}>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {starting ? (
          <Badge tone="info" icon={Hourglass}>Opening the microphone…</Badge>
        ) : recording ? (
          <Badge tone="bad" dot>Recording</Badge>
        ) : (
          <Badge tone="neutral" icon={MicOff}>Practising aloud, not recording</Badge>
        )}
      </div>
      <div ref={rec.meterRef} className="c9-sp-level rounded-full">
        <SpeakingTurnTimer minSeconds={minSeconds} maxSeconds={maxSeconds} seconds={rec.seconds} size={size} />
      </div>
      {rec.live ? (
        <p aria-live="polite" className="max-w-xl rounded-2xl bg-surface-2 px-4 py-3 text-center text-[0.9375rem] leading-relaxed text-muted">
          <Mic aria-hidden="true" className="mr-1.5 inline size-4 text-skill" />
          {rec.live}
        </p>
      ) : null}
      {rec.problem ? <p className="max-w-md text-center text-sm text-muted">{rec.problem}</p> : null}
      <Button variant="primary" size="lg" icon={recording ? Square : undefined} iconRight={recording ? undefined : ArrowRight} loading={busy} onClick={onFinish}>
        {finishLabel}
      </Button>
    </div>
  );
}
