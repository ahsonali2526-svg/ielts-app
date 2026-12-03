/**
 * Bar chart for Writing Task 1: grouped (default), stacked and horizontal. Bars are thin with a rounded data end,
 * grow from one honest zero baseline and are separated by a 2px gap in the surface colour, never by outlines.
 * A vertical chart that would be too dense for its width (small phones) is drawn horizontally instead.
 */
import { useMemo, useState, type PointerEvent } from 'react';
import { AxisTitle, CategoryLabels, TICK_SIZE, ValueGrid } from './Axes';
import { layoutXLabels, type XLabelLayout } from './axis';
import { n, roundedBarPath } from './geometry';
import { axisTitle, bandScale, clamp, formatNumber, formatTick, linearScale, niceDomain, type BandScale, type LinearScale, type NiceDomain } from './scale';
import { ChartTooltip, ExamFigure, Legend, SrTable, onSeriesColor, seriesColor, svgPoint, useWidth, type LegendItem } from './shared';
import { maxLineWidth, textWidth, wrapText, type TextStyle } from './text';
import type { BarSpec, ExamChartProps } from './types';

const VALUE_STYLE: TextStyle = { size: 12, weight: 600, tabular: true };
const CAT_STYLE: TextStyle = { size: 12.5 };
const GAP = 2;

interface Bar {
  series: number;
  category: number;
  value: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Which end is rounded; undefined = an inner stacked segment with square ends. */
  end?: 'top' | 'bottom' | 'left' | 'right';
  label?: { text: string; x: number; y: number; anchor: 'start' | 'middle' | 'end'; inside: boolean };
}

interface BarLayout {
  W: number;
  H: number;
  horizontal: boolean;
  stacked: boolean;
  domain: NiceDomain;
  tickLabels: string[];
  value: LinearScale;
  band: BandScale;
  bars: Bar[];
  plot: { x0: number; x1: number; y0: number; y1: number };
  valueTitle: string;
  xLabels?: XLabelLayout;
  /** Vertical bars: top of the category label band. */
  labelTop?: number;
  catLines?: string[][];
  /** Horizontal bars: right edge of the category names (left of the room kept for negative value labels). */
  catX?: number;
  series: { name: string; values: number[] }[];
}

/** Widest value label printed beside a negative bar (0 when there is none). */
function widestNegative(series: readonly { values: number[] }[], labels: readonly (readonly string[])[]): number {
  let widest = 0;
  series.forEach((s, i) => s.values.forEach((v, c) => {
    if (v < 0) widest = Math.max(widest, textWidth(labels[i]?.[c] ?? '', VALUE_STYLE));
  }));
  return widest;
}

function extent(series: { values: number[] }[], count: number, stacked: boolean): [number, number] {
  let lo = 0;
  let hi = 0;
  for (let c = 0; c < count; c += 1) {
    let pos = 0;
    let neg = 0;
    for (const s of series) {
      const v = s.values[c] ?? 0;
      if (stacked) {
        if (v >= 0) pos += v;
        else neg += v;
      } else {
        lo = Math.min(lo, v);
        hi = Math.max(hi, v);
      }
    }
    if (stacked) {
      lo = Math.min(lo, neg);
      hi = Math.max(hi, pos);
    }
  }
  return [lo, hi];
}

const bare = (v: number) => formatNumber(v, { withUnit: false });

