/**
 * SpeakingTurnTimer: a ring that counts a speaking turn up to `maxSeconds`, with the target zone (from
 * `minSeconds` to the end) marked on the track, so "keep going to one minute, stop by two" is visible at a glance.
 *
 *   <SpeakingTurnTimer minSeconds={60} maxSeconds={120} />                // its own stopwatch with controls
 *   <SpeakingTurnTimer minSeconds={60} maxSeconds={120} seconds={t} />    // driven by a recorder
 */
import { useEffect, useId, useRef } from 'react';
import { CircleCheck, Hourglass, Pause, Play, RotateCcw, TimerOff } from 'lucide-react';
import { Button, cx, formatClock, useStopwatch } from '@/ui';
import { arcPath, polar } from '@/graphics/charts';
import { ringGeometry, turnZone, zoneLabel, zoneMessage, type TurnZone } from './logic/timing';

export interface SpeakingTurnTimerProps {
  minSeconds: number;
  maxSeconds: number;
  /** Drive the timer from outside (a recorder's clock). Without it the timer keeps its own time and shows controls. */
  seconds?: number;
  /** Uncontrolled only: start counting on mount. */
  autoStart?: boolean;
  /** Fired once when the count reaches `maxSeconds` (uncontrolled timers also stop there). */
  onMax?: () => void;
  /** Diameter in px. Default 200. */
  size?: number;
  /** Hide the line of advice under the ring. */
  hideMessage?: boolean;
  className?: string;
}

const ZONE_ICON: Record<TurnZone, typeof Hourglass> = { 'warm-up': Hourglass, 'in-zone': CircleCheck, over: TimerOff };
const ZONE_TEXT: Record<TurnZone, string> = { 'warm-up': 'text-muted', 'in-zone': 'text-good-ink', over: 'text-warn-ink' };

export function SpeakingTurnTimer({ minSeconds, maxSeconds, seconds, autoStart = false, onMax, size = 200, hideMessage = false, className }: SpeakingTurnTimerProps) {
  const controlled = seconds !== undefined;
  const watch = useStopwatch({ autoStart: !controlled && autoStart });
  const value = controlled ? seconds : watch.seconds;
  const max = Number.isFinite(maxSeconds) && maxSeconds > 0 ? maxSeconds : 120;
  const firedMax = useRef(false);
  const { pause } = watch;

  useEffect(() => {
    if (value >= max && !firedMax.current) {
      firedMax.current = true;
      if (!controlled) pause();
      onMax?.();
    }
    if (value < max) firedMax.current = false;
  }, [value, max, controlled, pause, onMax]);

  return (
    <div className={cx('flex flex-col items-center gap-3', className)}>
      <TurnRing seconds={value} minSeconds={minSeconds} maxSeconds={max} size={size} />
      {!hideMessage ? <p className="max-w-xs text-center text-sm text-muted">{zoneMessage(value, minSeconds, max)}</p> : null}
      {!controlled ? (
        <div className="flex items-center gap-2.5">
          <Button size="sm" variant={watch.running ? 'soft' : 'skill'} icon={watch.running ? Pause : Play} onClick={watch.running ? watch.pause : watch.start} disabled={value >= max}>
            {watch.running ? 'Pause' : value > 0 ? 'Resume' : 'Start'}
          </Button>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => watch.reset(0)} disabled={value === 0}>
            Reset
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export interface TurnRingProps {
  seconds: number;
  minSeconds: number;
  maxSeconds: number;
  size?: number;
  className?: string;
}

/** The ring on its own (also used inside VoiceRecorder's practice mode). */
export function TurnRing({ seconds, minSeconds, maxSeconds, size = 200, className }: TurnRingProps) {
  const uid = `c9t${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = Math.max(8, Math.round(size * 0.065));
  const rail = Math.max(3, Math.round(stroke * 0.4));
  // The target zone is a thin rail just outside the track, so it never reads as progress.
  const r = size / 2 - rail - 3 - stroke / 2;
  const railR = r + stroke / 2 + 2 + rail / 2;
  const c = size / 2;
  const geo = ringGeometry(seconds, minSeconds, maxSeconds);
  const zone = turnZone(seconds, minSeconds, maxSeconds);
  const Icon = ZONE_ICON[zone];
  const [kx, ky] = polar(c, c, railR, geo.zoneStart);
  const [hx, hy] = polar(c, c, r, geo.progress);
  const progressStroke = zone === 'over' ? 'var(--warn)' : zone === 'in-zone' ? 'var(--good)' : `url(#${uid})`;
  const label = `${formatClock(seconds)} of ${formatClock(maxSeconds)}. ${zoneLabel(zone)}. Target ${formatClock(minSeconds)} to ${formatClock(maxSeconds)}.`;

  return (
    <div className={cx('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--skill-from)' }} />
            <stop offset="1" style={{ stopColor: 'var(--skill-to)' }} />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-3" />
        {geo.zoneStart < 360 ? (
          <path d={arcPath(c, c, railR, geo.zoneStart, 359.99)} fill="none" strokeWidth={rail} strokeLinecap="round" style={{ stroke: 'var(--good)' }} />
        ) : null}
        {geo.progress > 0.5 ? (
          <path
            d={arcPath(c, c, r, 0, Math.min(geo.progress, 359.99))}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ stroke: progressStroke, transition: 'stroke 300ms ease' }}
          />
        ) : null}
        {geo.zoneStart > 0 && geo.zoneStart < 360 ? (
          <circle cx={kx} cy={ky} r={rail + 1.5} className="fill-surface" style={{ stroke: 'var(--good)' }} strokeWidth={2.5} />
        ) : null}
        {geo.progress > 0.5 ? <circle cx={hx} cy={hy} r={stroke * 0.3} className="fill-surface" /> : null}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular font-display font-extrabold tracking-tight text-ink" style={{ fontSize: Math.round(size * 0.2), lineHeight: 1 }}>
          {formatClock(seconds)}
        </span>
        <span className={cx('mt-1.5 inline-flex items-center gap-1 text-xs font-bold', ZONE_TEXT[zone])}>
          <Icon aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
          {zoneLabel(zone)}
        </span>
        <span className="tabular mt-0.5 text-[0.75rem] text-faint">
          aim {formatClock(minSeconds)} to {formatClock(maxSeconds)}
        </span>
      </div>
    </div>
  );
}
