import { memo } from 'react';
import { NimbusFigure } from '../Mascot';
import { C, clamp, cloudPath, cls, Sparkle, useUid } from '../shared';
import {
  CLIMB_BANDS, CLIMB_WAYPOINTS, climbPoint, climbTrail, formatBand, MARKER_SCALE, reachedIndex, TAG_TAIL, tagBox, tagSide,
  type Pt,
} from './climb';
import { Balloon, Cloud, MoonArt, Pine, SkyDefs, starPoints, Stars, Sun } from './parts';

export interface ClimbSceneProps {
  /** 0..1 along the path: 0 is the ground, 1 is cloud nine. Use `bandToProgress(band)` to stand on a band's stone. */
  progress: number;
  /** Shows the learner's band in a little tag above Nimbus. */
  band?: number;
  animated?: boolean;
  className?: string;
  /** Accessible name; without it the scene is decorative. */
  label?: string;
}

const STARS = starPoints(21, 30, 480, 130);
const STONE = cloudPath(-31, -6, 62, 29);
const SUMMIT = cloudPath(-56, -12, 112, 54);
const FULL_TRAIL = climbTrail(0, 1);
const NIMBUS = MARKER_SCALE;
/** Stones not reached yet sink a little into the sky colour. */
const UNLIT = 'color-mix(in oklab, var(--art-near-cloud) 70%, var(--art-sky-2))';

/** The learner's band in a little pill with a pointer towards Nimbus (positions in scene units). */
function BandTag({ at, text }: { at: Pt; text: string }) {
  const side = tagSide(at);
  const b = tagBox(at, side);
  const r = b.h / 2;
  const t = TAG_TAIL;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const pointer =
    side === 'above'
      ? `M${cx - 5.5} ${b.y + b.h - 0.5}L${cx} ${b.y + b.h + t}L${cx + 5.5} ${b.y + b.h - 0.5}Z`
      : side === 'right'
        ? `M${b.x + 0.5} ${cy - 5}L${b.x - t} ${cy + 2}L${b.x + 0.5} ${cy + 5}Z`
        : `M${b.x + b.w - 0.5} ${cy - 5}L${b.x + b.w + t} ${cy + 2}L${b.x + b.w - 0.5} ${cy + 5}Z`;
  return (
    <g data-tag-side={side}>
      <rect x={b.x} y={b.y + 2} width={b.w} height={b.h} rx={r} fill={C.brandDeep} opacity={0.35} />
      <path d={pointer} fill={C.brand} stroke={C.brand} strokeWidth={1.5} strokeLinejoin="round" />
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={r} fill={C.brand} />
      <text x={cx} y={cy + 5.8} textAnchor="middle" fontSize={16} fontWeight={800} fontFamily="var(--font-display)" fill="#fff">
        {text}
      </text>
    </g>
  );
}

