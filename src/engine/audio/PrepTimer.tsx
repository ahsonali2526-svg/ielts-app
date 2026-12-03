/**
 * PrepTimer: the Part 2 preparation minute. A countdown ring beside a notes pad that nudges towards keywords
 * (docs/research/speaking.md 6.2). Soft ticks mark the last five seconds; `onDone(notes)` fires when time is up
 * or the learner says they are ready.
 *
 *   <PrepTimer seconds={60} onDone={(notes) => startTalking(notes)} />
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Lightbulb, Play } from 'lucide-react';
import { Button, Card, ProgressRing, Textarea, cx, formatClock, useCountdown } from '@/ui';
import { play } from '@/lib/sound';
import { useLatestRef } from './hooks';
import { notesAdvice } from './logic/timing';

export interface PrepTimerProps {
  /** Preparation time. The test gives exactly 60. */
  seconds: number;
  /** Time is up, or the learner pressed "I am ready". Receives the notes. */
  onDone: (notes: string) => void;
  /** Start counting on mount (default true: the card has just been shown). */
  autoStart?: boolean;
  defaultNotes?: string;
  onNotesChange?: (notes: string) => void;
  /** Shown above the notes, e.g. the cue card. */
  children?: ReactNode;
  className?: string;
}

export function PrepTimer({ seconds, onDone, autoStart = true, defaultNotes = '', onNotesChange, children, className }: PrepTimerProps) {
  const [notes, setNotes] = useState(defaultNotes);
  const [finished, setFinished] = useState(false);
  const notesRef = useLatestRef(notes);
  const onDoneRef = useLatestRef(onDone);
  const doneOnce = useRef(false);
  const total = Number.isFinite(seconds) && seconds > 0 ? seconds : 60;
  const finish = () => {
    if (doneOnce.current) return;
    doneOnce.current = true;
    setFinished(true);
    play('tap');
    onDoneRef.current(notesRef.current);
  };
  const timer = useCountdown(total, { autoStart, onDone: finish });
  const finishEarly = () => {
    // Stop the clock too, or the last-five-second ticks would sound while the learner is already talking.
    timer.pause();
    finish();
  };
  const advice = notesAdvice(notes);

  // Gentle ticks for the last five seconds, so eyes can stay on the notes.
  useEffect(() => {
    if (timer.running && !doneOnce.current && timer.seconds > 0 && timer.seconds <= 5) play('tick');
  }, [timer.running, timer.seconds]);

  const left = finished ? 0 : timer.seconds;
  const late = left <= 10 && !finished;
  return (
    <Card className={cx('grid gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:items-center', className)}>
      <div className="flex flex-col items-center gap-4">
        <ProgressRing value={left} max={total} size={168} thickness={12} tone={late ? 'warn' : 'skill'} label="Preparation time left">
          <span className="flex flex-col items-center">
            <span className="tabular font-display text-4xl font-extrabold tracking-tight text-ink">{formatClock(left)}</span>
            <span className="mt-1 text-xs font-semibold text-muted">{finished ? 'Time to speak' : 'to prepare'}</span>
          </span>
        </ProgressRing>
        {finished ? null : timer.running ? (
          <Button variant="soft" iconRight={ArrowRight} onClick={finishEarly}>
            I am ready
          </Button>
        ) : (
          <Button variant="skill" icon={Play} onClick={timer.start}>
            Start the minute
          </Button>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        {children}
        <Textarea
          label="Your notes"
          hint="Keywords only: who, where, what happened, how you felt."
          rows={6}
          autoGrow
          maxRows={12}
          value={notes}
          onValueChange={(text) => {
            setNotes(text);
            onNotesChange?.(text);
          }}
          placeholder={'e.g.\nMs Patel, maths\nmade it fun, puzzles\nconfidence, exam\nstill use her tricks'}
        />
        <div className="flex min-h-6 flex-wrap items-center justify-between gap-2 text-sm">
          {advice.tip ? (
            <p role="status" className="flex items-center gap-1.5 font-medium text-warn-ink">
              <Lightbulb aria-hidden="true" className="size-4 shrink-0" />
              {advice.tip}
            </p>
          ) : (
            <p className="text-faint">{advice.words > 0 ? 'Short keyword lines work best.' : 'About ten keywords is plenty for a minute.'}</p>
          )}
          <span className="tabular ml-auto text-faint">
            {advice.words} {advice.words === 1 ? 'word' : 'words'}
          </span>
        </div>
      </div>
    </Card>
  );
}
