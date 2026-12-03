/** SVG axis furniture shared by the line and bar charts: value gridlines with tick labels, and category labels. */
import type { XLabelLayout } from './axis';
import { n } from './geometry';

export const TICK_SIZE = 12;
export const AXIS_TITLE_SIZE = 12;

interface ValueGridProps {
  ticks: readonly number[];
  labels: readonly string[];
  /** Position of a tick value along the value axis. */
  pos: (value: number) => number;
  /** Extent of the gridlines across the plot. */
  from: number;
  to: number;
  /** horizontal = lines run left to right (vertical bars, lines); vertical = lines run top to bottom (horizontal bars). */
  orientation?: 'horizontal' | 'vertical';
  /** Where tick labels sit: x of their right edge (horizontal) or y of their baseline (vertical). */
  labelAt: number;
}

/** Hairline gridlines, solid and recessive, with the zero line (or the axis floor) one step stronger. */
export function ValueGrid({ ticks, labels, pos, from, to, orientation = 'horizontal', labelAt }: ValueGridProps) {
  const base = ticks.includes(0) ? 0 : ticks[0];
  return (
    <g>
      {ticks.map((t, i) => {
        const p = pos(t);
        const strong = t === base;
        const stroke = strong ? 'var(--c9-axis)' : 'var(--c9-grid)';
        return orientation === 'horizontal' ? (
          <g key={t}>
            <line x1={n(from)} x2={n(to)} y1={n(p)} y2={n(p)} stroke={stroke} strokeWidth="1" shapeRendering="crispEdges" />
            <text x={n(labelAt)} y={n(p)} dy="0.35em" textAnchor="end" fontSize={TICK_SIZE} className="c9-num fill-muted">{labels[i]}</text>
          </g>
        ) : (
          <g key={t}>
            <line y1={n(from)} y2={n(to)} x1={n(p)} x2={n(p)} stroke={stroke} strokeWidth="1" shapeRendering="crispEdges" />
            <text x={n(p)} y={n(labelAt)} textAnchor="middle" fontSize={TICK_SIZE} className="c9-num fill-muted">{labels[i]}</text>
          </g>
        );
      })}
    </g>
  );
}

interface CategoryLabelsProps {
  layout: XLabelLayout;
  /** Centre x of category i. */
  at: (index: number) => number;
  /** y of the top of the label band. */
  top: number;
  /** Draw a small tick at every category (line charts). */
  ticks?: boolean;
}

export function CategoryLabels({ layout, at, top, ticks = false }: CategoryLabelsProps) {
  return (
    <g>
      {layout.lines.map((lines, i) => {
        const x = at(i);
        const shown = layout.show[i] ?? true;
        return (
          <g key={i}>
            {ticks ? <line x1={n(x)} x2={n(x)} y1={n(top - 8)} y2={n(top - 8 + (shown ? 5 : 3))} stroke="var(--c9-axis)" strokeWidth="1" /> : null}
            {!shown ? null : layout.kind === 'angled' ? (
              <text transform={`translate(${n(x + 3)} ${n(top + 2)}) rotate(${-layout.angle})`} textAnchor="end" dy="0.7em" fontSize={TICK_SIZE} className="fill-muted">
                {lines[0]}
              </text>
            ) : (
              <text x={n(x)} y={n(top)} textAnchor="middle" fontSize={TICK_SIZE} className="fill-muted">
                {lines.map((line, k) => (
                  <tspan key={k} x={n(x)} dy={k === 0 ? '0.9em' : layout.lineHeight}>{line}</tspan>
                ))}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Small muted axis title. */
export function AxisTitle({ x, y, anchor = 'start', children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; children: string }) {
  if (!children) return null;
  return (
    <text x={n(x)} y={n(y)} textAnchor={anchor} fontSize={AXIS_TITLE_SIZE} fontWeight={600} className="fill-muted">
      {children}
    </text>
  );
}
