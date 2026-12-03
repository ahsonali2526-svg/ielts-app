import { memo } from 'react';
import { cls, ref, Sparkle, useUid } from './shared';
import { Glyph, resolveGlyph } from './badge/glyphs';
import { scallopPath, tierPalette, type BadgeTier } from './badge/tiers';

export { BADGE_GLYPHS, type BadgeGlyph } from './badge/glyphs';
export { BADGE_TIERS, type BadgeTier } from './badge/tiers';

export interface BadgeArtProps {
  /** Pictogram name (see BADGE_GLYPHS). Unknown names show a star. */
  glyph: string;
  tier: BadgeTier;
  /** Not earned yet: greyed out with a small padlock. */
  locked?: boolean;
  /** Rendered width and height in px (default 72). */
  size?: number;
  className?: string;
}

const CX = 60;
const CY = 52;
const RIM = scallopPath(CX, CY, 40, 14);

/** Achievement medallion: scalloped metal rim, ribbon tails and a pictogram on the inner disc. */
export const BadgeArt = memo(function BadgeArt({ glyph, tier, locked = false, size = 72, className }: BadgeArtProps) {
  const uid = useUid('b');
  const p = tierPalette(tier, locked);
  const name = resolveGlyph(glyph);
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden
      data-tier={tier}
      data-glyph={name}
      data-locked={locked || undefined}
      className={cls('c9a-svg', className)}
    >
      <defs>
        <linearGradient id={`${uid}metal`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={p.metal[0]} />
          <stop offset="0.45" stopColor={p.metal[1]} />
          <stop offset="0.62" stopColor={p.metal[0]} />
          <stop offset="1" stopColor={p.metal[2]} />
        </linearGradient>
        <linearGradient id={`${uid}disc`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={p.disc[0]} />
          <stop offset="1" stopColor={p.disc[1]} />
        </linearGradient>
        <clipPath id={`${uid}rim`}>
          <path d={RIM} />
        </clipPath>
      </defs>

      {/* ribbon tails */}
      <path d="M40 76L27 112L39.5 105.4L47.6 116.4L58 82Z" fill={p.ribbon[0]} />
      <path d="M80 76L93 112L80.5 105.4L72.4 116.4L62 82Z" fill={p.ribbon[1]} />
      <path d="M43.6 84.6L55.4 90.4L58 82L40 76Z" fill="#000" opacity={0.16} />
      <path d="M76.4 84.6L64.6 90.4L62 82L80 76Z" fill="#000" opacity={0.2} />

      {/* coin: thick edge, metallic face, groove, inner disc */}
      <path d={RIM} fill={p.edge} transform="translate(0 3.4)" />
      <path d={RIM} fill={ref(`${uid}metal`)} />
      {tier === 'diamond' && !locked && (
        <g clipPath={ref(`${uid}rim`)} fill="#fff">
          <path d="M60 52L24 8H52Z" opacity={0.3} />
          <path d="M60 52L104 26V52Z" opacity={0.22} />
          <path d="M60 52L78 100H50Z" opacity={0.2} />
          <path d="M60 52L12 60V86Z" opacity={0.14} />
        </g>
      )}
      <circle cx={CX} cy={CY} r={32.4} fill={p.groove} />
      <circle cx={CX} cy={CY} r={30} fill={ref(`${uid}disc`)} />
      <path d="M36.6 44A25 25 0 0 1 52 28.4" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={locked ? 0.25 : 0.5} />
      <path d="M26.4 37A37.4 37.4 0 0 1 45 17.6" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" opacity={locked ? 0.35 : 0.8} />

      {/* pictogram with a soft drop shade */}
      <g transform="translate(39 31) scale(1.75)">
        <g transform="translate(0.5 0.9)" opacity={0.22}>
          <Glyph name={name} main="#000" cut="#000" />
        </g>
        <g opacity={locked ? 0.8 : 1}>
          <Glyph name={name} main={p.glyph} cut={p.disc[1]} />
        </g>
      </g>

      {!locked && (
        <>
          <g clipPath={ref(`${uid}rim`)}>
            <path d="M52 0H66L46 104H32Z" fill="#fff" opacity={0.34} className="c9a-shine" />
          </g>
          {(tier === 'gold' || tier === 'diamond') && <Sparkle x={97} y={15} r={6.4} fill={tier === 'gold' ? '#fbbf24' : '#8b7dff'} className="c9a-twinkle" />}
          {tier === 'diamond' && <Sparkle x={19} y={24} r={4} fill="#38bdf8" className="c9a-twinkle-2" />}
        </>
      )}

      {locked && (
        <g transform="translate(88 86)">
          <circle r={15} fill="var(--surface)" />
          <circle r={12.4} fill="var(--art-lock-pad)" />
          <path d="M-4.2 -1.6V-4.4A4.2 4.2 0 0 1 4.2 -4.4V-1.6" fill="none" stroke="var(--art-lock-ink)" strokeWidth={2.2} strokeLinecap="round" />
          <rect x={-6} y={-2} width={12} height={9.2} rx={2.6} fill="var(--art-lock-ink)" />
          <circle cy={2.4} r={1.5} fill="var(--art-lock-pad)" />
        </g>
      )}
    </svg>
  );
});
