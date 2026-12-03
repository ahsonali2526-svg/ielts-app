import { memo } from 'react';
import { cls, useUid } from './shared';

const OUTER = 'M25.4 2.6C27.4 10 34.6 13.6 37.6 21.6C41 30.6 37.6 44.6 24 45.4C10.6 44.6 6.8 32.6 11.6 23.4C12.6 27.6 14.6 30 17.8 31C15.6 22 18.8 9.8 25.4 2.6Z';
const INNER = 'M24.2 22.6C27 27.6 31.4 30.4 31.4 36C31.4 41 28.2 44.2 24 44.2C19.8 44.2 16.6 41 16.6 36C16.6 30.8 21.2 28.2 24.2 22.6Z';
/** A fuller core for StreakFlame, wide enough to hold three digits. */
const INNER_WIDE = 'M24.2 21.4C28 27 34.2 29.6 34.2 36.4C34.2 41.6 29.8 44.6 24 44.6C18.2 44.6 13.8 41.6 13.8 36.4C13.8 29.8 20.2 27.2 24.2 21.4Z';

interface FlameShapeProps {
  uid: string;
  lit: boolean;
  animated: boolean;
  wide?: boolean;
}

function FlameShape({ uid, lit, animated, wide = false }: FlameShapeProps) {
  return (
    <>
      <defs>
        <linearGradient id={`${uid}o`} x1="0.3" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={lit ? '#ff4d3d' : 'var(--art-lock-3)'} />
          <stop offset="1" stopColor={lit ? '#ff9a1f' : 'var(--art-lock-2)'} />
        </linearGradient>
        <linearGradient id={`${uid}i`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lit ? '#fff3b0' : 'var(--art-lock-1)'} />
          <stop offset="1" stopColor={lit ? '#ffc933' : 'var(--art-lock-1)'} />
        </linearGradient>
      </defs>
      <g className={cls(animated && lit && 'c9a-flame')}>
        <path d={OUTER} fill={`url(#${uid}o)`} stroke={`url(#${uid}o)`} strokeWidth={1.6} strokeLinejoin="round" />
        <path d={wide ? 'M11.8 29.6C10.6 33.4 11 37.4 13 40.2' : 'M14.6 30.4C13.4 34 14.2 38 16.6 40.6'} fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={lit ? 0.45 : 0.3} />
        <g className={cls(animated && lit && 'c9a-flame-core')}>
          <path d={wide ? INNER_WIDE : INNER} fill={`url(#${uid}i)`} />
        </g>
      </g>
      {lit && (
        <g fill="#ffb02e">
          <circle cx={39.6} cy={11.6} r={1.9} className={cls(animated && 'c9a-twinkle')} />
          <circle cx={9.4} cy={15} r={1.4} className={cls(animated && 'c9a-twinkle-2')} />
        </g>
      )}
    </>
  );
}

export interface FlameProps {
  /** Rendered width and height in px (default 28). */
  size?: number;
  animated?: boolean;
  className?: string;
}

/** The streak flame on its own, flickering. */
export const Flame = memo(function Flame({ size = 28, animated = true, className }: FlameProps) {
  const uid = useUid('f');
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className={cls('c9a-svg', className)}>
      <FlameShape uid={uid} lit animated={animated} />
    </svg>
  );
});

export interface StreakFlameProps {
  /** Current streak length in days. */
  days: number;
  /** False when today's practice is not done yet: the flame goes cold and grey. */
  active: boolean;
  /** Rendered width and height in px (default 56). */
  size?: number;
  animated?: boolean;
  className?: string;
}

/** The count as drawn on the flame: at most three characters, so it always fits the core ("1k+" past 999). */
export function streakText(days: number): string {
  const count = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  if (count <= 999) return String(count);
  return `${Math.min(9, Math.floor(count / 1000))}k+`;
}

/** Streak flame with the day count on its glowing core. */
export const StreakFlame = memo(function StreakFlame({ days, active, size = 56, animated = true, className }: StreakFlameProps) {
  const uid = useUid('t');
  const count = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0;
  const text = streakText(count);
  const fontSize = text.length >= 3 ? 10.2 : text.length === 2 ? 12.8 : 14.4;
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role="img"
      aria-label={`${count}-day streak${active ? '' : ', not extended today'}`}
      data-active={active}
      className={cls('c9a-svg', className)}
    >
      <FlameShape uid={uid} lit={active} animated={animated} wide />
      <text
        x={24}
        y={36.6 + fontSize * 0.36}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={800}
        fontFamily="var(--font-display)"
        letterSpacing={text.length >= 3 ? -0.4 : undefined}
        fill={active ? '#8a2f00' : 'var(--art-lock-ink)'}
      >
        {text}
      </text>
    </svg>
  );
});
