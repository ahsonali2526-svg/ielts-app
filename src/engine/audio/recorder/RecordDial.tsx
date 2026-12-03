/**
 * The big friendly record button: a ring that fills with recording time (target zone marked), a halo that
 * breathes with the live microphone level, and the button itself (microphone, spinner or stop square).
 */
import { useId, type RefObject } from 'react';
import { Mic, Square } from 'lucide-react';
import { Spinner, cx } from '@/ui';
import { arcPath, polar } from '@/graphics/charts';
import '../audio.css';

export type DialState = 'idle' | 'requesting' | 'recording' | 'finishing';

export interface RecordDialProps {
  state: DialState;
  seconds: number;
  maxSeconds: number;
  /** Start of the target zone on the ring. */
  minSeconds?: number;
  onPress: () => void;
  /** Receives the `--level` CSS variable (0..1) from the recorder. */
  meterRef?: RefObject<HTMLDivElement | null>;
  /** A fixed level, for static previews. */
  level?: number;
  size?: number;
  className?: string;
}

const LABELS: Record<DialState, string> = {
  idle: 'Start recording',
  requesting: 'Waiting for the microphone',
  recording: 'Stop recording',
  finishing: 'Saving your take',
};

export function RecordDial({ state, seconds, maxSeconds, minSeconds, onPress, meterRef, level, size = 176, className }: RecordDialProps) {
  const uid = `c9r${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = 7;
  const rail = 3;
  const c = size / 2;
  const r = c - stroke / 2 - rail - 4;
  const railR = r + stroke / 2 + 2 + rail / 2;
  const max = maxSeconds > 0 ? maxSeconds : 1;
  const angle = Math.min(359.99, Math.max(0, (seconds / max) * 360));
  const zoneStart = minSeconds !== undefined && minSeconds > 0 && minSeconds < max ? (minSeconds / max) * 360 : null;
  const recording = state === 'recording';
  const busy = state === 'requesting' || state === 'finishing';
  const button = Math.round(size * 0.64);
  const [kx, ky] = zoneStart !== null ? polar(c, c, railR, zoneStart) : [0, 0];

  return (
    <div
      ref={meterRef}
      className={cx('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size, ...(level !== undefined ? { ['--level' as string]: level } : {}) }}
    >
      <span aria-hidden="true" data-live={recording ? 'true' : 'false'} className="c9-level-halo absolute rounded-full bg-skill/25" style={{ width: button + 22, height: button + 22 }} />
      {recording ? <span aria-hidden="true" className="absolute animate-pulse-ring rounded-full bg-skill/20" style={{ width: button, height: button }} /> : null}
      <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0">
        <defs>
          <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--skill-from)' }} />
            <stop offset="1" style={{ stopColor: 'var(--skill-to)' }} />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-3" />
        {zoneStart !== null ? (
          <path d={arcPath(c, c, railR, zoneStart, 359.99)} fill="none" strokeWidth={rail} strokeLinecap="round" style={{ stroke: 'var(--good)' }} />
        ) : null}
        {angle > 0.5 ? <path d={arcPath(c, c, r, 0, angle)} fill="none" stroke={`url(#${uid})`} strokeWidth={stroke} strokeLinecap="round" /> : null}
        {zoneStart !== null ? <circle cx={kx} cy={ky} r={4} className="fill-surface" style={{ stroke: 'var(--good)' }} strokeWidth={2.5} /> : null}
      </svg>
      {/* aria-disabled (not disabled) while busy, so keyboard focus stays on the button through the prompt. */}
      <button
        type="button"
        onClick={busy ? undefined : onPress}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        aria-label={LABELS[state]}
        className={cx(
          'relative grid place-items-center rounded-full text-white transition-[transform,filter,box-shadow] duration-150 hover:brightness-[1.06] active:scale-95 aria-disabled:cursor-wait aria-disabled:active:scale-100',
          'bg-linear-to-br from-skill-from to-skill-to shadow-[inset_0_2px_0_rgb(255_255_255/0.3),inset_0_-4px_0_rgb(0_0_0/0.16),0_18px_34px_-14px_var(--skill)]',
        )}
        style={{ width: button, height: button }}
      >
        {busy ? (
          <Spinner size="md" label={null} className="text-white" />
        ) : recording ? (
          <Square aria-hidden="true" className="size-[34%]" fill="currentColor" strokeWidth={1.5} />
        ) : (
          <Mic aria-hidden="true" className="size-[40%]" strokeWidth={2.1} />
        )}
      </button>
    </div>
  );
}
