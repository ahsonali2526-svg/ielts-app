/**
 * Pie charts for Writing Task 1: one to three pies side by side (stacked on narrow screens) with one shared legend.
 * A label keeps the same colour in every pie. Percentages sit inside slices that have room; small slices get a
 * leader line to a label outside. Slices are separated by a 2px gap in the surface colour.
 */
import { useMemo, useState } from 'react';
import { n, pieSlices, polar, roundedPercents, sectorPath, spreadLabels } from './geometry';
import { clamp, formatNumber } from './scale';
import { ChartTooltip, ExamFigure, Legend, SrTable, onSeriesColor, seriesColor, useWidth, type LegendItem, type Tip } from './shared';
import { textWidth, type TextStyle } from './text';
import type { ExamChartProps, PieSpec } from './types';

const PCT_STYLE: TextStyle = { size: 12.5, weight: 700, tabular: true };
const OUT_STYLE: TextStyle = { size: 12, weight: 600, tabular: true };
const OUT_MARGIN = 40;

interface SliceLayout {
  index: number;
  slot: number;
  label: string;
  value: number;
  text: string;
  path: string;
  mid: number;
  inside?: { x: number; y: number };
  outside?: { x: number; y: number; anchor: 'start' | 'end'; elbow: string };
}

/** Percent text for each slice. Values that are already percentages (unit % or none) print as written. */
export function slicePercents(values: readonly number[], unit: string | undefined): string[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  const asWritten = (!unit || unit === '%') && Math.abs(total - 100) < 0.75;
  if (asWritten) return values.map((v) => `${formatNumber(v, { withUnit: false })}%`);
  return roundedPercents(values).map((p) => `${p}%`);
}

export function layoutPie(pie: PieSpec['pies'][number], unit: string | undefined, slotOf: (label: string) => number, size: number, outsideRoom: boolean) {
  const cx = size / 2;
  const margin = outsideRoom ? OUT_MARGIN : 8;
  const r = size / 2 - margin;
  const cy = r + (outsideRoom ? 22 : 8);
  const height = cy + r + (outsideRoom ? 22 : 8);
  const values = pie.slices.map((s) => s.value);
  const slices = pieSlices(values);
  const texts = slicePercents(values, unit);
  const out: SliceLayout[] = slices.map((s, i) => {
    const label = pie.slices[i]?.label ?? '';
    const text = texts[i] ?? '';
    const base: SliceLayout = { index: i, slot: slotOf(label), label, value: s.value, text, path: s.fraction > 0 ? sectorPath(cx, cy, r, 0, s.start, s.end) : '', mid: s.mid };
    if (s.fraction <= 0) return base;
    // Inside only when the text fits the arc at the label radius with air on both sides.
    const lr = r * 0.66;
    const arc = ((s.end - s.start) * Math.PI) / 180 * lr;
    if (arc >= textWidth(text, PCT_STYLE) + 10 && (s.end - s.start) >= 16) {
      const [x, y] = polar(cx, cy, lr, s.mid);
      return { ...base, inside: { x, y } };
    }
    return { ...base, outside: { x: 0, y: 0, anchor: s.mid % 360 < 180 ? 'start' : 'end', elbow: '' } };
  });
  // Outside labels: keep each side sorted top to bottom and at least a line apart.
  for (const side of ['start', 'end'] as const) {
    const group = out.filter((s) => s.outside?.anchor === side);
    if (group.length === 0) continue;
    const wantY = group.map((s) => polar(cx, cy, r + 16, s.mid)[1]);
    const ys = spreadLabels(wantY, 15, 8, height - 8);
    group.forEach((s, i) => {
      if (!s.outside) return;
      const y = ys[i] ?? wantY[i] ?? cy;
      const [ex, ey] = polar(cx, cy, r + 2, s.mid);
      const [kx, ky] = polar(cx, cy, r + 10, s.mid);
      const tx = side === 'start' ? Math.max(kx + 4, cx + 6) : Math.min(kx - 4, cx - 6);
      s.outside = { anchor: side, x: tx + (side === 'start' ? 3 : -3), y, elbow: `M${n(ex)} ${n(ey)}L${n(kx)} ${n(ky)}L${n(tx)} ${n(y)}` };
    });
  }
  return { size, height, cx, cy, r, slices: out };
}

