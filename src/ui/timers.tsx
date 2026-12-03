import { useCallback, useEffect, useRef, useState, type HTMLAttributes } from 'react';
import { Clock } from 'lucide-react';
import { cx } from '@/lib/cx';
import { fraction, renderIcon, useLatest, type IconProp } from './internal';

/** `75` -> "1:15", `3725` -> "1:02:05". Negative and invalid values show as "0:00". */
export function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  return `${minutes}:${ss}`;
}

/** "1 minute 5 seconds", for screen readers. */
export function spokenClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const part = (n: number, unit: string) => (n > 0 ? `${n} ${unit}${n === 1 ? '' : 's'}` : '');
  return [part(hours, 'hour'), part(minutes, 'minute'), hours === 0 ? part(seconds, 'second') : ''].filter(Boolean).join(' ') || '0 seconds';
}

/* How often the display is refreshed. The time itself comes from the clock, not from counting ticks. */
const TICK_MS = 250;

function useTicker(running: boolean, sync: () => void) {
  useEffect(() => {
    if (!running) return undefined;
    const handle = setInterval(sync, TICK_MS);
    // Background tabs throttle timers; catch up the moment the tab is visible again.
    const onVisible = () => sync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(handle);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [running, sync]);
}

/* ------------------------------------------------------------------ useCountdown */

export interface CountdownOptions {
  /** Start counting on mount. Default false. */
  autoStart?: boolean;
  /** Called once when the countdown reaches zero. */
  onDone?: () => void;
}

export interface Countdown {
  /** Whole seconds left (rounded up, so it shows 0 only when time is really up). */
  seconds: number;
  running: boolean;
  /** True once the countdown has reached zero. */
  done: boolean;
  start: () => void;
  pause: () => void;
  /** Back to the full time (or to `nextTotalSeconds`), stopped. */
  reset: (nextTotalSeconds?: number) => void;
  /** Add (or with a negative number, remove) time. */
  add: (seconds: number) => void;
}

/**
 * Countdown timer. It stores the moment it will end and reads the clock on every tick, so it stays exact when the
 * browser throttles timers in a background tab or the device sleeps.
 */
/** Seconds -> ms, treating missing, negative or invalid input (NaN from a bad lookup) as zero. */
function toMs(seconds: number | undefined): number {
  return seconds !== undefined && Number.isFinite(seconds) ? Math.max(0, seconds) * 1000 : 0;
}

export function useCountdown(totalSeconds: number, options: CountdownOptions = {}): Countdown {
  const { autoStart = false } = options;
  const totalMs = toMs(totalSeconds);
  const [seconds, setSeconds] = useState(() => Math.ceil(totalMs / 1000));
  const [running, setRunning] = useState(() => autoStart && totalMs > 0);
  const remaining = useRef(totalMs); // ms left while paused
  const endAt = useRef<number | null>(null); // wall-clock end while running
  const fired = useRef(false);
  const onDone = useLatest(options.onDone);

  const sync = useCallback(() => {
    if (endAt.current === null) return;
    const left = Math.max(0, endAt.current - Date.now());
    remaining.current = left;
    setSeconds(Math.ceil(left / 1000));
    if (left <= 0) {
      endAt.current = null;
      setRunning(false);
      if (!fired.current) {
        fired.current = true;
        onDone.current?.();
      }
    }
  }, [onDone]);

  // Entering the running state (including autoStart) fixes the end time.
  useEffect(() => {
    if (running && endAt.current === null && remaining.current > 0) endAt.current = Date.now() + remaining.current;
  }, [running]);
  useTicker(running, sync);

  const start = useCallback(() => {
    if (endAt.current !== null || remaining.current <= 0) return;
    endAt.current = Date.now() + remaining.current;
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (endAt.current === null) return;
    remaining.current = Math.max(0, endAt.current - Date.now());
    endAt.current = null;
    setSeconds(Math.ceil(remaining.current / 1000));
    setRunning(false);
  }, []);

  const reset = useCallback(
    (nextTotalSeconds?: number) => {
      const next = nextTotalSeconds === undefined ? totalMs : toMs(nextTotalSeconds);
      endAt.current = null;
      remaining.current = next;
      fired.current = false;
      setSeconds(Math.ceil(next / 1000));
      setRunning(false);
    },
    [totalMs],
  );

  const add = useCallback(
    (extraSeconds: number) => {
      if (!Number.isFinite(extraSeconds)) return;
      const delta = extraSeconds * 1000;
      if (endAt.current !== null) {
        endAt.current += delta;
        sync();
      } else {
        remaining.current = Math.max(0, remaining.current + delta);
        setSeconds(Math.ceil(remaining.current / 1000));
      }
      if (remaining.current > 0) fired.current = false;
    },
    [sync],
  );

  // A new total (a different test section, say) restarts the countdown from the new length.
  const lastTotal = useRef(totalMs);
  useEffect(() => {
    if (lastTotal.current === totalMs) return;
    lastTotal.current = totalMs;
    endAt.current = null;
    remaining.current = totalMs;
    fired.current = false;
    setSeconds(Math.ceil(totalMs / 1000));
    if (autoStart && totalMs > 0) {
      endAt.current = Date.now() + totalMs;
      setRunning(true);
    } else {
      setRunning(false);
    }
  }, [totalMs, autoStart]);

  return { seconds, running, done: seconds <= 0, start, pause, reset, add };
}

/* ------------------------------------------------------------------ useStopwatch */

export interface StopwatchOptions {
  autoStart?: boolean;
  /** Resume from this many seconds (e.g. a saved in-progress attempt). */
  initialSeconds?: number;
}

export interface Stopwatch {
  /** Whole seconds elapsed. */
  seconds: number;
  running: boolean;
  start: () => void;
  pause: () => void;
  /** Back to zero (or to `toSeconds`), stopped. */
  reset: (toSeconds?: number) => void;
}

/** Count-up timer with the same clock-based accuracy as `useCountdown`. */
export function useStopwatch(options: StopwatchOptions = {}): Stopwatch {
  const { autoStart = false, initialSeconds = 0 } = options;
  const [seconds, setSeconds] = useState(() => Math.floor(toMs(initialSeconds) / 1000));
  const [running, setRunning] = useState(autoStart);
  const banked = useRef(toMs(initialSeconds)); // ms from earlier runs
  const startedAt = useRef<number | null>(null);

  const sync = useCallback(() => {
    if (startedAt.current === null) return;
    setSeconds(Math.floor((banked.current + Date.now() - startedAt.current) / 1000));
  }, []);

  useEffect(() => {
    if (running && startedAt.current === null) startedAt.current = Date.now();
  }, [running]);
  useTicker(running, sync);

  const start = useCallback(() => {
    if (startedAt.current !== null) return;
    startedAt.current = Date.now();
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (startedAt.current === null) return;
    banked.current += Date.now() - startedAt.current;
    startedAt.current = null;
    setSeconds(Math.floor(banked.current / 1000));
    setRunning(false);
  }, []);

  const reset = useCallback((toSeconds = 0) => {
    banked.current = toMs(toSeconds);
    startedAt.current = null;
    setSeconds(Math.floor(banked.current / 1000));
    setRunning(false);
  }, []);

  return { seconds, running, start, pause, reset };
}

/* ------------------------------------------------------------------ TimerPill */

export type TimerLevel = 'ok' | 'warn' | 'bad';

/** Colour level for a countdown: `warn` at or below `warnAt` seconds, `bad` in the final stretch. */
export function timerLevel(seconds: number, warnAt: number): TimerLevel {
  if (!(warnAt > 0) || !Number.isFinite(seconds) || seconds > warnAt) return 'ok';
  const dangerAt = Math.min(warnAt, Math.max(10, Math.round(warnAt / 5)));
  return seconds <= dangerAt ? 'bad' : 'warn';
}

export interface TimerPillProps extends HTMLAttributes<HTMLDivElement> {
  /** Seconds to show (time left for a countdown, time spent for a stopwatch). */
  seconds: number;
  /** Full length of the countdown: adds a small ring that empties as time runs out. */
  total?: number;
  /** Turn amber at or below this many seconds, then red for the last fifth (at least 10s). Default: a fifth of `total` (max 5 min), or never. */
  warnAt?: number;
  /** Screen-reader prefix. Default "Time left" (or "Time" without `total` and `warnAt`). */
  label?: string;
  icon?: IconProp;
  size?: 'sm' | 'md';
}

const LEVELS: Record<TimerLevel, string> = {
  ok: 'border-line bg-surface text-ink',
  warn: 'border-warn/50 bg-warn-soft text-warn-ink',
  bad: 'border-bad/50 bg-bad-soft text-bad-ink',
};

/** mm:ss in a pill, with steady-width digits. Colour is backed by the changing number, never used alone. */
export function TimerPill({ seconds, total, warnAt, label, icon, size = 'md', className, ...rest }: TimerPillProps) {
  const threshold = warnAt ?? (total !== undefined ? Math.min(300, Math.round(total / 5)) : 0);
  const level = timerLevel(seconds, threshold);
  const countdown = total !== undefined || warnAt !== undefined;
  const share = total !== undefined ? fraction(seconds, total) : 0;
  const ring = 2 * Math.PI * 8;
  return (
    <div
      {...rest}
      role="timer"
      aria-label={`${label ?? (countdown ? 'Time left' : 'Time')}: ${spokenClock(seconds)}`}
      data-level={level}
      className={cx(
        'tabular inline-flex shrink-0 select-none items-center rounded-full border font-display [word-spacing:0.06em] font-extrabold shadow-card transition-colors duration-300',
        size === 'sm' ? 'h-8 gap-1.5 pl-2 pr-3 text-sm' : 'h-10 gap-2 pl-2.5 pr-4 text-base',
        LEVELS[level],
        className,
      )}
    >
      {icon ? (
        <span className="inline-flex [&>svg]:size-[1.125rem]">{renderIcon(icon)}</span>
      ) : total !== undefined ? (
        <svg aria-hidden="true" viewBox="0 0 20 20" className={cx('-rotate-90', size === 'sm' ? 'size-[1.125rem]' : 'size-5', level === 'ok' && 'text-skill', level === 'bad' && 'animate-pulse')}>
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.2" />
          <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - share)} className="transition-[stroke-dashoffset] duration-500 ease-linear" />
        </svg>
      ) : (
        <Clock aria-hidden="true" className={cx(size === 'sm' ? 'size-4' : 'size-[1.125rem]', level === 'ok' && 'text-skill', level === 'bad' && 'animate-pulse')} strokeWidth={2.5} />
      )}
      <span aria-hidden="true">{formatClock(seconds)}</span>
    </div>
  );
}