export function layoutBars(spec: BarSpec, width: number): BarLayout {
  const W = Math.max(280, Math.round(width));
  const count = spec.categories.length;
  const series = spec.series.map((s) => ({ name: s.name, values: s.values.slice(0, count) }));
  const k = series.length;
  const stacked = Boolean(spec.stacked) && k > 1;
  const slots = stacked ? 1 : k;
  const [lo, hi] = extent(series, count, stacked);
  const valueTitle = axisTitle(spec.yLabel, spec.unit);

  // Would upright bars be slivers at this width? Then lie them down: height is free on a phone, width is not.
  const roughBand = ((W - 60) / count) * 0.74;
  const tooDense = (roughBand - GAP * (slots - 1)) / slots < 6;
  const horizontal = Boolean(spec.horizontal) || tooDense;

  if (!horizontal) {
    const domain = niceDomain(lo, hi, { includeZero: true, maxTicks: W < 480 ? 5 : 6 });
    const tickLabels = domain.ticks.map((t) => formatTick(t, spec.unit, domain.decimals));
    const left = Math.ceil(Math.max(0, ...tickLabels.map((l) => textWidth(l, { size: TICK_SIZE, tabular: true })))) + 10;
    const right = 6;
    const band = bandScale(count, [left, W - right], { paddingInner: slots === 1 ? 0.4 : 0.26, paddingOuter: 0.16 });
    const barW = clamp((band.bandwidth - GAP * (slots - 1)) / slots, 2, stacked ? 46 : k === 1 ? 40 : 28);
    const groupW = barW * slots + GAP * (slots - 1);
    const xLabels = layoutXLabels(spec.categories, band.step, { size: TICK_SIZE });
    const labelStrings = series.map((s) => s.values.map(bare));
    const widest = Math.max(0, ...labelStrings.flat().map((t) => textWidth(t, VALUE_STYLE)));
    const tipLabels = !stacked && widest <= (k === 1 ? band.step - 8 : barW + GAP - 2);
    const top = (valueTitle ? 26 : 8) + (tipLabels ? 12 : 0);
    const plotH = clamp(Math.round(W * 0.5), 220, 330);
    const value = linearScale([domain.min, domain.max], [top + plotH, top]);
    const zero = value(0);
    const bars: Bar[] = [];
    for (let c = 0; c < count; c += 1) {
      const x0 = band.centre(c) - groupW / 2;
      let up = 0;
      let down = 0;
      const lastPos = stacked ? series.map((s) => s.values[c] ?? 0).reduce((acc, v, i) => (v > 0 ? i : acc), -1) : -1;
      const lastNeg = stacked ? series.map((s) => s.values[c] ?? 0).reduce((acc, v, i) => (v < 0 ? i : acc), -1) : -1;
      series.forEach((s, i) => {
        const v = s.values[c] ?? 0;
        const text = labelStrings[i]?.[c] ?? '';
        if (stacked) {
          const from = v >= 0 ? up : down;
          const to = from + v;
          if (v >= 0) up = to;
          else down = to;
          const yA = value(Math.max(from, to));
          const yB = value(Math.min(from, to));
          // The surface gap between segments comes out of each segment's own height.
          const h = Math.max(0, yB - yA - (from !== 0 ? GAP : 0));
          const y = v >= 0 ? yA : yA + (from !== 0 ? GAP : 0);
          const fits = h >= 17 && textWidth(text, VALUE_STYLE) + 6 <= barW;
          bars.push({
            series: i, category: c, value: v, x: x0, y, w: barW, h,
            end: i === lastPos ? 'top' : i === lastNeg ? 'bottom' : undefined,
            label: fits ? { text, x: x0 + barW / 2, y: y + h / 2, anchor: 'middle', inside: true } : undefined,
          });
        } else {
          const x = x0 + i * (barW + GAP);
          const yv = value(v);
          bars.push({
            series: i, category: c, value: v, x, y: Math.min(zero, yv), w: barW, h: Math.abs(zero - yv),
            end: v >= 0 ? 'top' : 'bottom',
            label: tipLabels ? { text, x: x + barW / 2, y: v >= 0 ? yv - 6 : yv + 15, anchor: 'middle', inside: false } : undefined,
          });
        }
      });
    }
    // Labels under negative bars need their own row above the category names.
    const labelTop = top + plotH + 8 + (tipLabels && lo < 0 ? 16 : 0);
    const H = labelTop + xLabels.height + (spec.xLabel ? 26 : 4);
    return { W, H, horizontal, stacked, domain, tickLabels, value, band, bars, plot: { x0: left, x1: W - right, y0: top, y1: top + plotH }, valueTitle, xLabels, labelTop, series };
  }

  // Horizontal: categories down the left (wrapped into a gutter), values along the bottom.
  const domain = niceDomain(lo, hi, { includeZero: true, maxTicks: W < 480 ? 4 : 6 });
  const tickLabels = domain.ticks.map((t) => formatTick(t, spec.unit, domain.decimals));
  const gutterMax = Math.min(W * 0.36, 190);
  const catLines = spec.categories.map((c) => wrapText(c, gutterMax, CAT_STYLE, { maxLines: 3 }));
  const labelStrings = series.map((s) => s.values.map(bare));
  const widest = Math.max(0, ...labelStrings.flat().map((t) => textWidth(t, VALUE_STYLE)));
  const tipLabels = !stacked;
  // Negative bars grow left and print their value beyond the bar end: keep that room clear of the names.
  const negRoom = tipLabels && lo < 0 ? Math.ceil(widestNegative(series, labelStrings)) + 8 : 0;
  const catX = Math.ceil(Math.max(0, ...catLines.map((l) => maxLineWidth(l, CAT_STYLE)))) + 2;
  const left = catX + 10 + negRoom;
  const lastTick = textWidth(tickLabels[tickLabels.length - 1] ?? '', { size: TICK_SIZE, tabular: true });
  const right = Math.ceil(Math.max(tipLabels ? widest + 10 : 0, lastTick / 2 + 2, 8));
  const barH = stacked ? 22 : k === 1 ? 20 : clamp(Math.round(64 / k), 12, 18);
  const groupH = barH * slots + GAP * (slots - 1);
  const lineH = Math.round(CAT_STYLE.size * 1.25);
  const rowH = Math.max(groupH + 16, Math.max(1, ...catLines.map((l) => l.length)) * lineH + 10);
  const top = 6;
  const plotH = rowH * count;
  const band: BandScale = {
    step: rowH, bandwidth: groupH,
    start: (i) => top + rowH * i + (rowH - groupH) / 2,
    centre: (i) => top + rowH * i + rowH / 2,
    indexAt: (p) => clamp(Math.floor((p - top) / rowH), 0, count - 1),
  };
  const value = linearScale([domain.min, domain.max], [left, W - right]);
  const zero = value(0);
  const bars: Bar[] = [];
  for (let c = 0; c < count; c += 1) {
    const y0 = band.start(c);
    let up = 0;
    let down = 0;
    const lastPos = stacked ? series.map((s) => s.values[c] ?? 0).reduce((acc, v, i) => (v > 0 ? i : acc), -1) : -1;
    const lastNeg = stacked ? series.map((s) => s.values[c] ?? 0).reduce((acc, v, i) => (v < 0 ? i : acc), -1) : -1;
    series.forEach((s, i) => {
      const v = s.values[c] ?? 0;
      const text = labelStrings[i]?.[c] ?? '';
      if (stacked) {
        const from = v >= 0 ? up : down;
        const to = from + v;
        if (v >= 0) up = to;
        else down = to;
        const xA = value(Math.min(from, to));
        const xB = value(Math.max(from, to));
        const w = Math.max(0, xB - xA - (from !== 0 ? GAP : 0));
        const x = v >= 0 ? xA + (from !== 0 ? GAP : 0) : xA;
        const fits = w >= textWidth(text, VALUE_STYLE) + 8;
        bars.push({
          series: i, category: c, value: v, x, y: y0, w, h: barH,
          end: i === lastPos ? 'right' : i === lastNeg ? 'left' : undefined,
          label: fits ? { text, x: x + w / 2, y: y0 + barH / 2, anchor: 'middle', inside: true } : undefined,
        });
      } else {
        const y = y0 + i * (barH + GAP);
        const xv = value(v);
        bars.push({
          series: i, category: c, value: v, x: Math.min(zero, xv), y, w: Math.abs(xv - zero), h: barH,
          end: v >= 0 ? 'right' : 'left',
          label: { text, x: v >= 0 ? xv + 6 : xv - 6, y: y + barH / 2, anchor: v >= 0 ? 'start' : 'end', inside: false },
        });
      }
    });
  }
  const H = top + plotH + 8 + TICK_SIZE + (valueTitle ? 28 : 8);
  return { W, H, horizontal, stacked, domain, tickLabels, value, band, bars, plot: { x0: left, x1: W - right, y0: top, y1: top + plotH }, valueTitle, catLines, catX, series };
}

