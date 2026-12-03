import { memo } from 'react';
import { cls, useUid } from '../shared';
import { Balloon, Bird, Cloud, MoonArt, Pine, SkyDefs, starPoints, Stars, Sun } from './parts';

export interface SkySceneProps {
  /** Omit to follow the theme: dawn in light, night in dark. */
  variant?: 'dawn' | 'day' | 'night';
  /** Slow parallax drift (default on; stops under reduced motion). */
  animated?: boolean;
  className?: string;
}

const STARS = starPoints(9, 54, 800, 230);

/**
 * Hero backdrop: layered clouds, sun or moon, distant hills, a hot-air balloon and birds.
 * Fills its box (`preserveAspectRatio` slice, anchored to the bottom), so size it with the parent or `className`.
 * Wider boxes crop the top of the sky: the composition stays whole from about 1.5:1 to 4.5:1.
 * The sun, moon and balloons sit right of centre and low, so they survive both wide desktop and narrow phone crops
 * and leave the top-left calm for a heading.
 */
export const SkyScene = memo(function SkyScene({ variant, animated = true, className }: SkySceneProps) {
  const uid = useUid('k');
  const a = (name: string) => (animated ? name : undefined);
  return (
    <svg
      viewBox="0 0 800 320"
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height="100%"
      aria-hidden
      data-variant={variant ?? 'auto'}
      className={cls('c9a-scene', variant && `c9a-sky--${variant}`, className)}
      style={{ display: 'block' }}
    >
      <defs>
        <SkyDefs uid={uid} />
        <linearGradient id={`${uid}mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--art-haze)" stopOpacity={0} />
          <stop offset="1" stopColor="var(--art-haze)" stopOpacity={0.7} />
        </linearGradient>
      </defs>
      <rect width={800} height={320} fill={`url(#${uid}sky)`} />

      <g style={{ opacity: 'var(--art-star-o)' }}>
        <Stars points={STARS} animated={animated} />
        <path d="M150 34L196 52" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        <circle cx={150} cy={34} r={2.4} fill="#fff" />
      </g>

      <g style={{ opacity: 'var(--art-sun-o)', transform: 'translateY(var(--art-sun-y))' }}>
        <Sun x={566} y={204} r={42} uid={uid} animated={animated} />
      </g>
      <g style={{ opacity: 'var(--art-moon-o)' }}>
        <MoonArt x={572} y={170} scale={0.86} uid={uid} />
      </g>

      <g style={{ opacity: 'var(--art-far-cloud-o)' }}>
        <Cloud x={52} y={52} w={150} fill="var(--art-far-cloud)" className={a('c9a-drift-a')} />
        <Cloud x={336} y={30} w={104} fill="var(--art-far-cloud)" className={a('c9a-drift-c')} flip />
        <Cloud x={470} y={158} w={140} fill="var(--art-far-cloud)" className={a('c9a-drift-b')} />
        <Cloud x={196} y={146} w={96} fill="var(--art-far-cloud)" className={a('c9a-drift-c')} />
        <Cloud x={706} y={48} w={120} fill="var(--art-far-cloud)" className={a('c9a-drift-a')} flip />
      </g>

      <g style={{ opacity: 'var(--art-sun-o)' }} className={a('c9a-drift-c')}>
        <Bird x={490} y={132} animated={animated} />
        <Bird x={516} y={118} scale={0.8} animated={animated} />
        <Bird x={470} y={146} scale={0.66} animated={animated} />
      </g>

      {/* far, mid and near hills with a band of mist between them */}
      <path d="M0 250C80 215 150 205 230 228C300 248 360 200 450 196C540 192 600 236 680 226C740 218 780 228 800 236V320H0Z" fill="var(--art-hill-1)" />
      <rect y={210} width={800} height={110} fill={`url(#${uid}mist)`} />
      <path d="M0 276C70 250 140 262 220 268C320 276 380 232 470 240C560 248 620 282 700 262C750 250 780 256 800 262V320H0Z" fill="var(--art-hill-2)" />
      <g fill="var(--art-hill-3)" stroke="var(--art-hill-3)">
        <path d="M0 300C100 276 200 296 300 290C420 282 520 300 620 292C700 286 760 296 800 290V320H0Z" strokeWidth={0} />
        <Pine x={128} y={288} scale={0.8} />
        <Pine x={146} y={291} />
        <Pine x={164} y={292} scale={0.7} />
        <Pine x={384} y={287} scale={0.72} />
        <Pine x={676} y={290} />
        <Pine x={694} y={291} scale={0.76} />
      </g>

      {/* low enough to stay whole in banners up to about 4.5:1, where the slice crops the top */}
      <Balloon x={404} y={184} uid={uid} className={a('c9a-bob')} />
      <Balloon x={316} y={170} scale={0.4} uid={`${uid}b`} className={a('c9a-bob-slow')} />

      <Cloud x={-46} y={262} w={250} h={96} shade="var(--art-near-cloud-shade)" className={a('c9a-drift-a')} />
      <Cloud x={560} y={270} w={290} h={100} shade="var(--art-near-cloud-shade)" className={a('c9a-drift-b')} flip />
      <Cloud x={300} y={296} w={170} h={60} shade="var(--art-near-cloud-shade)" opacity={0.9} className={a('c9a-drift-c')} />
    </svg>
  );
});
