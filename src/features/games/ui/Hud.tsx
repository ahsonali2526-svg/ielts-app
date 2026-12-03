/** The heads-up bar every game shares: quit, score with a "+120" pop, combo chip, and slots for a timer or lives. */
import { AnimatePresence, motion } from 'motion/react';
import { Heart, X, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx, IconButton, useReducedMotion } from '@/ui';
import { comboMultiplier, type ScoreState } from '../logic/score';

export interface GameHudProps {
  score: ScoreState;
  onQuit: () => void;
  /** Timer, lives or a round counter. */
  children?: ReactNode;
  /** Progress line under the bar (0..1), e.g. rounds done. */
  progress?: number;
}

export function GameHud({ score, onQuit, children, progress }: GameHudProps) {
  const reduce = useReducedMotion();
  const mult = comboMultiplier(score.combo);
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-4 border-b border-line/60 bg-bg/85 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 backdrop-blur-md sm:mx-0 sm:rounded-b-3xl sm:border-x">
      <div className="flex items-center gap-2 sm:gap-3">
        <IconButton label="Quit game" icon={X} variant="ghost" onClick={onQuit} />
        <div className="relative flex min-w-0 items-baseline gap-1.5" aria-live="polite">
          <span className="font-display text-2xl font-extrabold tabular text-ink sm:text-3xl">{score.score.toLocaleString('en-GB')}</span>
          <span className="text-xs font-semibold text-muted">pts</span>
          <AnimatePresence>
            {score.lastGain !== 0 ? (
              <motion.span
                key={score.tick}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.8 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, y: -14, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className={cx(
                  'pointer-events-none absolute -top-1 left-full ml-1 font-display text-sm font-extrabold tabular whitespace-nowrap',
                  score.lastGain > 0 ? 'text-good-ink' : 'text-bad-ink',
                )}
                aria-hidden="true"
              >
                {score.lastGain > 0 ? `+${score.lastGain}` : score.lastGain}
              </motion.span>
            ) : null}
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {mult > 1 ? (
            <motion.span
              key={mult}
              initial={reduce ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="inline-flex items-center gap-1 rounded-full bg-linear-to-br from-skill-from to-skill-to px-2.5 py-1 text-xs font-extrabold text-white shadow-glow"
            >
              <Zap className="size-3.5" aria-hidden="true" />x{mult}
              <span className="sr-only"> combo, {score.combo} in a row</span>
            </motion.span>
          ) : null}
        </AnimatePresence>
        <div className="ml-auto flex items-center gap-2">{children}</div>
      </div>
      {progress !== undefined ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
          <div className="h-full rounded-full bg-linear-to-r from-skill-from to-skill-to transition-[width] duration-300" style={{ width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

/** Hearts for games with lives. */
export function Lives({ left, max }: { left: number; max: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${left} of ${max} lives left`}>
      {Array.from({ length: max }, (_, i) => (
        <Heart
          key={i}
          aria-hidden="true"
          className={cx('size-5 transition-all duration-300', i < left ? 'fill-bad text-bad' : 'scale-75 text-faint')}
        />
      ))}
    </span>
  );
}

/** "3 / 8" pill. */
export function RoundPill({ current, total }: { current: number; total: number }) {
  return (
    <span className="rounded-full bg-surface-2 px-3 py-1.5 text-sm font-bold tabular text-muted">
      <span className="text-ink">{Math.min(current, total)}</span> / {total}
    </span>
  );
}
