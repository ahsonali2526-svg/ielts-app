import { C, cloudPath, cls, seeded, sparklePath } from '../shared';

export interface StarPoint {
  x: number;
  y: number;
  r: number;
  /** 0..2: which twinkle rhythm the star uses. */
  phase: number;
  /** A few stars are drawn as four-point sparkles. */
  sparkle: boolean;
}

/** Deterministic star positions inside a w x h box (same seed, same sky). */
export function starPoints(seed: number, count: number, w: number, h: number): StarPoint[] {
  const rnd = seeded(seed);
  const n = Math.max(0, Math.floor(count));
  const out: StarPoint[] = [];
  for (let i = 0; i < n; i += 1) {
    const x = Number((rnd() * w).toFixed(1));
    const y = Number((rnd() * rnd() * h).toFixed(1)); // squared: denser towards the top
    const size = rnd();
    out.push({ x, y, r: Number((0.7 + size * 1.5).toFixed(2)), phase: Math.floor(rnd() * 3), sparkle: size > 0.86 });
  }
  return out;
}

const TWINKLE = ['c9a-twinkle', 'c9a-twinkle-2', 'c9a-twinkle-3'] as const;

export function Stars({ points, animated = true, fill = '#fff' }: { points: StarPoint[]; animated?: boolean; fill?: string }) {
  return (
    <g fill={fill}>
      {points.map((s, i) => {
        const twinkle = animated && i % 3 === 0 ? TWINKLE[s.phase] : undefined;
        return s.sparkle ? (
          <path key={i} d={sparklePath(s.x, s.y, s.r * 2.6)} className={twinkle} />
        ) : (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} opacity={0.55 + (s.r - 0.7) * 0.3} className={twinkle} />
        );
      })}
    </g>
  );
}

interface CloudProps {
  x: number;
  y: number;
  w: number;
  h?: number;
  fill?: string;
  shade?: string;
  /** Outline colour, for white clouds on light surfaces. */
  stroke?: string;
  opacity?: number;
  className?: string;
  flip?: boolean;
}

/** A puffy cloud with a soft underside. Height defaults to 0.5 of the width. */
export function Cloud({ x, y, w, h = w * 0.5, fill = 'var(--art-near-cloud)', shade, stroke, opacity, className, flip }: CloudProps) {
  const d = cloudPath(0, 0, w, h);
  const t = flip ? `translate(${x + w} ${y}) scale(-1 1)` : `translate(${x} ${y})`;
  return (
    <g className={className} opacity={opacity}>
      <g transform={t}>
        {shade && <path d={d} fill={shade} transform={`translate(0 ${Math.max(1.5, h * 0.07).toFixed(1)})`} />}
        <path d={d} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.5 : undefined} strokeLinejoin="round" />
      </g>
    </g>
  );
}

/** Hot-air balloon, about 68 x 100 units, centred on the envelope. */
export function Balloon({ x, y, scale = 1, uid, className }: { x: number; y: number; scale?: number; uid: string; className?: string }) {
  const envelope = 'M0 -38C22 -38 34 -22 34 -6C34 14 16 26 9 38H-9C-16 26 -34 14 -34 -6C-34 -22 -22 -38 0 -38Z';
  return (
    <g className={className}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <clipPath id={`${uid}bal`}>
          <path d={envelope} />
        </clipPath>
        <path d="M-7 42L-5 53M7 42L5 53" stroke={C.brandDeep} strokeWidth={1.3} strokeLinecap="round" />
        <path d={envelope} fill={C.brand} />
        <g clipPath={`url(#${uid}bal)`}>
          <path d="M0 -38C17 -34 24 -18 24 -5C24 13 12 27 7 38H-7C-12 27 -24 13 -24 -5C-24 -18 -17 -34 0 -38Z" fill={C.pink} />
          <path d="M0 -38C8 -30 11.6 -15 11.6 -4C11.6 12 6 28 4 38H-4C-6 28 -11.6 12 -11.6 -4C-11.6 -15 -8 -30 0 -38Z" fill={C.sun} />
          <path d="M10 -40C30 -30 40 -8 30 14L44 14V-44Z" fill="#1c1560" opacity={0.14} />
          <path d="M-24 -14C-22 -24 -15 -30 -8 -32" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" opacity={0.5} />
        </g>
        <rect x={-9.6} y={36} width={19.2} height={6} rx={2.4} fill={C.brandDeep} />
        <rect x={-6.6} y={52} width={13.2} height={10} rx={2.6} fill="#c98a4b" />
        <rect x={-7.4} y={51} width={14.8} height={3.6} rx={1.8} fill="#a86a32" />
      </g>
    </g>
  );
}

