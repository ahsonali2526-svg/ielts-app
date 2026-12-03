/**
 * Band over time: a gradient line with a soft area, a dot per attempt, the latest value called out, and an
 * optional dashed target line. Built for band scores (0-9) but works for any measure via `yDomain`.
 */
import { useId, useMemo, useState, type PointerEvent } from 'react';
import { cx } from '@/lib/cx';
import { formatShortDay } from './calendar';
import { toneOf, type ChartTone } from './dash';
import { areaPath, linePath, n, type Pt } from './geometry';
import { clamp, decimalsForStep, formatNumber, linearScale, niceTicks } from './scale';
import { ChartTooltip, svgPoint, useWidth } from './shared';
import { maxLineWidth, textWidth, wrapText } from './text';

export interface TrendPoint {
  /** Timestamp in milliseconds. */
  at: number;
  value: number;
}

export interface TrendChartProps {
  points: readonly TrendPoint[];
  /** Draws a dashed target line. */
  target?: number;
  /** Fixed value axis, e.g. [4, 9]. Default: fitted to the data and target in half-band steps, within 0-9. */
  yDomain?: readonly [number, number];
  /** What the values are, for read-outs (default "Band"). */
  label?: string;
  tone?: ChartTone;
  /** Plot height in pixels (default scales with width). */
  height?: number;
  formatValue?: (value: number) => string;
  className?: string;
}

const defaultFormat = (v: number) => formatNumber(v, { decimals: 1 });

export function trendDomain(values: readonly number[], target?: number): [number, number] {
  const all = target === undefined ? [...values] : [...values, target];
  if (all.length === 0) return [4, 9];
  let lo = Math.floor((Math.min(...all) - 0.5) * 2) / 2;
  let hi = Math.ceil((Math.max(...all) + 0.5) * 2) / 2;
  const bandScale = Math.max(...all) <= 9 && Math.min(...all) >= 0;
  if (bandScale) {
    lo = clamp(lo, 0, 9);
    hi = clamp(hi, 0, 9);
  }
  // Keep at least two bands of range so a flat run does not look like a cliff edge (never past 0 or 9).
  for (let guard = 0; hi - lo < 2 && guard < 8; guard += 1) {
    if (lo > 0 || !bandScale) lo -= 0.5;
    if (hi - lo < 2 && (hi < 9 || !bandScale)) hi += 0.5;
  }
  return [lo, hi];
}

