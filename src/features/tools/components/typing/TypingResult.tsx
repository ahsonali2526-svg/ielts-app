import { motion } from 'motion/react';
import { RotateCcw, Shuffle, Trophy } from 'lucide-react';
import { Mascot, Sparkles, type MascotMood } from '@/graphics/art';
import { Button, Card, Stat, cx, useReducedMotion } from '@/ui';
import { COMFORTABLE_WPM, speedAdvice, type SpeedLevel, type TypingStats } from '../../logic/typing';
import type { TypingRecord } from '../../logic/typingRecord';

const MOOD: Record<SpeedLevel, MascotMood> = { slow: 'think', steady: 'happy', comfortable: 'cheer', fast: 'proud' };
const SCALE_MAX = 60;
const ZONES: readonly { from: number; to: number; label: string; tone: string }[] = [
  { from: 0, to: 15, label: 'Slow', tone: 'bg-bad/70' },
  { from: 15, to: COMFORTABLE_WPM, label: 'Steady', tone: 'bg-warn/70' },
  { from: COMFORTABLE_WPM, to: 40, label: 'Comfortable', tone: 'bg-good/70' },
  { from: 40, to: SCALE_MAX, label: 'Fast', tone: 'bg-gold/80' },
];

export interface TypingResultProps {
  stats: TypingStats;
  best: TypingRecord | null;
  isBest: boolean;
  onAgain: () => void;
  onAnother: () => void;
}

/** Words a minute on a coloured speed scale, accuracy, the 250-word maths and what to do next. */
export function TypingResult({ stats, best, isBest, onAgain, onAnother }: TypingResultProps) {
  const reduce = useReducedMotion();
  const advice = speedAdvice(stats.wpm);
  const marker = Math.min(100, (stats.wpm / SCALE_MAX) * 100);

  return (
    <Card padding="lg" className="relative flex flex-col gap-6 overflow-hidden">
      {isBest && stats.wpm > 0 ? <Sparkles className="pointer-events-none absolute top-4 right-4" size={40} /> : null}
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <Mascot mood={MOOD[advice.level]} size={120} animated className="shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">Your speed</p>
          <motion.p initial={reduce ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }} className="font-display text-6xl font-extrabold tabular tracking-tight text-skill-ink">
            {stats.wpm}
            <span className="ml-2 font-sans text-lg font-semibold tracking-normal text-muted">words a minute</span>
          </motion.p>
          <p className="mt-1 font-display text-lg font-extrabold text-ink">{advice.title}</p>
          {isBest && stats.wpm > 0 ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-gold">
              <Trophy aria-hidden="true" className="size-4" /> Your best so far
            </p>
          ) : best ? (
            <p className="mt-1 text-sm text-muted">Your best: {best.wpm} words a minute</p>
          ) : null}
        </div>
      </div>

      <div aria-hidden="true">
        <div className="relative flex h-4 overflow-hidden rounded-full">
          {ZONES.map((z) => (
            <span key={z.label} className={z.tone} style={{ width: `${((z.to - z.from) / SCALE_MAX) * 100}%` }} />
          ))}
        </div>
        <div className="relative h-6">
          <motion.span
            initial={reduce ? false : { left: '0%' }}
            animate={{ left: `${marker}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute top-0 -translate-x-1/2 border-x-[7px] border-b-[9px] border-x-transparent border-b-ink"
          />
        </div>
        <div className="flex text-xs font-semibold text-muted">
          {ZONES.map((z) => (
            <span key={z.label} className="text-center" style={{ width: `${((z.to - z.from) / SCALE_MAX) * 100}%` }}>
              {z.label}
            </span>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Accuracy" value={Math.round(stats.accuracy * 100)} unit="%" tone={stats.accuracy >= 0.95 ? 'good' : 'warn'} />
        <Stat label="Words right" value={stats.correctWords} unit={`of ${stats.typedWords}`} />
        <Stat className="col-span-2 sm:col-span-1" label="250 words take" value={advice.minutesFor250 ?? '–'} unit={advice.minutesFor250 === null ? undefined : 'min'} />
      </dl>

      <p className={cx('rounded-2xl px-4 py-3 text-pretty text-[0.9375rem] leading-relaxed', advice.level === 'slow' ? 'bg-warn-soft text-warn-ink' : 'bg-skill-soft text-ink')}>
        {advice.body}
        {stats.accuracy < 0.92 ? ' Slow down a touch: there is no spell-check in the test, so accuracy matters more than speed.' : ''}
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button icon={RotateCcw} onClick={onAgain}>
          Try again
        </Button>
        <Button variant="outline" icon={Shuffle} onClick={onAnother}>
          Another paragraph
        </Button>
      </div>
    </Card>
  );
}
