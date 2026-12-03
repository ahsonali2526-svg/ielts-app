import { memo } from 'react';
import { NimbusFigure } from '../Mascot';
import { C, cls, seeded, Sparkle, starPath, useUid } from '../shared';
import { Cloud } from './parts';

export interface TrophySceneProps {
  animated?: boolean;
  className?: string;
}

interface Piece {
  x: number;
  y: number;
  rot: number;
  color: string;
  kind: 0 | 1 | 2;
  size: number;
}

const COLORS = [C.pink, C.sky, C.sun, C.mint, C.brandLight, C.orange] as const;

/** Deterministic confetti scatter, kept clear of the trophy and Nimbus. */
function confetti(seed: number, count: number): Piece[] {
  const rnd = seeded(seed);
  const out: Piece[] = [];
  let guard = 0;
  while (out.length < count && guard < count * 20) {
    guard += 1;
    const x = 14 + rnd() * 372;
    const y = 10 + rnd() * rnd() * 170;
    const nearTrophy = Math.abs(x - 200) < 62 && y > 46;
    const nearNimbus = x > 44 && x < 150 && y > 96;
    const nearBalloons = x > 292 && x < 366 && y > 56;
    if (nearTrophy || nearNimbus || nearBalloons) continue;
    out.push({
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      rot: Math.round(rnd() * 180),
      color: COLORS[Math.floor(rnd() * COLORS.length)] ?? C.sun,
      kind: (Math.floor(rnd() * 3) % 3) as 0 | 1 | 2,
      size: Number((0.8 + rnd() * 0.7).toFixed(2)),
    });
  }
  return out;
}

const PIECES = confetti(42, 34);
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);