/** A small two-tier pine silhouette standing on (x, y). */
export function Pine({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 -27L7 -15H3.6L10.5 -4H-10.5L-3.6 -15H-7Z" strokeWidth={3} strokeLinejoin="round" />
      <rect x={-1.6} y={-4} width={3.2} height={7} rx={1.2} strokeWidth={0} />
    </g>
  );
}

/** A little gliding bird. */
export function Bird({ x, y, scale = 1, animated }: { x: number; y: number; scale?: number; animated: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M-9.5 0.6Q-5 -6 0 0Q5 -6 9.5 0.6"
        fill="none"
        stroke="var(--art-bird)"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls(animated && 'c9a-flap')}
      />
    </g>
  );
}

/** Rising sun with soft halo rings. Needs a radial gradient `${uid}sun` in the host defs. */
export function Sun({ x, y, r, uid, animated }: { x: number; y: number; r: number; uid: string; animated: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r * 2.5} fill={`url(#${uid}halo)`} className={cls(animated && 'c9a-pulse')} />
      <circle cx={x} cy={y} r={r * 1.42} fill="#fff7d6" opacity={0.35} />
      <circle cx={x} cy={y} r={r} fill={`url(#${uid}sun)`} />
      <path
        d={`M${x - r * 0.62} ${y - r * 0.36}A${r * 0.74} ${r * 0.74} 0 0 1 ${x - r * 0.1} ${y - r * 0.72}`}
        fill="none"
        stroke="#fff"
        strokeWidth={r * 0.09}
        strokeLinecap="round"
        opacity={0.7}
      />
    </g>
  );
}

/** Crescent moon with a soft glow. Needs `${uid}moon` and `${uid}halo2` in the host defs. */
export function MoonArt({ x, y, scale = 1, uid }: { x: number; y: number; scale?: number; uid: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle r={78} fill={`url(#${uid}halo2)`} />
      <path d="M1.3 -34A34 34 0 1 0 31.5 12.9A28 28 0 1 1 1.3 -34Z" fill={`url(#${uid}moon)`} />
      <circle cx={-14} cy={6} r={4.4} fill="#b9b2f2" opacity={0.5} />
      <circle cx={-3} cy={21} r={2.8} fill="#b9b2f2" opacity={0.5} />
      <circle cx={-21} cy={-9} r={2.2} fill="#b9b2f2" opacity={0.45} />
    </g>
  );
}

/** Shared gradient defs for sun, moon and their halos. */
export function SkyDefs({ uid }: { uid: string }) {
  return (
    <>
      <radialGradient id={`${uid}halo`}>
        <stop offset="0" stopColor="#ffe9a8" stopOpacity={0.75} />
        <stop offset="0.55" stopColor="#ffd08a" stopOpacity={0.22} />
        <stop offset="1" stopColor="#ffd08a" stopOpacity={0} />
      </radialGradient>
      <radialGradient id={`${uid}sun`} cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff6c9" />
        <stop offset="0.55" stopColor="#fdc93a" />
        <stop offset="1" stopColor="#fb923c" />
      </radialGradient>
      <radialGradient id={`${uid}halo2`}>
        <stop offset="0" stopColor="#b9b2ff" stopOpacity={0.5} />
        <stop offset="0.5" stopColor="#8b7dff" stopOpacity={0.16} />
        <stop offset="1" stopColor="#8b7dff" stopOpacity={0} />
      </radialGradient>
      <linearGradient id={`${uid}moon`} x1="0.2" y1="0" x2="0.7" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#d3ccff" />
      </linearGradient>
      <linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--art-sky-1)" />
        <stop offset="0.42" stopColor="var(--art-sky-2)" />
        <stop offset="0.78" stopColor="var(--art-sky-3)" />
        <stop offset="1" stopColor="var(--art-sky-4)" />
      </linearGradient>
    </>
  );
}
