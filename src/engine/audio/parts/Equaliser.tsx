/**
 * Decorative equaliser bars that dance while audio plays and settle when it stops. CSS-only animation (see
 * audio.css), so the global reduced-motion switch freezes it on a natural-looking resting shape.
 */
import { memo, type CSSProperties } from 'react';
import { cx } from '@/ui';
import '../audio.css';

export interface EqualiserProps {
  playing: boolean;
  /** Number of bars. Default 5. */
  bars?: number;
  /** Bar height in px. Default 20. */
  height?: number;
  /** Bar width in px. Default 3. */
  barWidth?: number;
  /** Gap in px. Default 2. */
  gap?: number;
  className?: string;
}

/** Deterministic pseudo-random 0..1 so every render (and the server) draws the same shape. */
function wobble(i: number): number {
  const x = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return x - Math.floor(x);
}

/** Resting heights shaped like a soft waveform: taller in the middle, tapering at the ends. */
export function restShape(count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const hump = Math.sin(Math.PI * t);
    return Math.round((0.22 + 0.5 * hump * (0.55 + 0.45 * wobble(i))) * 100) / 100;
  });
}

export const Equaliser = memo(function Equaliser({ playing, bars = 5, height = 20, barWidth = 3, gap = 2, className }: EqualiserProps) {
  const rest = restShape(bars);
  return (
    <span aria-hidden="true" data-playing={playing ? 'true' : 'false'} className={cx('c9-eq inline-flex items-center', className)} style={{ height, gap }}>
      {rest.map((r, i) => (
        <span
          key={i}
          className="c9-eq-bar block rounded-full bg-linear-to-b from-skill-from to-skill-to"
          style={
            {
              width: barWidth,
              height: '100%',
              '--rest': r,
              '--peak': Math.min(1, r + 0.35 + wobble(i + 7) * 0.4),
              '--dur': `${(0.62 + wobble(i + 3) * 0.6).toFixed(2)}s`,
              '--delay': `${(-wobble(i + 11) * 0.9).toFixed(2)}s`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
});
