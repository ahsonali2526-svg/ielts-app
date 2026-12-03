/**
 * Activity calendar, like a contribution graph: one square per day, weeks as columns (Monday first), darker
 * squares for busier days. One hue, light to dark, so "more" always reads as "darker"; a legend states the scale.
 */
import { useMemo, useState } from 'react';
import { cx } from '@/lib/cx';
import { buildHeatGrid, formatDay, type HeatCell } from './calendar';
import { toneOf, type ChartTone } from './dash';
import { n } from './geometry';
import { clamp, formatNumber } from './scale';
import { ChartTooltip, useWidth, type Tip } from './shared';

export interface HeatmapProps {
  /** Day key (local YYYY-MM-DD) -> amount (minutes, XP, activities ...). */
  days: Readonly<Record<string, number>>;
  /** Number of week columns. Omit to show as many as fit the width (8 to 53, a full year). */
  weeks?: number;
  /** Last day shown (default today). */
  endDay?: string;
  /** Unit for read-outs, e.g. "min" or "XP". */
  unit?: string;
  tone?: ChartTone;
  className?: string;
}

const LEFT = 34;
const GAP = 3;
const TOP = 20;
/** Share of the hue mixed into the surface for levels 1-4. */
const MIX = [0, 30, 52, 76, 100] as const;

function levelFill(level: HeatCell['level']): string {
  return level === 0 ? 'var(--surface-3)' : `color-mix(in oklab, var(--c9-heat) ${MIX[level]}%, var(--surface))`;
}

export function Heatmap({ days, weeks, endDay, unit, tone = 'skill', className }: HeatmapProps) {
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const [tip, setTip] = useState<Tip | null>(null);
  const { color, className: toneClass } = toneOf(tone);
  const W = Math.max(240, width);
  const count = weeks ?? clamp(Math.floor((W - LEFT + GAP) / (15 + GAP)), 8, 53);
  const grid = useMemo(() => buildHeatGrid(days, count, endDay), [days, count, endDay]);
  const cell = clamp(Math.floor((W - LEFT - GAP * (count - 1)) / count), 9, 18);
  const pitch = cell + GAP;
  const gridW = count * pitch - GAP;
  const gridH = 7 * pitch - GAP;
  const H = TOP + gridH + 34;
  // A fixed `weeks` that cannot fit at the smallest cell size widens the drawing; the SVG then scales down to its
  // box instead of spilling out of it (and scrolling the page sideways on a phone).
  const VW = Math.max(W, LEFT + gridW);
  const value = (v: number) => (unit ? `${formatNumber(v)} ${unit}` : formatNumber(v));
  const aria = `Activity calendar for the last ${count} weeks. ${grid.activeDays} active ${grid.activeDays === 1 ? 'day' : 'days'}, ${value(grid.total)} in total${grid.best ? `. Busiest day: ${formatDay(grid.best.date)}, ${value(grid.best.value)}` : ''}.`;
  const legendW = 34 + 5 * (cell + GAP) + 32;
  const legendX = LEFT + gridW - legendW;
  const showCount = gridW - legendW > 96;

  return (
    <div ref={ref} className={cx('c9-chart relative w-full', toneClass, className)} style={{ ['--c9-heat' as string]: color }}>
      <svg role="img" aria-label={aria} viewBox={`0 0 ${VW} ${H}`} className="h-auto w-full select-none" onPointerLeave={() => setTip(null)}>
        {grid.columns.map((col, c) =>
          col.month ? (
            <text key={`m${c}`} x={n(LEFT + c * pitch)} y={12} fontSize="12" fontWeight={600} className="fill-muted">{col.month}</text>
          ) : null,
        )}
        {['Mon', 'Wed', 'Fri'].map((d, i) => (
          <text key={d} x={0} y={n(TOP + (i * 2) * pitch + cell / 2)} dy="0.35em" fontSize="12" className="fill-muted">{d}</text>
        ))}
        {grid.columns.map((col, c) =>
          col.cells.map((day, r) =>
            day ? (
              <rect
                key={day.key}
                className="c9-cell"
                style={{ fill: levelFill(day.level), animationDelay: `${c * 14}ms` }}
                x={n(LEFT + c * pitch)}
                y={n(TOP + r * pitch)}
                width={cell}
                height={cell}
                rx={n(Math.min(4, cell / 3.5))}
                stroke={day.key === grid.endKey ? 'var(--ink)' : undefined}
                strokeWidth={day.key === grid.endKey ? 1.5 : undefined}
                onPointerMove={() => setTip({
                  // Tooltip coordinates are CSS pixels; the drawing may be scaled to fit its box.
                  x: (LEFT + c * pitch + cell / 2) * (width / VW),
                  y: (TOP + r * pitch - 14) * (width / VW),
                  title: formatDay(day.date),
                  rows: [{ label: day.value > 0 ? 'Practice' : 'No practice', value: day.value > 0 ? value(day.value) : '' }],
                })}
              />
            ) : null,
          ),
        )}
        <g transform={`translate(${n(Math.max(LEFT, legendX))} ${TOP + gridH + 14})`}>
          <text x="0" y={cell / 2} dy="0.35em" fontSize="12" className="fill-muted">Less</text>
          {MIX.map((_, level) => (
            <rect key={level} x={n(34 + level * (cell + GAP))} y="0" width={cell} height={cell} rx={n(Math.min(4, cell / 3.5))} style={{ fill: levelFill(level as HeatCell['level']) }} />
          ))}
          <text x={n(34 + 5 * (cell + GAP) + 3)} y={cell / 2} dy="0.35em" fontSize="12" className="fill-muted">More</text>
        </g>
        {showCount ? (
          <text x={LEFT} y={n(TOP + gridH + 14 + cell / 2)} dy="0.35em" fontSize="12" className="fill-muted">
            {grid.activeDays} active {grid.activeDays === 1 ? 'day' : 'days'}
          </text>
        ) : null}
      </svg>
      <ChartTooltip tip={tip} width={width} />
    </div>
  );
}
