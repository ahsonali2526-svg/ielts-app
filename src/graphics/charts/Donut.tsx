/**
 * Donut: one whole split into a few parts, with a headline in the middle and a legend that carries the figures.
 * Segments have rounded ends and breathe apart; they draw in on entry (not under reduced motion).
 */
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { toneOf, type ChartTone } from './dash';
import { arcPath, n, pieSlices, roundedPercents } from './geometry';
import { formatNumber } from './scale';
import './charts.css';

export interface DonutSegment {
  label: string;
  value: number;
  tone?: ChartTone;
}

export interface DonutProps {
  segments: readonly DonutSegment[];
  /** Content for the hole (a total, a percentage ...). Defaults to the total. */
  centre?: ReactNode;
  /** Outer diameter in pixels (default 168). */
  size?: number;
  /** Ring thickness in pixels (default 18). */
  thickness?: number;
  /** Show the legend with values and shares (default true). */
  legend?: boolean;
  formatValue?: (value: number) => string;
  /** Accessible name for the whole (default "Breakdown"). */
  label?: string;
  className?: string;
}

export function Donut({ segments, centre, size = 168, thickness = 18, legend = true, formatValue = (v) => formatNumber(v), label = 'Breakdown', className }: DonutProps) {
  const r = size / 2 - thickness / 2 - 2;
  const c = size / 2;
  const slices = pieSlices(segments.map((s) => s.value));
  const percents = roundedPercents(segments.map((s) => s.value));
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  // Round caps overshoot each end by half the thickness: pull every arc in by that angle plus a small gap.
  const cap = (thickness / 2 / r) * (180 / Math.PI);
  const inset = cap + 1.6;
  const aria = `${label}: ${segments.map((s, i) => `${s.label} ${formatValue(s.value)} (${percents[i] ?? 0}%)`).join(', ')}.`;

  return (
    <div className={cx('c9-chart flex flex-wrap items-center justify-center gap-x-6 gap-y-4', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg role="img" aria-label={aria} viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
          <circle cx={c} cy={c} r={n(r)} fill="none" className="stroke-surface-3" strokeWidth={thickness} />
          {slices.map((s, i) => {
            const seg = segments[i];
            if (!seg || s.fraction <= 0) return null;
            const { color, className: toneClass } = toneOf(seg.tone, i);
            const sweep = s.end - s.start;
            const only = s.fraction >= 0.999;
            // A sliver too small for two round caps becomes a dot at its midpoint.
            const a0 = only ? 0 : sweep > inset * 2 ? s.start + inset : s.mid - 0.01;
            const a1 = only ? 360 : sweep > inset * 2 ? s.end - inset : s.mid + 0.01;
            return (
              <path
                key={`${seg.label}-${i}`}
                className={cx('c9-draw', toneClass)}
                pathLength={1}
                d={arcPath(c, c, r, a0, a1)}
                fill="none"
                stroke={color}
                strokeWidth={thickness}
                strokeLinecap={only ? 'butt' : 'round'}
                style={{ animationDelay: `${i * 90}ms` }}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div style={{ maxWidth: size - thickness * 2 - 16 }}>
            {centre ?? (
              <>
                <p className="font-display text-2xl font-extrabold leading-none tracking-tight text-ink">{formatValue(total)}</p>
                <p className="mt-1 text-xs font-medium text-muted">Total</p>
              </>
            )}
          </div>
        </div>
      </div>
      {legend ? (
        <ul className="min-w-40 flex-1 space-y-1.5 text-sm">
          {segments.map((seg, i) => {
            const { color, className: toneClass } = toneOf(seg.tone, i);
            return (
              <li key={`${seg.label}-${i}`} className="flex items-center gap-2">
                <span aria-hidden="true" className={cx('h-2.5 w-2.5 shrink-0 rounded-full', toneClass)} style={{ background: color }} />
                <span className="min-w-0 flex-1 truncate text-ink">{seg.label}</span>
                <span className="tabular font-semibold text-ink">{formatValue(seg.value)}</span>
                <span className="tabular w-10 text-right text-muted">{percents[i] ?? 0}%</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