function describe(spec: BarSpec, L: BarLayout): string {
  const kind = L.stacked ? 'Stacked bar chart' : spec.series.length > 1 ? 'Grouped bar chart' : 'Bar chart';
  const unit = axisTitle(spec.yLabel, spec.unit);
  return `${kind}: ${spec.title}. ${spec.categories.length} categories: ${spec.categories.join(', ')}. ${spec.series.length === 1 ? 'One series' : `${spec.series.length} series`}: ${spec.series.map((s) => s.name).join(', ')}${unit ? `. Measured as ${unit}` : ''}.`;
}

export function BarChart({ spec, className, hideTitle, interactive = true }: ExamChartProps<BarSpec>) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const L = useMemo(() => layoutBars(spec, width), [spec, width]);
  const { W, H, plot, band, value } = L;
  const multi = L.series.length > 1;
  const legend: LegendItem[] = L.series.map((s, i) => ({ label: s.name, color: seriesColor(i), kind: 'swatch' }));

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const p = svgPoint(event, W, H);
    const inside = p.x >= (L.horizontal ? 0 : plot.x0) && p.x <= W && p.y >= plot.y0 - 4 && p.y <= (L.horizontal ? plot.y1 : H);
    setActive(inside ? band.indexAt(L.horizontal ? p.y : p.x) : null);
  };

  const total = active === null ? 0 : L.series.reduce((sum, s) => sum + (s.values[active] ?? 0), 0);
  const tip = active === null ? null : {
    x: L.horizontal ? Math.min(W - 40, plot.x0 + (plot.x1 - plot.x0) * 0.5) : band.centre(active),
    y: L.horizontal ? band.centre(active) - band.step * 0.5 - 8 : plot.y0 + (plot.y1 - plot.y0) * 0.3,
    title: spec.categories[active],
    rows: [
      ...L.series.map((s, i) => ({ label: s.name, value: formatNumber(s.values[active] ?? NaN, { unit: spec.unit }), color: seriesColor(i) })),
      ...(L.stacked ? [{ label: 'Total', value: formatNumber(total, { unit: spec.unit }) }] : []),
    ],
  };

  return (
    <ExamFigure
      title={spec.title}
      hideTitle={hideTitle}
      className={className}
      legend={multi ? <Legend items={legend} /> : null}
      data={
        <SrTable
          caption={spec.title}
          columns={[spec.xLabel ?? 'Category', ...L.series.map((s) => s.name)]}
          rows={spec.categories.map((c, i) => [c, ...L.series.map((s) => formatNumber(s.values[i] ?? NaN, { unit: spec.unit }))])}
        />
      }
    >
      <div ref={ref} className="relative">
        <svg
          role="img"
          aria-label={describe(spec, L)}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-pan-y select-none"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onPointerCancel={() => setActive(null)}
        >
          {active !== null ? (
            L.horizontal ? (
              <rect x={0} y={n(band.centre(active) - band.step / 2)} width={W} height={n(band.step)} rx="8" className="fill-surface-2" />
            ) : (
              <rect x={n(band.centre(active) - band.step / 2)} y={plot.y0} width={n(band.step)} height={plot.y1 - plot.y0} rx="8" className="fill-surface-2" />
            )
          ) : null}

          {L.horizontal ? (
            <>
              <ValueGrid ticks={L.domain.ticks} labels={L.tickLabels} pos={value} from={plot.y0} to={plot.y1} orientation="vertical" labelAt={plot.y1 + 8 + TICK_SIZE} />
              {(L.catLines ?? []).map((lines, i) => {
                const lineH = Math.round(CAT_STYLE.size * 1.25);
                const y0 = band.centre(i) - ((lines.length - 1) * lineH) / 2;
                const x = L.catX ?? plot.x0 - 10;
                return (
                  <text key={i} x={n(x)} y={n(y0)} textAnchor="end" fontSize={CAT_STYLE.size} className="fill-ink">
                    {lines.map((line, kk) => (
                      <tspan key={kk} x={n(x)} dy={kk === 0 ? '0.35em' : lineH}>{line}</tspan>
                    ))}
                  </text>
                );
              })}
              <AxisTitle x={(plot.x0 + plot.x1) / 2} y={H - 6} anchor="middle">{L.valueTitle}</AxisTitle>
            </>
          ) : (
            <>
              <AxisTitle x={0} y={12}>{L.valueTitle}</AxisTitle>
              <ValueGrid ticks={L.domain.ticks} labels={L.tickLabels} pos={value} from={plot.x0} to={plot.x1} labelAt={plot.x0 - 8} />
              {L.xLabels ? <CategoryLabels layout={L.xLabels} at={band.centre} top={L.labelTop ?? plot.y1 + 8} /> : null}
              {spec.xLabel ? <AxisTitle x={(plot.x0 + plot.x1) / 2} y={H - 6} anchor="middle">{spec.xLabel}</AxisTitle> : null}
            </>
          )}

          {L.bars.map((b) => (
            <path
              key={`${b.series}-${b.category}`}
              d={b.end ? roundedBarPath(b.x, b.y, b.w, b.h, 4, b.end) : roundedBarPath(b.x, b.y, b.w, b.h, 0, 'top')}
              fill={seriesColor(b.series)}
              opacity={active === null || active === b.category ? 1 : 0.55}
            />
          ))}
          {L.bars.map((b) =>
            b.label ? (
              <text
                key={`t${b.series}-${b.category}`}
                x={n(b.label.x)}
                y={n(b.label.y)}
                dy={b.label.inside || L.horizontal ? '0.35em' : undefined}
                textAnchor={b.label.anchor}
                fontSize={VALUE_STYLE.size}
                fontWeight={600}
                className={b.label.inside ? 'c9-num' : 'c9-num fill-ink'}
                fill={b.label.inside ? onSeriesColor(b.series) : undefined}
              >
                {b.label.text}
              </text>
            ) : null,
          )}
          {/* The zero baseline sits on top of the bars so their square ends meet a crisp line. */}
          {L.horizontal ? (
            <line x1={n(value(0))} x2={n(value(0))} y1={plot.y0} y2={plot.y1} stroke="var(--c9-axis)" strokeWidth="1" shapeRendering="crispEdges" />
          ) : (
            <line x1={plot.x0} x2={plot.x1} y1={n(value(0))} y2={n(value(0))} stroke="var(--c9-axis)" strokeWidth="1" shapeRendering="crispEdges" />
          )}
        </svg>
        <ChartTooltip tip={tip} width={width} />
      </div>
    </ExamFigure>
  );
}
