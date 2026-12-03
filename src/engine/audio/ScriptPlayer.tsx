/**
 * ScriptPlayer: the listening-test player. Reads a listening set's script aloud with a different voice for each
 * speaker (gender first, then accent; the learner's accent and speed settings apply), in two modes:
 *
 *   exam      a "Start recording" gate (browsers only allow speech after a tap), then one uninterrupted play
 *   practice  play / pause, start again, previous / next turn, 0.8x / 1x / 1.2x and a speaker timeline
 *
 * Where the browser cannot speak (or has no English voice) it explains kindly and offers the transcript instead,
 * so the activity still works. Speech stops on unmount and on a route change.
 *
 *   <ScriptPlayer scenario={set.scenario} speakers={set.speakers} script={set.script} mode="exam" onEnded={finish} />
 */
import { useImperativeHandle, type Ref } from 'react';
import { Headphones, Lock, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, IconButton, cx } from '@/ui';
import { TranscriptView } from './TranscriptView';
import { SoundCheck } from './parts/SoundCheck';
import { ExamPanel } from './player/ExamPanel';
import { PlayerFallback } from './player/PlayerFallback';
import { PracticePanel } from './player/PracticePanel';
import { useScriptPlayer, type FallbackReason, type PlayerMode, type ScriptPlayerModel } from './player/useScriptPlayer';
import { durationLabel } from './logic/timeline';
import type { ScriptSpeaker } from './logic/speakers';

/** Imperative controls, e.g. for a transcript's "Play from here" (call them from a click). */
export interface ScriptPlayerHandle {
  playFrom: (turnIndex: number) => void;
  pause: () => void;
  stop: () => void;
}

export interface ScriptPlayerProps {
  /** The narrator's introduction ("You will hear ..."), read before the first turn. */
  scenario?: string | null;
  speakers: readonly ScriptSpeaker[];
  script: readonly { speaker: string; text: string }[];
  mode: PlayerMode;
  /** The recording finished (or, without speech, the learner finished reading the transcript in exam mode). */
  onEnded?: () => void;
  /** A new turn started: its index, or -1 for the introduction. */
  onTurn?: (index: number) => void;
  /** The learner chose the transcript because audio could not play. */
  onFallback?: (reason: FallbackReason) => void;
  /** Start without the gate (only when this mounts straight after a tap). */
  autoStart?: boolean;
  /** Heading inside the card. Default "Recording". */
  title?: string;
  className?: string;
  ref?: Ref<ScriptPlayerHandle>;
}

export function ScriptPlayer({ title = 'Recording', className, ref, ...options }: ScriptPlayerProps) {
  const model = useScriptPlayer(options);
  useImperativeHandle(ref, () => ({ playFrom: model.actions.playFrom, pause: model.actions.pause, stop: model.actions.stop }), [model.actions]);
  return <ScriptPlayerView model={model} title={title} scenario={options.scenario} speakers={options.speakers} script={options.script} className={className} />;
}

export interface ScriptPlayerViewProps {
  model: ScriptPlayerModel;
  title?: string;
  scenario?: string | null;
  speakers: readonly ScriptSpeaker[];
  script: readonly { speaker: string; text: string }[];
  className?: string;
}

/** The player's look for a given model (the gallery draws every state with it). */
export function ScriptPlayerView({ model, title = 'Recording', scenario, speakers, script, className }: ScriptPlayerViewProps) {
  const { mode, support, transcriptOpen, actions, estimatedSeconds, turn } = model;
  const exam = mode === 'exam';
  const fallback = support === 'unsupported' || support === 'no-voice' ? support : null;
  const turns = script.length;
  // Practice keeps a sound check in the header; exam mode offers it at the gate only (never mid-recording).
  const showSoundCheck = !exam && !fallback && !transcriptOpen && turns > 0;

  return (
    <Card padding="none" className={cx('@container overflow-hidden', className)}>
      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
            <Headphones aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 title={title} className="line-clamp-2 break-words font-display text-base font-extrabold leading-snug tracking-tight text-ink sm:text-lg">
              {title}
            </h2>
            <p className="truncate text-xs font-medium text-muted sm:text-sm">
              {turns} {turns === 1 ? 'turn' : 'turns'} ·{' '}
              {durationLabel(estimatedSeconds)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {exam ? (
            <Badge tone="neutral" icon={Lock}>
              Exam mode
            </Badge>
          ) : (
            <Badge tone="skill" className={showSoundCheck ? 'hidden @xl:inline-flex' : undefined}>
              Practice
            </Badge>
          )}
          {showSoundCheck ? <SoundCheck size="sm" variant="soft" compact iconOnlyWhenNarrow /> : null}
        </div>
      </header>

      <div className="p-5 sm:p-6">
        {script.length === 0 && !scenario?.trim() ? (
          <EmptyState compact title="No recording here yet" body="This listening set does not have a script to play." />
        ) : transcriptOpen ? (
          <TranscriptFallback model={model} scenario={scenario} speakers={speakers} script={script} activeTurn={turn} />
        ) : fallback ? (
          <PlayerFallback reason={fallback} onReadTranscript={actions.openTranscript} onTryAnyway={actions.tryAnyway} />
        ) : exam ? (
          <ExamPanel model={model} />
        ) : (
          <PracticePanel model={model} />
        )}
      </div>
    </Card>
  );
}

function TranscriptFallback({ model, scenario, speakers, script, activeTurn }: ScriptPlayerViewProps & { activeTurn: number | null }) {
  const { mode, support, actions, readingDone } = model;
  const canReturn = support === 'ready';
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">Transcript</h3>
          <p className="text-sm text-muted">Read it at your own pace and answer the questions as you go.</p>
        </div>
        {canReturn ? <IconButton label="Back to the audio" icon={X} variant="ghost" onClick={actions.closeTranscript} /> : null}
      </div>
      <div className="relative">
        <div tabIndex={0} role="group" aria-label="Scrollable transcript" className="max-h-[32rem] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-3 pb-8 sm:p-4 sm:pb-8">
          <TranscriptView scenario={scenario} speakers={speakers} script={script} activeTurn={canReturn ? activeTurn : null} />
        </div>
        {/* A soft fade says "there is more below"; the bottom padding keeps the last line clear of it. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-px bottom-px h-8 rounded-b-2xl bg-linear-to-t from-surface to-transparent" />
      </div>
      {mode === 'exam' ? (
        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row">
          <p className="text-sm text-muted">{readingDone ? 'Done. Check your answers and finish when you are ready.' : 'Finished reading? Let us know and check your answers.'}</p>
          <Button size="sm" variant={readingDone ? 'soft' : 'skill'} disabled={readingDone} onClick={actions.finishReading}>
            {readingDone ? 'Marked as read' : 'I have finished reading'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
