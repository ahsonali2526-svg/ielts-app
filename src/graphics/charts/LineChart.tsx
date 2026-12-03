/**
 * Line graph for Writing Task 1. Series differ by colour AND marker shape (AND dash pattern from four series up),
 * so the chart still reads in greyscale or with a colour vision deficiency.
 */
import { useMemo, useState, type PointerEvent } from 'react';
import { AxisTitle, CategoryLabels, TICK_SIZE, ValueGrid } from './Axes';
import { layoutXLabels } from './axis';
import { linePath, n, spreadLabels, type Pt } from './geometry';
import { axisTitle, clamp, formatNumber, formatTick, linearScale, niceDomain, pointScale } from './scale';
import { ChartTooltip, ExamFigure, Legend, SrTable, markerPath, markerShape, seriesColor, seriesDash, svgPoint, useWidth, type LegendItem } from './shared';
import { textWidth, type TextStyle } from './text';
import type { ExamChartProps, LineSpec } from './types';

const NAME_STYLE: TextStyle = { size: 12.5, weight: 600 };

export function layoutLine(spec: LineSpec, width: number) {
  const W = Math.max(280, Math.round(width));
  const count = spec.categories.length;
  const series = spec.series.map((s) => ({ name: s.name, values: s.values.slice(0, count) }));
  const values = series.flatMap((s) => s.values);
  const domain = niceDomain(Math.min(...values), Math.max(...values), { maxTicks: W < 480 ? 5 : 6 });
  const tickLabels = domain.ticks.map((t) => formatTick(t, spec.unit, domain.decimals));
  const yTitle = axisTitle(spec.yLabel, spec.unit);
  const nameW = Math.max(0, ...series.map((s) => textWidth(s.name, NAME_STYLE)));
  // Direct end-of-line labels need a gutter: only when the chart is wide enough to spare it.
  const endLabels = series.length > 1 && W >= 560 && nameW <= Math.min(180, W * 0.26);

  let left = Math.ceil(Math.max(0, ...tickLabels.map((l) => textWidth(l, { size: TICK_SIZE, tabular: true })))) + 10;
  let right = endLabels ? Math.ceil(nameW) + 22 : 12;
  const pass = () => {
    const inset = clamp((W - left - right) / count / 2, 10, 26);
    const xs = pointScale(count, [left, W - right], inset);
    const labels = layoutXLabels(spec.categories, xs.step, { size: TICK_SIZE }, { allowThin: true });
    return { inset, xs, labels };
  };
  // First pass sizes the labels; they may need wider margins, so run it again with those.
  const first = pass();
  left = Math.max(left, Math.ceil(first.labels.overhangLeft - first.inset + 2));
  if (!endLabels) right = Math.max(right, Math.ceil(first.labels.overhangRight - first.inset + 2));
  const { xs, labels } = pass();

  const top = yTitle ? 26 : 8;
  const plotH = clamp(Math.round(W * 0.5), 210, 330);
  const labelTop = top + plotH + 9;
  const H = labelTop + labels.height + (spec.xLabel ? 26 : 4);
  const y = linearScale([domain.min, domain.max], [top + plotH, top]);
  const points: Pt[][] = series.map((s) => s.values.map((v, i) => [xs.at(i), y(v)] as const));
  const stride = Math.max(1, Math.ceil(15 / Math.max(1, xs.step)));

  const lastY = points.map((p) => p[p.length - 1]?.[1] ?? top);
  const labelY = endLabels ? spreadLabels(lastY, 15, top + 6, top + plotH - 2) : lastY;
  return { W, H, top, plotH, left, right, labelTop, xs, y, labels, domain, tickLabels, yTitle, series, points, stride, endLabels, lastY, labelY, count };
}

function describe(spec: LineSpec): string {
  const names = spec.series.map((s) => s.name).join(', ');
  const first = spec.categories[0] ?? '';
  const last = spec.categories[spec.categories.length - 1] ?? '';
  const unit = axisTitle(spec.yLabel, spec.unit);
  return `Line graph: ${spec.title}. ${spec.series.length === 1 ? 'One line' : `${spec.series.length} lines`}: ${names}. ${spec.categories.length} points from ${first} to ${last}${unit ? `, measured as ${unit}` : ''}.`;
}

export function LineChart({ spec, className, hideTitle, interactive = true }: ExamChartProps<LineSpec>) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const L = useMemo(() => layoutLine(spec, width), [spec, width]);
  const { W, H, top, plotH, left, right, xs, y } = L;
  const multi = L.series.length > 1;

  const legend: LegendItem[] = L.series.map((s, i) => ({
    label: s.name, color: seriesColor(i), kind: 'line', marker: markerShape(i), dash: seriesDash(i, L.series.length),
  }));

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const p = svgPoint(event, W, H);
    if (p.y < top - 6 || p.y > top + plotH + 10 || p.x < left - 6 || p.x > W - right + 10) setActive(null);
    else setActive(xs.nearest(p.x));
  };

  const tip = active === null ? null : {
    x: xs.at(active),
    y: top + plotH * 0.32,
    title: spec.categories[active],
    rows: L.series.map((s, i) => ({ label: s.name, value: formatNumber(s.values[active] ?? NaN, { unit: spec.unit }), color: seriesColor(i) })),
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
          aria-label={describe(spec)}
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-pan-y select-none"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onPointerCancel={() => setActive(null)}
        >
          <AxisTitle x={0} y={12}>{L.yTitle}</AxisTitle>
          <ValueGrid ticks={L.domain.ticks} labels={L.tickLabels} pos={y} from={left} to={W - right} labelAt={left - 8} />
          <CategoryLabels layout={L.labels} at={xs.at} top={L.labelTop} ticks />
          {spec.xLabel ? <AxisTitle x={(left + W - right) / 2} y={H - 6} anchor="middle">{spec.xLabel}</AxisTitle> : null}

          {active !== null ? (
            <line x1={n(xs.at(active))} x2={n(xs.at(active))} y1={top} y2={top + plotH} stroke="var(--c9-axis)" strokeWidth="1" />
          ) : null}

          {L.points.map((pts, i) => (
            <path key={`l${i}`} d={linePath(pts)} fill="none" stroke={seriesColor(i)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={seriesDash(i, L.series.length)} />
          ))}
          {L.points.map((pts, i) => (
            <g key={`m${i}`} fill={seriesColor(i)} stroke="var(--c9-plot)" strokeWidth="1.5">
              {pts.map(([px, py], k) =>
                k % L.stride === 0 || k === pts.length - 1 || k === active ? (
                  <path key={k} d={markerPath(markerShape(i), px, py, k === active ? 5.5 : 4)} />
                ) : null,
              )}
            </g>
          ))}

          {L.endLabels
            ? L.series.map((s, i) => {
                const lx = xs.at(L.count - 1);
                const ly = L.lastY[i] ?? top;
                const ty = L.labelY[i] ?? ly;
                return (
                  <g key={`e${i}`}>
                    {Math.abs(ty - ly) > 2 ? (
                      <path d={`M${n(lx + 7)} ${n(ly)}L${n(lx + 13)} ${n(ty)}`} stroke={seriesColor(i)} strokeWidth="1" opacity="0.7" fill="none" />
                    ) : null}
                    <text x={n(lx + 16)} y={n(ty)} dy="0.35em" fontSize={NAME_STYLE.size} fontWeight={600} className="fill-ink">{s.name}</text>
                  </g>
                );
              })
            : null}
        </svg>
        <ChartTooltip tip={tip} width={width} />
      </div>
    </ExamFigure>
  );
}
