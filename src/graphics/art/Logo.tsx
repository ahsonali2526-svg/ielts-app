import { memo } from 'react';
import { cls, useUid } from './shared';
import { BODY } from './mascot/parts';

export interface LogoProps {
  /** Height of the mark in px (default 40). The wordmark scales with it. */
  size?: number;
  /** Show "Cloud Nine" and the IELTS tag next to the mark. */
  withWordmark?: boolean;
  className?: string;
}

/** The app mark: Nimbus on a dawn-violet tile with the sun rising behind. Also used for favicon.svg and icon.svg. */
export function LogoMark({ size = 40, title }: { size?: number; title?: string }) {
  const uid = useUid('g');
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="c9a-svg shrink-0"
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      <defs>
        <linearGradient id={`${uid}t`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#9d8fff" />
          <stop offset="0.55" stopColor="#6d5ef5" />
          <stop offset="1" stopColor="#4a39d6" />
        </linearGradient>
        <radialGradient id={`${uid}s`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#fff3b8" />
          <stop offset="1" stopColor="#fbb024" />
        </radialGradient>
        <clipPath id={`${uid}c`}>
          <rect width={64} height={64} rx={18} />
        </clipPath>
        <clipPath id={`${uid}b`}>
          <path d={BODY} />
        </clipPath>
      </defs>
      <rect width={64} height={64} rx={18} fill={`url(#${uid}t)`} />
      <g clipPath={`url(#${uid}c)`}>
        <circle cx={6} cy={0} r={32} fill="#fff" opacity={0.09} />
        <circle cx={45.5} cy={20.5} r={15} fill="#ffd66b" opacity={0.28} />
        <circle cx={45.5} cy={20.5} r={10} fill={`url(#${uid}s)`} />
      </g>
      {/* Nimbus, scaled from the 120-unit mascot grid */}
      <g transform="translate(5.4 9.6) scale(0.443)">
        <g clipPath={`url(#${uid}b)`}>
          <path d={BODY} fill="#cdd3ff" />
          <path d={BODY} fill="#fff" transform="translate(-2.6 -5.4)" />
        </g>
        <ellipse cx={46.5} cy={71} rx={5.6} ry={7} fill="#2a2466" />
        <ellipse cx={73.5} cy={71} rx={5.6} ry={7} fill="#2a2466" />
        <circle cx={44.6} cy={68.2} r={2.3} fill="#fff" />
        <circle cx={71.6} cy={68.2} r={2.3} fill="#fff" />
        <path d="M54 79Q60 86 66 79" fill="none" stroke="#2a2466" strokeWidth={3.2} strokeLinecap="round" />
        <ellipse cx={35.4} cy={81} rx={6} ry={3.8} fill="#fb7185" opacity={0.6} />
        <ellipse cx={84.6} cy={81} rx={6} ry={3.8} fill="#fb7185" opacity={0.6} />
      </g>
    </svg>
  );
}

/** Cloud Nine logo: the mark, optionally with the wordmark and a small IELTS tag. */
export const Logo = memo(function Logo({ size = 40, withWordmark = false, className }: LogoProps) {
  if (!withWordmark) {
    return (
      <span className={cls('inline-flex', className)}>
        <LogoMark size={size} title="Cloud Nine IELTS" />
      </span>
    );
  }
  return (
    <span className={cls('inline-flex items-center', className)} style={{ gap: size * 0.26 }} role="img" aria-label="Cloud Nine IELTS">
      <LogoMark size={size} />
      <span aria-hidden className="flex flex-col items-start justify-center leading-none">
        <span className="font-display font-extrabold tracking-tight text-ink" style={{ fontSize: size * 0.5, lineHeight: 1 }}>
          Cloud <span className="text-brand-ink">Nine</span>
        </span>
        <span
          className="rounded-full bg-brand-soft font-display font-extrabold uppercase text-brand-ink"
          style={{ fontSize: Math.max(9, size * 0.22), letterSpacing: '0.14em', padding: `${size * 0.045}px ${size * 0.14}px`, marginTop: size * 0.1, lineHeight: 1.1 }}
        >
          IELTS
        </span>
      </span>
    </span>
  );
});