/** The altitude journey: stepping-stone clouds from the ground up to the glowing band 9 cloud. */
export const ClimbScene = memo(function ClimbScene({ progress, band, animated = true, className, label }: ClimbSceneProps) {
  const uid = useUid('c');
  const p = clamp(progress, 0, 1);
  const at = climbPoint(p);
  const reached = reachedIndex(p);
  const done = climbTrail(0, p);
  const summit = CLIMB_WAYPOINTS[CLIMB_WAYPOINTS.length - 1] ?? { x: 300, y: 64 };
  const hasTag = band !== undefined && Number.isFinite(band);
  const a = (name: string) => (animated ? name : undefined);
  return (
    <svg
      viewBox="0 0 480 320"
      width="100%"
      className={cls('c9a-scene', className)}
      style={{ display: 'block', height: 'auto' }}
      data-reached={reached}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <defs>
        <SkyDefs uid={uid} />
        <clipPath id={`${uid}frame`}>
          <rect width={480} height={320} rx={28} />
        </clipPath>
        <radialGradient id={`${uid}glow`}>
          <stop offset="0" stopColor="#fff3b0" stopOpacity={0.95} />
          <stop offset="0.5" stopColor="#fbbf24" stopOpacity={0.35} />
          <stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${uid}nine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.brandLight} />
          <stop offset="1" stopColor={C.pink} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${uid}frame)`}>
        <rect width={480} height={320} fill={`url(#${uid}sky)`} />
        <g style={{ opacity: 'var(--art-star-o)' }}>
          <Stars points={STARS} animated={animated} />
        </g>
        <g style={{ opacity: 'var(--art-sun-o)' }}>
          <Sun x={74} y={74} r={25} uid={uid} animated={animated} />
        </g>
        <g style={{ opacity: 'var(--art-moon-o)' }}>
          <MoonArt x={74} y={72} scale={0.62} uid={uid} />
        </g>
        <g style={{ opacity: 'var(--art-far-cloud-o)' }}>
          <Cloud x={118} y={36} w={84} fill="var(--art-far-cloud)" className={a('c9a-drift-a')} />
          <Cloud x={392} y={108} w={96} fill="var(--art-far-cloud)" className={a('c9a-drift-b')} flip />
          <Cloud x={16} y={150} w={70} fill="var(--art-far-cloud)" className={a('c9a-drift-c')} flip />
        </g>
        <Balloon x={424} y={58} scale={0.5} uid={uid} className={a('c9a-bob')} />

        {/* ground */}
        <path d="M0 266C60 240 120 250 180 260C260 274 330 248 400 254C440 258 462 266 480 262V320H0Z" fill="var(--art-hill-1)" />
        <path d="M0 290C80 272 170 288 250 294C340 300 420 282 480 288V320H0Z" fill="var(--art-hill-2)" />
        <g fill="var(--art-hill-3)" stroke="var(--art-hill-3)">
          <Pine x={398} y={287} scale={0.74} />
          <Pine x={416} y={290} />
          <Pine x={436} y={290} scale={0.66} />
          <Pine x={96} y={284} scale={0.6} />
          <Pine x={236} y={296} scale={0.7} />
          <Pine x={252} y={298} scale={0.5} />
        </g>
        {/* start sign, kept left of the first waypoint so Nimbus never hides it */}
        <g transform="translate(-4 0)">
          <path d="M26 278V252" stroke="var(--art-hill-3)" strokeWidth={3} strokeLinecap="round" />
          <path d="M14 250H36L42 256.5L36 263H14Z" fill={C.sun} stroke={C.sun} strokeWidth={2} strokeLinejoin="round" />
          <path d="M19 256.5H33M29.6 253.4L33 256.5L29.6 259.6" fill="none" stroke="#8a5300" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* trail: a soft road with dots all the way, gold where the learner has been */}
        <path d={FULL_TRAIL} fill="none" stroke="var(--art-near-cloud)" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" opacity={0.22} />
        <path d={FULL_TRAIL} fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeDasharray="0.1 9" opacity={0.85} />
        {done && (
          <>
            <path d={done} fill="none" stroke={C.sunDeep} strokeWidth={5.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
            <path d={done} fill="none" stroke="#ffe9a3" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {/* summit */}
        <circle cx={summit.x} cy={summit.y + 12} r={92} fill={`url(#${uid}glow)`} className={a('c9a-pulse')} />
        <g transform={`translate(${summit.x} ${summit.y})`}>
          <path d="M40 0V-41" stroke={C.brandDeep} strokeWidth={2.6} strokeLinecap="round" />
          <circle cx={40} cy={-42.6} r={2.6} fill={C.sun} />
          <path d="M41.4 -39.6Q50 -43 57 -37.4T67 -35.6L62.6 -29.6L67 -22.6Q60 -19.6 53 -24T41.4 -24.6Z" fill={C.pink} className={a('c9a-flag')} />
          <path d={SUMMIT} fill="var(--art-near-cloud-shade)" transform="translate(0 3)" />
          <path d={SUMMIT} fill="#fff" />
          <text x={-2} y={33} textAnchor="middle" fontSize={34} fontWeight={800} fontFamily="var(--font-display)" fill={`url(#${uid}nine)`}>
            9
          </text>
          <Sparkle x={-62} y={-6} r={6} fill={C.sun} className={a('c9a-twinkle')} />
          <Sparkle x={70} y={10} r={4.4} fill={C.sun} className={a('c9a-twinkle-2')} />
          <Sparkle x={-40} y={-30} r={3.4} fill="#fff" className={a('c9a-twinkle-3')} />
        </g>

        {/* stepping stones */}
        {CLIMB_WAYPOINTS.slice(1, -1).map((w, i) => {
          const index = i + 1;
          const lit = index <= reached;
          return (
            <g key={index} transform={`translate(${w.x} ${w.y})`}>
              <path d={STONE} fill="var(--art-near-cloud-shade)" transform="translate(0 2.4)" />
              <path d={STONE} fill={lit ? '#fff' : UNLIT} />
              <text x={0} y={18.4} textAnchor="middle" fontSize={16.5} fontWeight={800} fontFamily="var(--font-display)" fill={C.brandDeep} opacity={lit ? 1 : 0.6}>
                {CLIMB_BANDS[index]}
              </text>
            </g>
          );
        })}

        {/* marker: Nimbus bobs on the path; the tag stays put so it never wobbles over the scenery */}
        <g transform={`translate(${at.x} ${at.y})`}>
          <g className={a('c9a-bob')}>
            <NimbusFigure
              mood={p >= 1 ? (hasTag ? 'proud' : 'cheer') : 'happy'}
              uid={`${uid}n`}
              shadow={false}
              transform={`translate(${-60 * NIMBUS} ${-97 * NIMBUS}) scale(${NIMBUS})`}
            />
          </g>
        </g>
        {hasTag && <BandTag at={at} text={formatBand(band)} />}
      </g>
    </svg>
  );
});