/** Celebration: a golden trophy on a cloud podium, confetti, party balloons and a cheering Nimbus. */
export const TrophyScene = memo(function TrophyScene({ animated = true, className }: TrophySceneProps) {
  const uid = useUid('w');
  const a = (name: string) => (animated ? name : undefined);
  return (
    <svg viewBox="0 0 400 260" width="100%" aria-hidden className={cls('c9a-scene', className)} style={{ display: 'block', height: 'auto' }}>
      <defs>
        <radialGradient id={`${uid}ray`}>
          <stop offset="0" stopColor="#fbbf24" stopOpacity={0.42} />
          <stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${uid}gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2ad" />
          <stop offset="0.45" stopColor="#fcc634" />
          <stop offset="1" stopColor="#e89400" />
        </linearGradient>
        <linearGradient id={`${uid}plinth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.brandLight} />
          <stop offset="1" stopColor={C.brandDeep} />
        </linearGradient>
      </defs>

      {/* sunburst */}
      <g transform="translate(200 118)">
        <circle r={120} fill={`url(#${uid}ray)`} />
        <g className={a('c9a-spin-slow')}>
          {RAYS.map((deg) => (
            <path key={deg} d="M0 0L-13 -150H13Z" fill={`url(#${uid}ray)`} transform={`rotate(${deg})`} />
          ))}
        </g>
      </g>

      {/* confetti */}
      {PIECES.map((p, i) => (
        <g key={i} className={a(i % 2 === 0 ? 'c9a-confetti' : 'c9a-confetti-2')}>
          <g transform={`translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.size})`} fill={p.color}>
            {p.kind === 0 && <rect x={-4.5} y={-2} width={9} height={4} rx={1.6} />}
            {p.kind === 1 && <circle r={2.8} />}
            {p.kind === 2 && <path d="M-5 0Q-2.5 -4 0 0T5 0" fill="none" stroke={p.color} strokeWidth={2.4} strokeLinecap="round" />}
          </g>
        </g>
      ))}
      <path d={starPath(92, 44, 9)} fill={C.sun} className={a('c9a-twinkle')} />
      <path d={starPath(318, 30, 7)} fill={C.sun} className={a('c9a-twinkle-2')} />
      <Sparkle x={258} y={62} r={8} fill={C.sun} className={a('c9a-twinkle-3')} />
      <Sparkle x={140} y={78} r={6} fill={C.pink} className={a('c9a-twinkle-2')} />

      {/* cloud podium */}
      <Cloud x={24} y={210} w={128} h={60} fill={C.cloud2} stroke={C.cloudLine} flip />
      <Cloud x={254} y={212} w={126} h={58} fill={C.cloud2} stroke={C.cloudLine} />
      <Cloud x={96} y={186} w={208} h={86} fill={C.cloud} stroke={C.cloudLine} />

      {/* party balloons */}
      <g className={a('c9a-sway')}>
        <path d="M318 152Q322 184 330 214M344 142Q338 180 330 214" fill="none" stroke={C.cloudLine} strokeWidth={1.6} strokeLinecap="round" />
        <path d="M318 96C333 96 341 108 341 122C341 138 329 150 318 152C307 150 295 138 295 122C295 108 303 96 318 96Z" fill={C.pink} />
        <path d="M314.6 151.4H321.4L323 157H313Z" fill={C.pinkDeep} />
        <path d="M303 118C304 110 309 104.6 315 103.4" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        <path d="M346 90C359 90 366 100.6 366 112.6C366 127 356 138 346 140C336 138 326 127 326 112.6C326 100.6 333 90 346 90Z" fill={C.sky} />
        <path d="M343 139.6H349L350.6 145H341.4Z" fill={C.skyDeep} />
        <path d="M333 109C334 102 338.4 97.4 343.6 96.4" fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" opacity={0.6} />
      </g>

      {/* trophy */}
      <g>
        <g fill="none" stroke="#e89400" strokeWidth={9} strokeLinecap="round">
          <path d="M166 80H152Q140 80 140 93Q140 113 167 119" />
          <path d="M234 80H248Q260 80 260 93Q260 113 233 119" />
        </g>
        <g fill="none" stroke="#fdd04a" strokeWidth={4} strokeLinecap="round">
          <path d="M166 79H152Q141.5 79 141.5 92Q141.5 110 165 116.6" />
          <path d="M234 79H248Q258.5 79 258.5 92Q258.5 110 235 116.6" />
        </g>
        <rect x={191} y={140} width={18} height={30} fill="#e89400" />
        <rect x={191} y={140} width={8} height={30} fill="#fcc634" />
        <ellipse cx={200} cy={150} rx={15} ry={6} fill={`url(#${uid}gold)`} />
        <path d="M172 186V178Q172 168 182 168H218Q228 168 228 178V186Z" fill={`url(#${uid}gold)`} />
        <path d="M164 70H236V104C236 128 221 146 200 146C179 146 164 128 164 104Z" fill={`url(#${uid}gold)`} />
        <path d="M210 70H236V104C236 128 221 146 200 146C212 138 218 124 218 104Z" fill="#d98200" opacity={0.35} />
        <rect x={157} y={62} width={86} height={13} rx={6.5} fill={`url(#${uid}gold)`} />
        <rect x={157} y={62} width={86} height={5} rx={2.5} fill="#fff" opacity={0.45} />
        <path d="M175 86V108Q175 120 181 128" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.6} />
        <path d={starPath(202, 104, 15)} fill="#fff" stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />
        <rect x={160} y={184} width={80} height={17} rx={6} fill={`url(#${uid}plinth)`} />
        <rect x={160} y={184} width={80} height={5} rx={2.5} fill="#fff" opacity={0.25} />
        <rect x={186} y={189.6} width={28} height={6.4} rx={3.2} fill={C.sun} />
      </g>

      {/* Nimbus */}
      <g className={a('c9a-bob')}>
        <NimbusFigure mood="cheer" uid={`${uid}n`} shadow={false} transform="translate(50 120) scale(0.76)" />
      </g>
    </svg>
  );
});
