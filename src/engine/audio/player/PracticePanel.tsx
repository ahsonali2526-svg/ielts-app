/**
 * Practice mode: who is speaking now, the speaker timeline, play / pause, start again, previous and next turn,
 * and a speed switch. Errors appear inline with a way to carry on or read the transcript.
 */
import { FileText, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { Button, IconButton, Segmented, cx } from '@/ui';
import { NARRATOR } from '@/lib/speech';
import { Equaliser } from '../parts/Equaliser';
import { SpeakerAvatar } from '../parts/SpeakerAvatar';
import { SpeakerTimeline } from '../parts/SpeakerTimeline';
import { styleFor } from '../logic/speakers';
import { remainingLabel, SPEEDS, type Speed } from '../logic/timeline';
import type { ScriptPlayerModel } from './useScriptPlayer';

export interface PracticePanelProps {
  model: ScriptPlayerModel;
  className?: string;
}

const SPEED_OPTIONS = SPEEDS.map((value) => ({ value, label: `${value}x` }));

export function PracticePanel({ model, className }: PracticePanelProps) {
  const { state, turn, progress, timeline, styles, voiceLabels, estimatedSeconds, speed, error, actions, support } = model;
  const playing = state === 'playing';
  const at = turn ?? timeline[0]?.index ?? 0;
  const segment = timeline.find((s) => s.index === at);
  const speaker = styleFor(styles, segment?.speaker ?? NARRATOR);
  const turnCount = timeline.filter((s) => s.index >= 0).length;
  const position = at < 0 ? 'Introduction' : `Turn ${at + 1} of ${turnCount}`;
  const loading = support === 'checking';
  const atStart = turn === null || (timeline[0]?.index === at && progress <= (timeline[0]?.start ?? 0) + 0.001);

  return (
    <div className={cx('flex flex-col gap-5', className)}>
      <div className={cx(speaker.scope, 'flex items-center gap-3.5 rounded-2xl bg-surface-2 p-3.5 sm:p-4')}>
        <SpeakerAvatar speaker={speaker} size={48} active={playing} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-skill-ink uppercase">{playing ? 'Now speaking' : turn === null ? 'First up' : 'Paused on'}</p>
          <p className="truncate font-display text-lg font-extrabold leading-tight text-ink">{speaker.name}</p>
          {speaker.role ? <p className="line-clamp-2 text-sm leading-snug text-muted">{speaker.role}</p> : null}
          {voiceLabels[speaker.id] ? (
            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-faint">
              <Volume2 aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{voiceLabels[speaker.id]}</span>
            </p>
          ) : null}
        </div>
        <Equaliser playing={playing} bars={7} height={28} barWidth={4} gap={3} className="shrink-0" />
      </div>

      <div>
        <SpeakerTimeline timeline={timeline} styles={styles} progress={progress} current={at} onSeek={actions.seek} />
        <div className="mt-1.5 flex items-center justify-between gap-3 text-sm">
          <span className="tabular font-semibold text-ink">{position}</span>
          <span className="tabular text-muted">{state === 'ended' ? 'Finished' : remainingLabel(estimatedSeconds, progress)}</span>
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-warn/40 bg-warn-soft p-4 @lg:flex-row @lg:items-center">
          <p className="min-w-0 flex-1 text-[0.9375rem] text-warn-ink">{error.message}</p>
          <Button size="sm" variant="outline" icon={FileText} onClick={actions.openTranscript} className="shrink-0 self-start @lg:self-auto">
            Read the transcript
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-4 @xl:flex-row @xl:justify-between">
        <div className="flex items-center gap-2 @sm:gap-3">
          <IconButton label="Start again" icon={RotateCcw} variant="ghost" onClick={actions.restart} disabled={loading || atStart} />
          <IconButton label="Previous turn" icon={SkipBack} variant="soft" round onClick={() => actions.skip(-1)} disabled={loading || turn === null} />
          <button
            type="button"
            onClick={actions.toggle}
            disabled={loading}
            aria-label={playing ? 'Pause' : state === 'ended' ? 'Play again' : turn === null ? 'Play' : 'Resume'}
            className="relative grid size-16 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.32),inset_0_-3px_0_rgb(0_0_0/0.16),0_14px_26px_-12px_var(--skill)] transition-[transform,filter] duration-150 hover:brightness-[1.06] active:scale-95 disabled:opacity-55"
          >
            {playing ? <Pause aria-hidden="true" className="size-7" fill="currentColor" strokeWidth={1.5} /> : <Play aria-hidden="true" className="ml-1 size-7" fill="currentColor" strokeWidth={1.5} />}
          </button>
          <IconButton label="Next turn" icon={SkipForward} variant="soft" round onClick={() => actions.skip(1)} disabled={loading || at === timeline[timeline.length - 1]?.index} />
          <span aria-hidden="true" className="size-11" />
        </div>
        <Segmented<Speed> label="Speed" size="sm" options={SPEED_OPTIONS} value={speed} onChange={actions.setSpeed} />
      </div>
    </div>
  );
}
