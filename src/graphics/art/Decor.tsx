import { memo } from 'react';
import { C, cls, Sparkle, useUid } from './shared';
import { starPoints, Stars } from './scenes/parts';

export interface SparklesProps {
  /** Rendered width and height in px (default 32). */
  size?: number;
  /** Any CSS colour; defaults to sun yellow. */
  color?: string;
  animated?: boolean;
  className?: string;
}

/** A little cluster of three twinkling sparkles, for accents next to headings, scores and rewards. */
export const Sparkles = memo(function Sparkles({ size = 32, color = C.sun, animated = true, className }: SparklesProps) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className={cls('c9a-svg', className)}>
      <Sparkle x={19} y={27} r={15} fill={color} className={cls(animated && 'c9a-twinkle')} />
      <Sparkle x={38} y={11} r={7.5} fill={color} className={cls(animated && 'c9a-twinkle-2')} />
      <Sparkle x={40} y={38} r={4.6} fill={color} opacity={0.8} className={cls(animated && 'c9a-twinkle-3')} />
    </svg>
  );
});

export interface CloudDividerProps {
  /** Height in px (default 40). The divider always spans the full width. */
  height?: number;
  /** Puffs point down instead of up. */
  flip?: boolean;
  /** Colour comes from `currentColor`, so set it with a text utility, e.g. `text-bg` or `text-surface`. */
  className?: string;
}

const PUFFS =
  'M0 60V34C22 12 62 10 88 30C104 8 150 4 176 26C196 14 226 16 244 32C268 6 322 2 350 28C372 16 404 18 424 34' +
  'C446 10 496 6 524 30C546 14 584 14 606 32C632 8 682 6 708 30C730 16 764 18 784 34C808 10 858 8 884 30' +
  'C906 16 940 16 960 32C986 8 1036 6 1062 30C1084 16 1116 18 1136 32C1154 20 1182 20 1200 34V60Z';

/** A soft row of cloud tops to end a hero or separate two sections. */
export const CloudDivider = memo(function CloudDivider({ height = 40, flip = false, className }: CloudDividerProps) {
  return (
    <svg
      viewBox="0 0 1200 60"
      preserveAspectRatio="none"
      width="100%"
      height={height}
      aria-hidden
      className={className}
      style={{ display: 'block', transform: flip ? 'scaleY(-1)' : undefined }}
    >
      <path d={PUFFS} fill="currentColor" opacity={0.45} transform="translate(-34 -10)" />
      <path d={PUFFS} fill="currentColor" />
    </svg>
  );
});

export interface StarFieldProps {
  /** How many stars (default 60). */
  count?: number;
  /** Same seed, same sky. */
  seed?: number;
  animated?: boolean;
  className?: string;
}

/** Stars for dark hero backgrounds. Fills its box; position it with `className` (e.g. `absolute inset-0`). */
export const StarField = memo(function StarField({ count = 60, seed = 7, animated = true, className }: StarFieldProps) {
  const points = starPoints(seed, count, 600, 300);
  return (
    <svg
      viewBox="0 0 600 300"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
      aria-hidden
      className={cls('c9a-scene', className)}
      style={{ display: 'block' }}
    >
      <Stars points={points} animated={animated} />
    </svg>
  );
});

export interface XpGemProps {
  /** Rendered width and height in px (default 24). */
  size?: number;
  className?: string;
}

/** The XP gem: a faceted violet crystal. */
export const XpGem = memo(function XpGem({ size = 24, className }: XpGemProps) {
  const uid = useUid('x');
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className={cls('c9a-svg', className)}>
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a99dff" />
          <stop offset="1" stopColor="#5746e0" />
        </linearGradient>
      </defs>
      <path d="M16 7H32L42 19L24 43L6 19Z" fill="#4636c9" stroke="#4636c9" strokeWidth={4} strokeLinejoin="round" transform="translate(0 1.6)" />
      <path d="M16 7H32L42 19L24 43L6 19Z" fill={`url(#${uid}g)`} stroke={`url(#${uid}g)`} strokeWidth={4} strokeLinejoin="round" />
      <path d="M16 7L18.5 19H6Z" fill="#c9c2ff" />
      <path d="M16 7H32L29.5 19H18.5Z" fill="#e4e0ff" />
      <path d="M32 7L42 19H29.5Z" fill="#8b7dff" />
      <path d="M6 19H18.5L24 43Z" fill="#8b7dff" />
      <path d="M18.5 19H29.5L24 43Z" fill="#a99dff" />
      <path d="M29.5 19H42L24 43Z" fill="#5f4fe6" />
      <path d="M12 16.4L16.4 10.6" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.85} />
      <Sparkle x={39} y={8} r={5} fill={C.sun} />
    </svg>
  );
});
