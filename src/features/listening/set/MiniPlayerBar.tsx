/**
 * Phones: once the player scrolls out of view, this slim bar sticks under the top bar so the recording stays in
 * reach: where it is (turn 5 of 13), and in practice mode pause and replay-this-turn.
 */
import { AnimatePresence, motion } from 'motion/react';
import { AudioLines, ChevronUp, CircleCheck, FileText, Hourglass, Pause, RotateCcw } from 'lucide-react';
import { IconButton, ProgressBar, cx, useReducedMotion } from '@/ui';
import type { SetMode } from '../logic/run';

export interface MiniPlayerBarProps {
  show: boolean;
  reading: boolean;
  readingLeft: number;
  turn: number | null;
  turns: number;
  mode: SetMode;
  ended: boolean;
  transcript: boolean;
  onPause: () => void;
  onReplay: () => void;
  onShowPlayer: () => void;
  className?: string;
}

export function MiniPlayerBar({ show, reading, readingLeft, turn, turns, mode, ended, transcript, onPause, onReplay, onShowPlayer, className }: MiniPlayerBarProps) {
  const reduce = useReducedMotion();
  const practice = mode === 'practice';
  const playing = !reading && !ended && !transcript && turn !== null;
  const Icon = reading ? Hourglass : ended ? CircleCheck : transcript ? FileText : AudioLines;
  const title = reading
    ? `Reading time: ${readingLeft}s`
    : ended
      ? 'Recording finished'
      : transcript
        ? 'Reading the transcript'
        : turn === null
          ? 'Recording'
          : turn < 0
            ? 'Introduction'
            : `Turn ${turn + 1} of ${turns}`;
  const note = reading ? 'The recording starts after this' : practice ? 'Practice mode' : 'Exam mode: plays once';
  const progress = turn === null ? 0 : ((Math.max(turn, -1) + 1) / Math.max(1, turns)) * 100;

  return (
    <div className={cx('sticky z-30 -mx-4 px-4 sm:-mx-6 sm:px-6', className)}>
      <AnimatePresence initial={false}>
        {show ? (
          <motion.div
            key="bar"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-4 top-2 sm:inset-x-6"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface/95 py-2 pl-2.5 pr-1.5 shadow-raised backdrop-blur-md">
              <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl', ended ? 'bg-good-soft text-good-ink' : 'bg-skill-soft text-skill-ink')}>
                <Icon aria-hidden="true" className={cx('size-[1.125rem]', playing && 'animate-pulse')} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-ink">{title}</p>
                {playing ? <ProgressBar value={progress} size="sm" aria-label="Position in the recording" className="mt-1" /> : <p className="truncate text-xs text-muted">{note}</p>}
              </div>
              {practice && playing ? (
                <>
                  <IconButton label="Replay this turn" icon={RotateCcw} variant="ghost" onClick={onReplay} />
                  <IconButton label="Pause" icon={Pause} variant="ghost" onClick={onPause} />
                </>
              ) : null}
              <IconButton label="Back to the player" icon={ChevronUp} variant="soft" onClick={onShowPlayer} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
