import { memo, type ReactElement } from 'react';
import { C, cloudPath, cls, sparklePath, starPath, useUid } from './shared';

export type LevelMotif = 'meadow' | 'hills' | 'peaks' | 'clouds' | 'sunrise' | 'stars';

export interface LevelTier {
  /** 0-based tier index. */
  index: number;
  /** First level of the tier. */
  from: number;
  /** Altitude name, e.g. for a caption under the emblem. */
  name: string;
  motif: LevelMotif;
  /** Shield gradient (top, bottom). */
  colors: readonly [string, string];
  /** Rim metal (light, dark). */
  trim: readonly [string, string];
  wings: boolean;
  /** Ornament above the shield. */
  top: 'none' | 'star' | 'stars' | 'crown';
}

const BRONZE = ['#ffd9b3', '#c97b45'] as const;
const SILVER = ['#ffffff', '#a9b5cb'] as const;
const GOLD = ['#fff0a6', '#f2a705'] as const;

/**
 * The emblem climbs with the learner: ground, hills, peaks, clouds, sunrise, then the stars. The thresholds follow
 * the 20 levels in `lib/gamification.ts` (Ground Crew ... Mountain Peak ... Cloud Nine), so the crowned top tier is
 * the last level; anything beyond it keeps that look.
 */
export const LEVEL_TIERS: readonly LevelTier[] = [
  { index: 0, from: 1, name: 'Meadow', motif: 'meadow', colors: ['#6ee7b7', '#0ea371'], trim: BRONZE, wings: false, top: 'none' },
  { index: 1, from: 4, name: 'Hills', motif: 'hills', colors: ['#7dd3fc', '#0b8fd6'], trim: BRONZE, wings: false, top: 'star' },
  { index: 2, from: 7, name: 'Peaks', motif: 'peaks', colors: ['#a5b4fc', '#4f46e5'], trim: SILVER, wings: false, top: 'stars' },
  { index: 3, from: 11, name: 'Clouds', motif: 'clouds', colors: ['#c4b5fd', '#7c3aed'], trim: SILVER, wings: true, top: 'star' },
  { index: 4, from: 15, name: 'Sunrise', motif: 'sunrise', colors: ['#fda4af', '#f25c1f'], trim: GOLD, wings: true, top: 'stars' },
  { index: 5, from: 20, name: 'Stars', motif: 'stars', colors: ['#4f46e5', '#1b1650'], trim: GOLD, wings: true, top: 'crown' },
];

/** The tier a level belongs to (levels below 1 or NaN count as level 1). */
export function levelTier(level: number): LevelTier {
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  let found = LEVEL_TIERS[0] as LevelTier;
  for (const tier of LEVEL_TIERS) if (lv >= tier.from) found = tier;
  return found;
}

const SHIELD = 'M48 14L78 23.5V49C78 67 65.5 80.5 48 88C30.5 80.5 18 67 18 49V23.5Z';
const INNER = 'M48 21L71.6 28.6V49C71.6 63.2 61.8 74.4 48 80.8C34.2 74.4 24.4 63.2 24.4 49V28.6Z';
const W = '#fff';

const PETALS = [0, 1, 2, 3, 4].map((i) => {
  const a = ((i * 72 - 90) * Math.PI) / 180;
  return { x: Number((Math.cos(a) * 1.5).toFixed(2)), y: Number((Math.sin(a) * 1.5).toFixed(2)) };
});

/** A tiny daisy on the meadow (white petals, sunny centre). */
function Daisy({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g fill={W}>
        {PETALS.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={1.3} />
        ))}
      </g>
      <circle r={1.05} fill={C.sun} />
    </g>
  );
}

const MOTIFS: Record<LevelMotif, () => ReactElement> = {
  meadow: () => (
    <g>
      <g fill={W}>
        <path d="M20 70C30 61 40 62 50 68C58 73 68 70 78 64V90H20Z" opacity={0.3} />
        <path d="M20 78C32 70 44 72 54 76C62 79 70 78 78 74V90H20Z" opacity={0.38} />
      </g>
      {/* kept clear of the shield's narrowing bottom edge, which clips the motif */}
      <Daisy x={36} y={68.4} />
      <Daisy x={43.8} y={74.6} s={0.8} />
      <Daisy x={60.4} y={70.2} s={0.9} />
    </g>
  ),
  hills: () => (
    <g fill={W}>
      <path d="M20 72C30 60 42 60 52 70C60 62 70 62 78 70V90H20Z" opacity={0.3} />
      <path d="M20 80C34 70 48 72 58 77C66 80 72 79 78 76V90H20Z" opacity={0.4} />
    </g>
  ),
  peaks: () => (
    <g fill={W}>
      <path d="M22 82L37 60L46 72L55 58L74 82Z" opacity={0.34} />
      <path d="M37 60L32.6 66.4L36 68.6L38.6 66L41.4 67.8Z" opacity={0.85} />
      <path d="M55 58L50.6 64.6L54 66.6L56.6 64.4L60 66.4Z" opacity={0.85} />
    </g>
  ),
  clouds: () => (
    <g fill={W}>
      <path d={cloudPath(24, 63, 30, 14)} opacity={0.5} />
      <path d={cloudPath(44, 68, 30, 14)} opacity={0.36} />
    </g>
  ),
  sunrise: () => (
    <g>
      <circle cx={48} cy={80} r={11} fill="#fff3b0" opacity={0.9} />
      <g stroke="#fff3b0" strokeWidth={2} strokeLinecap="round" opacity={0.8}>
        <path d="M48 65.4V62M37 69.4L34.6 67M59 69.4L61.4 67M32.4 77.6H29.4M63.6 77.6H66.6" />
      </g>
    </g>
  ),
  stars: () => (
    <g fill={W}>
      <path d={sparklePath(33, 66, 3.4)} opacity={0.9} />
      <path d={sparklePath(63, 62, 2.6)} opacity={0.8} />
      <path d={sparklePath(55, 72, 2)} opacity={0.7} />
      <circle cx={42} cy={74} r={1} opacity={0.8} />
      <circle cx={30} cy={56} r={0.9} opacity={0.7} />
      <circle cx={66} cy={50} r={0.9} opacity={0.7} />
    </g>
  ),
};