function describe(spec: PieSpec): string {
  const pies = spec.pies.map((p) => `${p.title}: ${p.slices.map((s, i) => `${s.label} ${slicePercents(p.slices.map((x) => x.value), spec.unit)[i] ?? ''}`).join(', ')}`);
  return `${spec.pies.length === 1 ? 'Pie chart' : `${spec.pies.length} pie charts`}: ${spec.title}. ${pies.join('. ')}.`;
}

/** Legend with figures for a single pie set beside it: swatch, name, share (and the raw value when it is not a %). */
function SideLegend({ spec }: { spec: PieSpec }) {
  const pie = spec.pies[0];
  if (!pie) return null;
  const pcts = slicePercents(pie.slices.map((s) => s.value), spec.unit);
  const raw = Boolean(spec.unit && spec.unit !== '%');
  return (
    <ul className="m-0 min-w-0 max-w-64 flex-1 list-none space-y-2 p-0 text-sm">
      {pie.slices.map((slice, i) => (
        <li key={`${slice.label}-${i}`} className="flex items-center gap-2.5 border-b border-line pb-2 last:border-b-0 last:pb-0">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
            <rect x="0.5" y="0.5" width="11" height="11" rx="3" fill={seriesColor(i)} />
          </svg>
          <span className="min-w-0 flex-1 text-ink">{slice.label}</span>
          {raw ? <span className="tabular text-muted">{formatNumber(slice.value, { unit: spec.unit })}</span> : null}
          <span className="tabular w-12 text-right font-display font-bold text-ink">{pcts[i]}</span>
        </li>
      ))}
    </ul>
  );
}

