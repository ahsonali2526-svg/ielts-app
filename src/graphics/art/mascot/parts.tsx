import { C, cls } from '../shared';
import type { ArmPose, BrowKind, EyeKind, MouthKind } from './moods';

/**
 * Nimbus is authored on a 120 x 120 grid (the svg viewBox adds a few units of margin for props):
 * body x 12..108, y 23..98; eyes on y = 71; mouth around (60, 80).
 */
export const BODY = 'M36 98A24 24 0 0 1 28 51.4A27 27 0 0 1 78.2 36.2A19 19 0 0 1 100 56.1A24 24 0 0 1 84 98Z';

export const EYE_Y = 71;
export const EYE_LX = 46.5;
export const EYE_RX = 73.5;

interface EyeProps {
  kind: EyeKind;
  cx: number;
  dx: number;
  dy: number;
  blink: boolean;
}

export function Eye({ kind, cx, dx, dy, blink }: EyeProps) {
  const cy = EYE_Y;
  if (kind === 'arc') {
    return <path d={`M${cx - 5.6} ${cy + 2.2}Q${cx} ${cy - 6.4} ${cx + 5.6} ${cy + 2.2}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />;
  }
  if (kind === 'shut') {
    return <path d={`M${cx - 5.6} ${cy - 0.6}Q${cx} ${cy + 5.6} ${cx + 5.6} ${cy - 0.6}`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />;
  }
  const wide = kind === 'wide';
  const rx = wide ? 6.3 : 5.3;
  const ry = wide ? 7.6 : 6.6;
  const x = cx + dx;
  const y = cy + dy;
  return (
    <g className={cls(blink && 'c9a-blink')}>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={C.ink} />
      <circle cx={x - 1.7} cy={y - 2.5} r={wide ? 2.7 : 2.2} fill="#fff" />
      <circle cx={x + 2} cy={y + 2.6} r={wide ? 1.3 : 1} fill="#fff" opacity={0.75} />
    </g>
  );
}

export function Brows({ kind }: { kind: BrowKind }) {
  if (kind === 'none') return null;
  const paths: Record<Exclude<BrowKind, 'none'>, [string, string]> = {
    sad: ['M40.5 62.4Q45.5 59.6 51.5 58.6', 'M79.5 62.4Q74.5 59.6 68.5 58.6'],
    quirk: ['M41 61.2Q46.5 59.8 52 61', 'M68 58.4Q73.5 53.6 79.5 57'],
    focus: ['M41 58.8Q46.5 59.2 51.8 61.4', 'M79 58.8Q73.5 59.2 68.2 61.4'],
    raised: ['M41 57.6Q46.5 53.4 52 57', 'M68 57Q73.5 53.4 79 57.6'],
  };
  const [l, r] = paths[kind];
  return (
    <g fill="none" stroke={C.ink} strokeWidth={2.3} strokeLinecap="round">
      <path d={l} />
      <path d={r} />
    </g>
  );
}

export function Mouth({ kind }: { kind: MouthKind }) {
  const line = { fill: 'none', stroke: C.ink, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'grin':
      return (
        <g>
          <path d="M52.6 77.6H67.4A7.4 8 0 0 1 52.6 77.6Z" fill={C.ink} stroke={C.ink} strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M55.6 83.4Q60 80.2 64.4 83.4Q62.6 85.8 60 85.8Q57.4 85.8 55.6 83.4Z" fill={C.blush} />
        </g>
      );
    case 'o':
      return <ellipse cx={60} cy={82} rx={3.6} ry={4.6} fill={C.ink} />;
    case 'tiny':
      return <ellipse cx={60} cy={81.4} rx={2.3} ry={2.6} fill={C.ink} />;
    case 'frown':
      return <path d="M54.6 83.6Q60 78.2 65.4 83.6" {...line} />;
    case 'smirk':
      return <path d="M54 79Q60.5 85.4 67 77.8" {...line} />;
    case 'hmm':
      return <path d="M54.4 81.6Q57.6 79.6 61 81.2" {...line} />;
    case 'talk':
      return (
        <g>
          <ellipse cx={60} cy={82} rx={5.4} ry={4.9} fill={C.ink} />
          <path d="M56.4 84.4Q60 81.6 63.6 84.4Q62.2 86.6 60 86.6Q57.8 86.6 56.4 84.4Z" fill={C.blush} />
        </g>
      );
    case 'tongue':
      return (
        <g>
          <path d="M60.4 80.6H66.4V83.2A3 3 0 0 1 60.4 83.2Z" fill={C.blush} stroke={C.ink} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M54.4 79Q60 84.2 66.8 79.4" {...line} />
        </g>
      );
    default:
      return <path d="M54.4 78.6Q60 84.8 65.6 78.6" {...line} />;
  }
}

export function Cheeks({ strong = false }: { strong?: boolean }) {
  return (
    <g fill={C.blush} opacity={strong ? 0.7 : 0.5}>
      <ellipse cx={35.6} cy={81} rx={5.8} ry={3.6} />
      <ellipse cx={84.4} cy={81} rx={5.8} ry={3.6} />
    </g>
  );
}

/**
 * A chunky limb: a wide outline stroke with a body-coloured stroke on top. The widths keep the outline at the
 * body's 1.6 weight and make the arm a soft nub rather than a thin handle, which matters at hero sizes.
 */
export function Limb({ d, className }: { d: string; className?: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} stroke={C.cloudLine} strokeWidth={12.6} />
      <path d={d} stroke={C.cloud} strokeWidth={9.4} />
    </g>
  );
}

/** A little round hand used by props that are held in front of the body. */
export function Hand({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={5.2} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.6} />;
}

const ARM_PATHS: Record<Exclude<ArmPose, 'none'>, string> = {
  down: 'M20 80Q12.5 84 10.5 91.5',
  up: 'M21 62Q10 55 8.5 41',
  hip: 'M19 74Q5.5 81.5 15.5 91',
  out: 'M18 72Q9 70 4 62.5',
  wave: 'M21 62Q10 55 8.5 41',
};

/** Left arm in art coordinates; `side="right"` mirrors it. */
export function Arm({ pose, side, animated }: { pose: ArmPose; side: 'left' | 'right'; animated: boolean }) {
  if (pose === 'none') return null;
  const limb = <Limb d={ARM_PATHS[pose]} />;
  if (side === 'left') return limb;
  return (
    <g className={cls(pose === 'wave' && animated && 'c9a-wave')}>
      <g transform="translate(120 0) scale(-1 1)">{limb}</g>
    </g>
  );
}