export function TrendChart({ points, target, yDomain, label = 'Band', tone = 'skill', height, formatValue = defaultFormat, className }: TrendChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>(560);
  const uid = `c9t${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [active, setActive] = useState<number | null>(null);
  const { color, from, to, className: toneClass } = toneOf(tone);

  const L = useMemo(() => {
    const data = [...points].filter((p) => Number.isFinite(p.at) && Number.isFinite(p.value)).sort((a, b) => a.at - b.at);
    const W = Math.max(240, width);
    const [lo, hi] = yDomain ?? trendDomain(data.map((p) => p.value), target);
    const ticks = niceTicks(lo, hi, 5).filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9);
    const decimals = Math.max(0, ...ticks.map((t) => decimalsForStep(Math.abs(t) || 1)));
    const tickLabels = ticks.map((t) => formatNumber(t, { decimals }));
    const left = Math.ceil(Math.max(...tickLabels.map((t) => textWidth(t, { size: 12, tabular: true })), 10)) + 10;
    const right = 16;
    const top = 26;
    const plotH = height ?? clamp(Math.round(W * 0.36), 150, 230);
    const y = linearScale([lo, hi], [top + plotH, top]);
    const t0 = data[0]?.at ?? 0;
    const t1 = data[data.length - 1]?.at ?? 1;
    const x = (at: number) => (t1 === t0 ? (left + W - right) / 2 : left + 8 + ((at - t0) / (t1 - t0)) * (W - right - left - 16));
    const pts: Pt[] = data.map((p) => [x(p.at), y(clamp(p.value, lo, hi))] as const);
    // Date labels: first, last and a few evenly spaced between, never closer than ~64px.
    const maxLabels = Math.max(2, Math.floor((W - left - right) / 72));
    const stride = Math.max(1, Math.ceil((data.length - 1) / Math.max(1, maxLabels - 1)));
    const dateIdx = data.map((_, i) => i).filter((i) => i === data.length - 1 || (i % stride === 0 && data.length - 1 - i >= stride * 0.6));
    return { data, W, H: top + plotH + 30, left, right, top, plotH, y, pts, ticks, tickLabels, dateIdx, lo, hi };
  }, [points, width, target, yDomain, height]);

  const { W, H, left, right, top, plotH, pts, data } = L;
  const last = pts[pts.length - 1];
  const lastValue = data[data.length - 1]?.value;
  const first = data[0];
  const aria = data.length === 0
    ? `${label} over time: no results yet.`
    : `${label} over time: ${data.length} ${data.length === 1 ? 'result' : 'results'}, from ${formatValue(first?.value ?? 0)} on ${formatShortDay(new Date(first?.at ?? 0))} to ${formatValue(lastValue ?? 0)} on ${formatShortDay(new Date(data[data.length - 1]?.at ?? 0))}${target !== undefined ? `. Target ${formatValue(target)}` : ''}.`;

  // The target's name sits at the right end of its line unless the latest-value pill is there already.
  const targetText = target === undefined ? '' : `Target ${formatValue(target)}`;
  const targetAtStart = (() => {
    if (target === undefined || !last) return false;
    const tw = textWidth(targetText, { size: 12, weight: 700 });
    const ty = L.y(target);
    const nearEnd = last[0] > W - right - tw - 24;
    return nearEnd && Math.abs(last[1] - ty) < 40;
  })();

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    if (pts.length === 0) return;
    const p = svgPoint(event, W, H);
    let best = 0;
    pts.forEach((pt, i) => {
      if (Math.abs(pt[0] - p.x) < Math.abs((pts[best]?.[0] ?? 0) - p.x)) best = i;
    });
    setActive(best);
  };
  const activePt = active === null ? undefined : pts[active];
  const activeData = active === null ? undefined : data[active];
  const tip = activePt && activeData ? { x: activePt[0], y: Math.max(top, activePt[1] - 30), title: formatShortDay(new Date(activeData.at)), rows: [{ label, value: formatValue(activeData.value), color }] } : null;

  return (
    <div ref={ref} className={cx('c9-chart relative w-full', toneClass, className)}>
      <svg role="img" aria-label={aria} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full touch-pan-y select-none" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setActive(null)} onPointerCancel={() => setActive(null)}>
        <defs>
          <linearGradient id={`${uid}-l`} x1={left} y1="0" x2={W - right} y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: from }} />
            <stop offset="1" style={{ stopColor: to }} />
          </linearGradient>
          <linearGradient id={`${uid}-a`} x1="0" y1={top} x2="0" y2={top + plotH} gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.26 }} />
            <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        </defs>

        {L.ticks.map((t, i) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={n(L.y(t))} y2={n(L.y(t))} stroke={i === 0 ? 'var(--c9-axis)' : 'var(--c9-grid)'} strokeWidth="1" shapeRendering="crispEdges" />
            <text x={left - 8} y={n(L.y(t))} dy="0.35em" textAnchor="end" fontSize="12" className="c9-num fill-muted">{L.tickLabels[i]}</text>
          </g>
        ))}

        {target !== undefined && target >= L.lo && target <= L.hi ? (
          <g>
            <line x1={left} x2={W - right} y1={n(L.y(target))} y2={n(L.y(target))} stroke="var(--gold)" strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round" />
            <text x={targetAtStart ? left + 4 : W - right} y={n(L.y(target) - 7)} textAnchor={targetAtStart ? 'start' : 'end'} fontSize="12" fontWeight={700} className="fill-ink" stroke="var(--surface)" strokeWidth="3">
              {targetText}
            </text>
          </g>
        ) : null}

        {data.length === 0 ? (
          (() => {
            const msg = 'Finish a practice set to start your trend.';
            const style = { size: 13, weight: 500 as const };
            const lines = wrapText(msg, W - left - right - 40, style);
            const w = maxLineWidth(lines, style) + 28;
            const h = lines.length * 17 + 15;
            const mid = top + plotH / 2;
            // Keep the message off the target line.
            const ty = target !== undefined && Math.abs(L.y(target) - mid) < h / 2 + 10 ? mid + (L.y(target) > mid ? -1 : 1) * (h / 2 + 14) : mid;
            const cx0 = (left + W - right) / 2;
            return (
              <g>
                <rect x={n(cx0 - w / 2)} y={n(ty - h / 2)} width={n(w)} height={n(h)} rx={n(Math.min(17, h / 2))} className="fill-surface stroke-line" strokeWidth="1" />
                <text x={n(cx0)} y={n(ty - ((lines.length - 1) * 17) / 2)} textAnchor="middle" fontSize="13" fontWeight={500} className="fill-muted">
                  {lines.map((line, i) => (
                    <tspan key={i} x={n(cx0)} dy={i === 0 ? '0.35em' : 17}>{line}</tspan>
                  ))}
                </text>
              </g>
            );
          })()
        ) : null}

        {pts.length > 1 ? <path className="c9-fade" d={areaPath(pts, top + plotH)} fill={`url(#${uid}-a)`} /> : null}
        {pts.length > 1 ? (
          <path className="c9-draw" pathLength={1} d={linePath(pts)} fill="none" stroke={`url(#${uid}-l)`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 4px 8px color-mix(in oklab, ${color} 35%, transparent))` }} />
        ) : null}
        {activePt ? <line x1={n(activePt[0])} x2={n(activePt[0])} y1={top} y2={top + plotH} stroke="var(--c9-axis)" strokeWidth="1" /> : null}
        <g className="c9-fade">
          {/* A dot per result while they stay apart; on a long history only the one being read is marked. */}
          {pts.map(([px, py], i) =>
            i === pts.length - 1 || (pts.length > 40 && i !== active) ? null : (
              <circle key={i} cx={n(px)} cy={n(py)} r={i === active ? 5.5 : 3.5} fill="var(--surface)" stroke={color} strokeWidth="2" />
            ),
          )}
          {last && lastValue !== undefined ? (
            <g>
              <circle cx={n(last[0])} cy={n(last[1])} r="6" fill={color} stroke="var(--surface)" strokeWidth="2.5" />
              {(() => {
                const text = formatValue(lastValue);
                const w = textWidth(text, { size: 12.5, weight: 700, tabular: true }) + 14;
                const bx = clamp(last[0] - w / 2, left, W - w - 2);
                const by = last[1] - 32 < 2 ? last[1] + 12 : last[1] - 32;
                return (
                  <g>
                    <rect x={n(bx)} y={n(by)} width={n(w)} height="21" rx="10.5" className="fill-ink" />
                    <text x={n(bx + w / 2)} y={n(by + 10.5)} dy="0.35em" textAnchor="middle" fontSize="12.5" fontWeight={700} className="c9-num fill-surface">{text}</text>
                  </g>
                );
              })()}
            </g>
          ) : null}
        </g>

        {L.dateIdx.map((i) => {
          const pt = pts[i];
          const d = data[i];
          if (!pt || !d) return null;
          const text = formatShortDay(new Date(d.at));
          const half = textWidth(text, { size: 12 }) / 2;
          return (
            <text key={i} x={n(clamp(pt[0], left + half - 6, W - half - 2))} y={top + plotH + 20} textAnchor="middle" fontSize="12" className="fill-muted">{text}</text>
          );
        })}
      </svg>
      <ChartTooltip tip={tip} width={width} />
    </div>
  );
}
