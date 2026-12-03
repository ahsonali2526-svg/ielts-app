/**
 * Radar (spider) chart for a small skill profile, e.g. the four IELTS skills on the 0-9 band scale.
 * The learner's shape is a soft gradient with a glow; an optional comparison shape (a target) is a dashed outline.
 */
import { useId, useMemo } from 'react';
import { motion, useTransform } from 'motion/react';
import { cx } from '@/lib/cx';
import { toneOf, useDrawProgress, type ChartTone } from './dash';
import { n, polar, polygonPath, type Pt } from './geometry';
import { clamp, formatNumber } from './scale';
import { useWidth } from './shared';
import { textWidth } from './text';

export interface RadarAxis {
  label: string;
  value: number;
  /** Top of this axis (default 9, the band scale). */
  max?: number;
}

export interface RadarChartProps {
  axes: readonly RadarAxis[];
  /** A second shape to compare against (same order as `axes`), e.g. the target band on every skill. */
  compare?: readonly number[];
  /** Legend names for the two shapes. */
  valueLabel?: string;
  compareLabel?: string;
  tone?: ChartTone;
  formatValue?: (value: number) => string;
  className?: string;
}

const NAME = { size: 13, weight: 700 as const };
const VALUE = { size: 12.5, weight: 600 as const, tabular: true };

const defaultFormat = (v: number) => formatNumber(v, { decimals: Number.isInteger(v) ? 0 : 1 });

export function layoutRadar(axes: readonly RadarAxis[], width: number, formatValue: (v: number) => string) {
  const W = clamp(Math.round(width), 240, 440);
  const count = Math.max(3, axes.length);
  const angles = axes.map((_, i) => (360 / count) * i);
  const labels = axes.map((a, i) => {
    const angle = angles[i] ?? 0;
    const rad = (angle * Math.PI) / 180;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const w = Math.max(textWidth(a.label, NAME), textWidth(formatValue(a.value), VALUE));
    const anchor: 'start' | 'middle' | 'end' = sin > 0.3 ? 'start' : sin < -0.3 ? 'end' : 'middle';
    return { angle, sin, cos, w, anchor };
  });
  // The radius is whatever the widest side label leaves over. In a narrow card that can make a tiny chart, so
  // side labels then stack above their corner instead ("compact"), which frees the whole width for the shape.
  let R = 132;
  for (const l of labels) if (l.anchor !== 'middle') R = Math.min(R, (W / 2 - 4 - l.w) / Math.abs(l.sin) - 12);
  let compact = false;
  if (R < W * 0.3) {
    let C = 132;
    for (const l of labels) if (l.anchor !== 'middle') C = Math.min(C, (W / 2 - 6 - l.w / 2) / Math.abs(l.sin));
    if (C > R + 12) {
      R = C;
      compact = true;
    }
  }
  R = Math.max(54, Math.floor(R));
  const top = labels.some((l) => l.cos > 0.3) ? 40 : 14;
  const bottom = labels.some((l) => l.cos < -0.3) ? 42 : 14;
  const cx0 = W / 2;
  const cy0 = top + R;
  return { W, H: cy0 + R + bottom, R, cx: cx0, cy: cy0, labels, angles, compact };
}

