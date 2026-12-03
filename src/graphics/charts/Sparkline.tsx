/** A word-sized trend line: no axes, a soft area and a dot on the latest value. Stretches to its container. */
import { useId } from 'react';
import { cx } from '@/lib/cx';
import { toneOf, type ChartTone } from './dash';
import { areaPath, linePath, n, type Pt } from './geometry';
import { formatNumber } from './scale';
import './charts.css';

export interface SparklineProps {
  values: readonly number[];
  /** Height in pixels (default 36). The width follows the container. */
  height?: number;
  tone?: ChartTone;
  /** Fill under the line (default true). */
  area?: boolean;
  /** Accessible summary. Defaults to "Trend: rising from 5 to 6.5". */
  label?: string;
  className?: string;
}

export function sparkPoints(values: readonly number[], width: number, height: number, pad = 4): Pt[] {
  const clean = values.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return [];
  const lo = Math.min(...clean);
  const hi = Math.max(...clean);
  const span = hi - lo || 1;
  const step = clean.length > 1 ? (width - pad * 2) / (clean.length - 1) : 0;
  return clean.map((v, i) => [clean.length > 1 ? pad + step * i : width / 2, hi === lo ? height / 2 : pad + (1 - (v - lo) / span) * (height - pad * 2)] as const);
}

export function describeTrend(values: readonly number[]): string {
  const clean = values.filter((v) => Number.isFinite(v));
  const first = clean[0];
  const last = clean[clean.length - 1];
  if (first === undefined || last === undefined) return 'No data yet';
  const direction = last > first ? 'rising' : last < first ? 'falling' : 'steady';
  return `Trend: ${direction} from ${formatNumber(first)} to ${formatNumber(last)}`;
}

export function Sparkline({ values, height = 36, tone = 'skill', area = true, label, className }: SparklineProps) {
  const uid = `c9s${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { color, className: toneClass } = toneOf(tone);
  // Drawn on a 100-wide canvas and stretched; non-scaling strokes keep the line and the dot crisp at any width.
  const pts = sparkPoints(values, 100, height, 5);
  const last = pts[pts.length - 1];
  return (
    <span className={cx('c9-chart block w-full', toneClass, className)} style={{ height }}>
      <svg role="img" aria-label={label ?? describeTrend(values)} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" width="100%" height={height}>
        <defs>
          <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.28 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        {pts.length === 0 ? (
          <path d={`M5 ${n(height / 2)}H95`} className="stroke-line-strong" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        ) : (
          <g className="c9-fade">
            {area && pts.length > 1 ? <path d={areaPath(pts, height)} fill={`url(#${uid}-a)`} /> : null}
            {pts.length > 1 ? <path d={linePath(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /> : null}
            {last ? (
              <>
                {/* Zero-length strokes with round caps: perfect circles even though the canvas is stretched. */}
                <path d={`M${n(last[0])} ${n(last[1])}h0.001`} className="stroke-surface" strokeWidth="9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <path d={`M${n(last[0])} ${n(last[1])}h0.001`} stroke={color} strokeWidth="5.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </>
            ) : null}
          </g>
        )}
      </svg>
    </span>
  );
}