export function PieChart({ spec, className, hideTitle, interactive = true }: ExamChartProps<PieSpec>) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<(Tip & { key: string }) | null>(null);

  const model = useMemo(() => {
    // One slot per label across all pies, in order of first appearance: colour follows the entity.
    const labels: string[] = [];
    for (const pie of spec.pies) for (const s of pie.slices) if (!labels.includes(s.label)) labels.push(s.label);
    const slotOf = (label: string) => Math.max(0, labels.indexOf(label));
    const W = Math.max(260, width);
    const gap = 20;
    // Side by side from about 440px; a stack of several pies on a phone is kept a little smaller so the set
    // stays scannable.
    const cols = clamp(Math.floor((W + gap) / (210 + gap)), 1, spec.pies.length);
    const cell = (W - gap * (cols - 1)) / cols;
    // A single pie in a wide frame keeps its legend beside it, with the figures, like a textbook plate.
    const side = spec.pies.length === 1 && W >= 540;
    const size = side ? Math.round(clamp(W * 0.5, 260, 340)) : Math.round(clamp(cell, 200, spec.pies.length === 1 ? 340 : cols === 1 ? 280 : 320));
    const probe = spec.pies.map((p) => layoutPie(p, spec.unit, slotOf, size, false));
    const outsideRoom = probe.some((p) => p.slices.some((s) => s.outside));
    const pies = spec.pies.map((p) => layoutPie(p, spec.unit, slotOf, size, outsideRoom));
    return { labels, cols, gap, size, pies, side };
  }, [spec, width]);

  const legend: LegendItem[] = model.labels.map((label, i) => ({ label, color: seriesColor(i), kind: 'swatch' }));
  const columns = ['Category', ...spec.pies.map((p) => p.title)];
  const rows = model.labels.map((label) => [
    label,
    ...spec.pies.map((p) => {
      const idx = p.slices.findIndex((s) => s.label === label);
      if (idx < 0) return 'none';
      const pct = slicePercents(p.slices.map((s) => s.value), spec.unit)[idx] ?? '';
      const raw = spec.unit && spec.unit !== '%' ? ` (${formatNumber(p.slices[idx]?.value ?? 0, { unit: spec.unit })})` : '';
      return `${pct}${raw}`;
    }),
  ]);

  return (
    <ExamFigure title={spec.title} hideTitle={hideTitle} className={className} legend={model.side ? null : <Legend items={legend} />} data={<SrTable caption={spec.title} columns={columns} rows={rows} />}>
      <div ref={ref} className="relative">
        <div
          role="img"
          aria-label={describe(spec)}
          className={model.side ? 'flex items-center justify-center gap-10' : 'grid justify-items-center'}
          style={model.side ? undefined : { gridTemplateColumns: `repeat(${model.cols}, minmax(0, 1fr))`, gap: model.gap }}
        >
          {model.pies.map((pie, p) => {
            const title = spec.pies[p]?.title ?? '';
            return (
              <div key={p} className="w-full" style={{ maxWidth: pie.size }}>
                <p className="mb-1 text-center font-display text-sm font-bold text-ink">{title}</p>
                <svg viewBox={`0 0 ${pie.size} ${n(pie.height)}`} className="h-auto w-full select-none" aria-hidden="true" onPointerLeave={() => setTip(null)}>
                  {/* Every slice zero: an empty outline keeps the pie's place instead of a blank gap. */}
                  {pie.slices.every((s) => !s.path) ? (
                    <circle cx={n(pie.cx)} cy={n(pie.cy)} r={n(pie.r)} fill="none" stroke="var(--c9-axis)" strokeWidth="1.5" strokeDasharray="3 5" />
                  ) : null}
                  {pie.slices.map((s) => {
                    if (!s.path) return null;
                    const key = `${p}-${s.index}`;
                    const lifted = tip?.key === key;
                    const [dx, dy] = lifted ? polar(0, 0, 4, s.mid) : [0, 0];
                    return (
                      <path
                        key={key}
                        d={s.path}
                        fill={seriesColor(s.slot)}
                        stroke="var(--c9-plot)"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        transform={lifted ? `translate(${n(dx)} ${n(dy)})` : undefined}
                        style={{ transition: 'transform 140ms ease' }}
                        onPointerMove={interactive ? (event) => {
                          const host = ref.current?.getBoundingClientRect();
                          if (!host) return;
                          const raw = spec.unit && spec.unit !== '%' ? formatNumber(s.value, { unit: spec.unit }) : null;
                          setTip({
                            key,
                            x: event.clientX - host.left,
                            y: event.clientY - host.top - 18,
                            title: spec.pies.length > 1 ? title : undefined,
                            rows: [{ label: s.label, value: raw ? `${raw} (${s.text})` : s.text, color: seriesColor(s.slot) }],
                          });
                        } : undefined}
                      />
                    );
                  })}
                  {pie.slices.map((s) =>
                    s.inside ? (
                      <text key={`i${s.index}`} x={n(s.inside.x)} y={n(s.inside.y)} dy="0.35em" textAnchor="middle" fontSize={PCT_STYLE.size} fontWeight={700} fill={onSeriesColor(s.slot)} className="c9-num pointer-events-none">
                        {s.text}
                      </text>
                    ) : s.outside ? (
                      <g key={`o${s.index}`} className="pointer-events-none">
                        <path d={s.outside.elbow} fill="none" stroke="var(--c9-axis)" strokeWidth="1" />
                        <text x={n(s.outside.x)} y={n(s.outside.y)} dy="0.35em" textAnchor={s.outside.anchor} fontSize={OUT_STYLE.size} fontWeight={600} className="c9-num fill-ink">
                          {s.text}
                        </text>
                      </g>
                    ) : null,
                  )}
                </svg>
              </div>
            );
          })}
          {model.side ? <SideLegend spec={spec} /> : null}
        </div>
        <ChartTooltip tip={tip} width={width} />
      </div>
    </ExamFigure>
  );
}
