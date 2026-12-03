/**
 * Quick-fire quiz over the mistake bank: an intro card, a timed round of 10 "Which sentence is correct?" questions
 * (the runner with a speed-bonus clock pinned above it) and a result card with the bonus.
 */
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { ArrowRight, BookOpen, Gauge, RotateCcw, Timer, Zap } from 'lucide-react';
import type { MistakeItem } from '@/content';
import { ExerciseRunner, fromMistakes, type RunnerResult } from '@/engine/exercises';
import { Mascot, Sparkles, XpGem } from '@/graphics/art';
import { Badge, Button, Card, ProgressRing, Stat, TimerPill, formatClock, useCountdown, useDocumentTitle } from '@/ui';
import { categoryLabel, pickRound, QUIZ_COUNT, quizLimit } from '../logic';
import { recordQuickFire, type QuickFireOutcome } from '../record';

export function QuickFireIntro({ available, category, retry, bestPct, onStart }: { available: number; category: string | null; retry: number; bestPct: number | null; onStart: () => void }) {
  const count = Math.min(QUIZ_COUNT, available);
  const limit = quizLimit(count);
  return (
    <Card padding="lg" className="relative overflow-hidden">
      <span aria-hidden="true" className="absolute -top-24 -right-20 size-72 rounded-full bg-skill-soft opacity-60" />
      <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <Badge tone="warn" icon={Zap}>
            Speed bonus up to 30 XP
          </Badge>
          <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Quick-fire: which one is right?</h2>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
            {count} pairs of sentences{category ? ` on ${categoryLabel(category).toLowerCase()}` : ''}. Tap the correct one. Finish in {formatClock(limit)} with 7 or more right for bonus XP.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2 text-sm font-semibold text-ink">
            <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3 ring-1 ring-line">
              <Gauge aria-hidden="true" className="size-4.5 shrink-0 text-skill" />
              {count} questions
            </li>
            <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3 ring-1 ring-line">
              <Timer aria-hidden="true" className="size-4.5 shrink-0 text-skill" />
              {formatClock(limit)} on the clock
            </li>
            <li className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3 ring-1 ring-line">
              <RotateCcw aria-hidden="true" className="size-4.5 shrink-0 text-skill" />
              {retry > 0 ? `${Math.min(3, retry)} of your slips return` : 'Fresh every round'}
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button size="lg" variant="skill" icon={Zap} onClick={onStart} disabled={count === 0} className="w-full sm:w-auto">
              Start a round
            </Button>
            {bestPct !== null ? <p className="text-sm font-semibold text-muted">Your best round: {Math.round(bestPct * 100)}%</p> : null}
          </div>
        </div>
        <div aria-hidden="true" className="relative mx-auto hidden w-40 md:block">
          <Sparkles size={34} className="absolute -top-2 -left-2 text-gold" />
          <Mascot mood="wink" size={160} animated className="h-auto w-full" />
        </div>
      </div>
    </Card>
  );
}

export interface QuickFireRunProps {
  items: readonly MistakeItem[];
  category: string | null;
  retry: ReadonlySet<string>;
  seed: string;
  onFinished: (o: QuickFireOutcome) => void;
  onExit: () => void;
  onDone: () => void;
}

export function QuickFireRun({ items, category, retry, seed, onFinished, onExit, onDone }: QuickFireRunProps) {
  useDocumentTitle('Quick-fire mistakes');
  const exercises = useMemo(() => {
    const round = pickRound(items, { seed, category, retry });
    return fromMistakes(round, { count: round.length, seed });
  }, [items, seed, category, retry]);
  const limit = quizLimit(exercises.length);
  const clock = useCountdown(limit, { autoStart: true });
  const [finished, setFinished] = useState(false);

  const finish = useCallback(
    (r: RunnerResult) => {
      clock.pause();
      setFinished(true);
      onFinished(recordQuickFire(r, { limit, category }));
    },
    [clock, limit, category, onFinished],
  );

  const strip = '3.25rem';
  return (
    <div style={{ '--c9-top-offset': finished ? '0px' : strip } as CSSProperties}>
      {finished ? null : (
        <div className="skill-grammar sticky top-0 z-30 flex h-[3.25rem] items-center justify-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur-lg">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
            <Zap aria-hidden="true" className="size-4 fill-current text-warn" />
            {clock.done ? 'Bonus time is up. Keep going!' : 'Speed bonus'}
          </span>
          {clock.done ? null : <TimerPill seconds={clock.seconds} total={limit} size="sm" label="Bonus time left" />}
        </div>
      )}
      <ExerciseRunner exercises={exercises} title="Quick-fire mistakes" skill="grammar" xpKind="grammar" xpMode="quick-fire" review={false} onFinish={finish} onExit={onExit} onDone={onDone} />
    </div>
  );
}

export function QuickFireResult({ outcome, onAgain, onBrowse }: { outcome: QuickFireOutcome; onAgain: () => void; onBrowse: () => void }) {
  const pct = outcome.total > 0 ? outcome.correct / outcome.total : 0;
  const tone = pct >= 0.8 ? 'good' : pct >= 0.5 ? 'skill' : 'warn';
  return (
    <Card padding="lg" className="relative mx-auto max-w-2xl overflow-hidden text-center">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-skill-soft to-transparent" />
      <div className="relative">
        <div className="relative mx-auto w-fit">
          {outcome.bonus > 0 ? <Sparkles size={40} className="absolute -top-2 -left-8 text-gold" /> : null}
          <Mascot mood={outcome.bonus > 0 ? 'cheer' : pct >= 0.5 ? 'happy' : 'think'} size={120} animated />
        </div>
        <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
          {outcome.bonus > 0 ? 'Lightning fast!' : pct >= 0.7 ? 'Nicely done' : 'Good practice'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-muted">
          {outcome.bonus > 0
            ? `You beat the clock and earned a ${outcome.bonus} XP speed bonus.`
            : pct >= 0.7
              ? 'Accurate work. Go a little faster next time for the speed bonus.'
              : outcome.logged > 0
                ? 'Your slips are saved and some will come back next round.'
                : 'Keep going: every round makes these automatic.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
          <ProgressRing value={pct * 100} size={108} thickness={10} tone={tone} label="Score">
            <span className="flex flex-col items-center leading-none">
              <span className="font-display text-2xl font-extrabold text-ink tabular">
                {outcome.correct}/{outcome.total}
              </span>
              <span className="mt-1 text-xs font-semibold text-muted">correct</span>
            </span>
          </ProgressRing>
          <div className="grid grid-cols-2 gap-3 text-left">
            <Stat bare icon={Timer} label="Time" value={formatClock(outcome.seconds)} tone="info" />
            <Stat bare icon={<XpGem size={20} />} label="XP earned" value={outcome.xp} tone="gold" hint={outcome.bonus > 0 ? `incl. +${outcome.bonus} bonus` : undefined} />
          </div>
        </div>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button size="lg" variant="skill" icon={Zap} onClick={onAgain} data-autofocus>
            Another round
          </Button>
          <Button size="lg" variant="outline" icon={BookOpen} onClick={onBrowse}>
            Browse the mistakes
          </Button>
          <Button size="lg" variant="ghost" iconRight={ArrowRight} to="/grammar">
            Grammar lessons
          </Button>
        </div>
      </div>
    </Card>
  );
}
