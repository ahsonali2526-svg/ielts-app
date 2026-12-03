import { memo } from 'react';
import { C, cls, ref, useUid } from './shared';
import { MASCOT_MOODS, moodSpec, type MascotMood } from './mascot/moods';
import { Arm, BODY, Brows, Cheeks, Eye, EYE_LX, EYE_RX, Mouth } from './mascot/parts';
import { PropsBack, PropsFront } from './mascot/props';

export { MASCOT_MOODS, type MascotMood };

interface NimbusFigureProps {
  mood?: MascotMood;
  /** Unique id prefix from the host svg (gradients and clips live next to the figure). */
  uid: string;
  animated?: boolean;
  /** Soft ground shadow under the figure. */
  shadow?: boolean;
  transform?: string;
}

/**
 * Nimbus as a bare `<g>` on the 120-unit art grid, for embedding inside other illustrations.
 * `Mascot` is the stand-alone svg wrapper around it.
 */
export function NimbusFigure({ mood = 'happy', uid, animated = false, shadow = true, transform }: NimbusFigureProps) {
  const spec = moodSpec(mood);
  const safeMood: MascotMood = MASCOT_MOODS.includes(mood) ? mood : 'happy';
  const [gx, gy] = spec.gaze;
  const layer = { mood: safeMood, uid, animated };
  return (
    <g transform={transform}>
      <defs>
        <linearGradient id={`${uid}body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.35" stopColor={C.cloud} />
          <stop offset="1" stopColor={C.cloud2} />
        </linearGradient>
        <linearGradient id={`${uid}cup`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.brandLight} />
          <stop offset="1" stopColor={C.brandDeep} />
        </linearGradient>
        <linearGradient id={`${uid}bub`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.sky} />
          <stop offset="1" stopColor={C.brand} />
        </linearGradient>
        <clipPath id={`${uid}clip`}>
          <path d={BODY} />
        </clipPath>
      </defs>
      {shadow && (
        <ellipse cx={60} cy={117} rx={30} ry={4.4} fill={C.shadow} className={cls(animated && 'c9a-shadow')} />
      )}
      <g className={cls(animated && 'c9a-float')}>
        <PropsBack {...layer} />
        <Arm pose={spec.arms[0]} side="left" animated={animated} />
        <Arm pose={spec.arms[1]} side="right" animated={animated} />
        {/* Cel shading: a shade-coloured base with a lit copy nudged up and left, both clipped to the body. */}
        <g clipPath={ref(`${uid}clip`)}>
          <path d={BODY} fill={C.cloudShade} />
          <path d={BODY} fill={ref(`${uid}body`)} transform="translate(-2.6 -5)" />
        </g>
        <path d={BODY} fill="none" stroke={C.cloudLine} strokeWidth={1.6} strokeLinejoin="round" />
        <Cheeks strong={safeMood === 'proud' || safeMood === 'cheer'} />
        <Brows kind={spec.brows} />
        <Eye kind={spec.eyes[0]} cx={EYE_LX} dx={gx} dy={gy} blink={animated} />
        <Eye kind={spec.eyes[1]} cx={EYE_RX} dx={gx} dy={gy} blink={animated} />
        <Mouth kind={spec.mouth} />
        <PropsFront {...layer} />
      </g>
    </g>
  );
}

export interface MascotProps {
  mood?: MascotMood;
  /** Rendered width and height in px (default 96). */
  size?: number;
  /** Gentle float, blink and prop motion. Stops automatically under reduced motion. */
  animated?: boolean;
  className?: string;
  /** Give Nimbus an accessible name; without it the art is decorative (aria-hidden). */
  label?: string;
}

/** Nimbus, the Cloud Nine mascot. */
export const Mascot = memo(function Mascot({ mood = 'happy', size = 96, animated = false, className, label }: MascotProps) {
  const uid = useUid('m');
  return (
    <svg
      viewBox="-4 -2 128 128"
      width={size}
      height={size}
      className={cls('c9a-svg', animated && 'c9a-anim', className)}
      data-mood={mood}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <NimbusFigure mood={mood} uid={uid} animated={animated} />
    </svg>
  );
});