export function RadarChart({ axes, compare, valueLabel = 'You', compareLabel = 'Target', tone = 'skill', formatValue, className }: RadarChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>(360);
  const uid = `c9r${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const fmt = formatValue ?? defaultFormat;
  const L = useMemo(() => layoutRadar(axes, width, fmt), [axes, width, fmt]);
  const { color, from, to, className: toneClass } = toneOf(tone);
  const maxOf = (i: number) => axes[i]?.max ?? 9;
  const levels = maxOf(0) % 3 === 0 ? 3 : 4;
  const at = (i: number, value: number, scale = 1): Pt => polar(L.cx, L.cy, L.R * clamp(value / maxOf(i), 0, 1) * scale, L.angles[i] ?? 0);
  const progress = useDrawProgress(axes.map((a) => a.value).join(','));
  const shape = useTransform(progress, (t) => polygonPath(axes.map((a, i) => at(i, a.value, 0.35 + 0.65 * t))));
  const summary = axes.map((a, i) => `${a.label} ${fmt(a.value)}${compare?.[i] !== undefined ? ` (${compareLabel.toLowerCase()} ${fmt(compare[i] ?? 0)})` : ''}`).join(', ');

  return (
    <div ref={ref} className={cx('c9-chart w-full', toneClass, className)}>
      <svg role="img" aria-label={`Skill profile. ${summary}.`} viewBox={`0 0 ${L.W} ${n(L.H)}`} className="mx-auto h-auto w-full" style={{ maxWidth: L.W }}>
        <defs>
          <radialGradient id={`${uid}-fill`} cx={L.cx} cy={L.cy} r={L.R} gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: from, stopOpacity: 0.18 }} />
            <stop offset="1" style={{ stopColor: to, stopOpacity: 0.5 }} />
          </radialGradient>
        </defs>

        {Array.from({ length: levels }, (_, k) => {
          const f = (k + 1) / levels;
          return (
            <path
              key={k}
              d={polygonPath(axes.map((_, i) => polar(L.cx, L.cy, L.R * f, L.angles[i] ?? 0)))}
              className={k === levels - 1 ? 'fill-none stroke-line-strong' : k % 2 === 0 ? 'fill-surface-2 stroke-line' : 'fill-surface stroke-line'}
              fillOpacity={k === levels - 1 ? undefined : 0.6}
              strokeWidth="1"
            />
          );
        }).reverse()}
        {axes.map((_, i) => {
          const [x, y] = polar(L.cx, L.cy, L.R, L.angles[i] ?? 0);
          return <line key={i} x1={n(L.cx)} y1={n(L.cy)} x2={n(x)} y2={n(y)} className="stroke-line" strokeWidth="1" />;
        })}
        {Array.from({ length: levels - 1 }, (_, k) => {
          const f = (k + 1) / levels;
          // Ring values sit just left of the first axis, clear of the data marker that sits on the axis itself.
          return (
            <text key={k} x={n(L.cx - 7)} y={n(L.cy - L.R * f)} dy="0.35em" textAnchor="end" fontSize="12" className="c9-num fill-muted" stroke="var(--surface)" strokeWidth="3.5">
              {fmt(maxOf(0) * f)}
            </text>
          );
        })}

        {compare ? (
          <path d={polygonPath(axes.map((_, i) => at(i, compare[i] ?? 0)))} fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
        ) : null}

        <motion.path d={shape} fill={`url(#${uid}-fill)`} stroke={color} strokeWidth="2.5" strokeLinejoin="round" style={{ filter: `drop-shadow(0 3px 10px color-mix(in oklab, ${color} 45%, transparent))` }} />
        {axes.map((a, i) => {
          const [x, y] = at(i, a.value);
          return <circle key={i} className="c9-fade" cx={n(x)} cy={n(y)} r="4.5" fill="var(--surface)" stroke={color} strokeWidth="2.5" />;
        })}

        {axes.map((a, i) => {
          const l = L.labels[i];
          if (!l) return null;
          const side = l.anchor !== 'middle';
          const [vx, vy] = polar(L.cx, L.cy, L.R, l.angle);
          const [ox, oy] = polar(L.cx, L.cy, L.R + 12, l.angle);
          // Top labels sit above their corner, bottom labels below, side labels beside it (or, compact, above it).
          const stacked = side && L.compact;
          const x = stacked ? clamp(vx, l.w / 2 + 4, L.W - l.w / 2 - 4) : ox;
          const y = oy;
          const y0 = stacked ? (l.cos < -0.2 ? vy + 8 : vy - 40) : l.cos > 0.3 ? y - 24 : l.cos < -0.3 ? y - 2 : y - 15;
          return (
            <text key={i} textAnchor={stacked ? 'middle' : l.anchor} className="fill-ink" stroke="var(--surface)" strokeWidth="3">
              <tspan x={n(x)} y={n(y0)} dy="0.8em" fontSize={NAME.size} fontWeight={700}>{a.label}</tspan>
              <tspan x={n(x)} y={n(y0 + 16)} dy="0.8em" fontSize={VALUE.size} fontWeight={600} className="c9-num fill-muted">{fmt(a.value)}</tspan>
            </text>
          );
        })}
      </svg>
      {compare ? (
        <ul className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] text-muted">
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
            {valueLabel}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" width="18" height="6" viewBox="0 0 18 6"><path d="M1 3h16" stroke="var(--gold)" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" /></svg>
            {compareLabel}
          </li>
        </ul>
      ) : null}
    </div>
  );
}