const WING =
  'M21 31C13.4 22.6 4.6 22.6 0.8 29.4C5 29.8 7.4 32 8.4 35.2C4.4 35.8 2 38.8 1.8 43.2C5.4 42.4 8.2 43.6 9.8 46.2' +
  'C7 47.8 6 51 7 54.8C11 52.6 15 53.4 18 56.4L23 57Z';

/** A feathered wing in the rim metal; `flip` mirrors it to the right side. */
function Wing({ flip, fill, stroke }: { flip?: boolean; fill: string; stroke: string }) {
  return (
    <g transform={flip ? 'translate(96 0) scale(-1 1)' : undefined}>
      <path d={WING} fill={fill} stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
      <path d="M6.4 30.4C11 30.6 15 33 18 37M7.6 43.4C11.4 43.4 14.6 45 17.4 48" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

export interface LevelEmblemProps {
  level: number;
  /** Rendered width and height in px (default 64). */
  size?: number;
  className?: string;
}

/** Altitude-themed level shield. Its colours, motif and ornaments change with the tier (see LEVEL_TIERS). */
export const LevelEmblem = memo(function LevelEmblem({ level, size = 64, className }: LevelEmblemProps) {
  const uid = useUid('l');
  const tier = levelTier(level);
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const text = String(lv);
  const fontSize = text.length >= 3 ? 19 : text.length === 2 ? 25 : 29;
  const Motif = MOTIFS[tier.motif];
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      role="img"
      aria-label={`Level ${lv}`}
      data-tier={tier.name}
      className={cls('c9a-svg', className)}
    >
      <defs>
        <linearGradient id={`${uid}f`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={tier.colors[0]} />
          <stop offset="1" stopColor={tier.colors[1]} />
        </linearGradient>
        <linearGradient id={`${uid}t`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={tier.trim[0]} />
          <stop offset="0.5" stopColor={tier.trim[1]} />
          <stop offset="0.7" stopColor={tier.trim[0]} />
          <stop offset="1" stopColor={tier.trim[1]} />
        </linearGradient>
        <clipPath id={`${uid}c`}>
          <path d={INNER} />
        </clipPath>
      </defs>
      {tier.wings && (
        <>
          <Wing fill={`url(#${uid}t)`} stroke={tier.trim[1]} />
          <Wing flip fill={`url(#${uid}t)`} stroke={tier.trim[1]} />
        </>
      )}
      <path d={SHIELD} fill={tier.trim[1]} stroke={tier.trim[1]} strokeWidth={5} strokeLinejoin="round" transform="translate(0 2.6)" opacity={0.75} />
      <path d={SHIELD} fill={`url(#${uid}t)`} stroke={`url(#${uid}t)`} strokeWidth={5} strokeLinejoin="round" />
      <path d={INNER} fill={`url(#${uid}f)`} stroke={`url(#${uid}f)`} strokeWidth={2} strokeLinejoin="round" />
      <g clipPath={`url(#${uid}c)`}>
        <Motif />
        <path d="M24 20H50L30 62H24Z" fill={W} opacity={0.13} />
      </g>
      <path d="M30 31.8L40.4 28.4" fill="none" stroke={W} strokeWidth={2.2} strokeLinecap="round" opacity={0.6} />
      <g fontFamily="var(--font-display)" fontWeight={800} fontSize={fontSize} textAnchor="middle">
        <text x={48} y={47.5 + fontSize * 0.36 + 1.6} fill="#000" opacity={0.2}>
          {text}
        </text>
        <text x={48} y={47.5 + fontSize * 0.36} fill={W}>
          {text}
        </text>
      </g>
      {tier.top === 'star' && <path d={starPath(48, 11.4, 7.2)} fill={C.sun} stroke={C.sunDeep} strokeWidth={1.2} strokeLinejoin="round" />}
      {tier.top === 'stars' && (
        <g fill={C.sun} stroke={C.sunDeep} strokeWidth={1.1} strokeLinejoin="round">
          <path d={starPath(48, 9.6, 7.4)} />
          <path d={starPath(34.6, 14.4, 4.6)} />
          <path d={starPath(61.4, 14.4, 4.6)} />
        </g>
      )}
      {tier.top === 'crown' && (
        <g>
          <path d="M35.6 4.4L41.6 9.6L48 1.6L54.4 9.6L60.4 4.4L58.4 15.6H37.6Z" fill={C.sun} stroke={C.sunDeep} strokeWidth={1.3} strokeLinejoin="round" />
          <circle cx={48} cy={10.6} r={1.7} fill={C.pink} />
        </g>
      )}
    </svg>
  );
});
