/**
 * Building blocks shared by the chart components: container measuring, the reduced-motion preference, series
 * colours / markers / dashes, the exam figure frame, legend, tooltip and the screen-reader data table.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { cx } from '@/lib/cx';
import { n } from './geometry';
import './charts.css';

/* ------------------------------------------------------------------ hooks */

/**
 * Width of an element in CSS pixels. Charts lay themselves out for the real width (viewBox = pixels), so type
 * stays the same size on a phone and on a desktop instead of shrinking with the drawing.
 */
export function useWidth<T extends HTMLElement>(fallback = 640): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setWidth((prev) => (prev === w ? prev : w));
    };
    read();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(read);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  return [ref, width];
}

function readReducedMotion(): boolean {
  if (typeof document === 'undefined') return false;
  const pref = document.documentElement.dataset.motion;
  if (pref === 'reduce') return true;
  if (pref === 'full') return false;
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** True when the learner (in-app switch on <html data-motion>) or the system asks for less motion. */
export function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = useState(readReducedMotion);
  useEffect(() => {
    const update = () => setReduced(readReducedMotion());
    let media: MediaQueryList | null = null;
    try {
      media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      media?.addEventListener?.('change', update);
    } catch {
      media = null;
    }
    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(update);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    }
    return () => {
      try {
        media?.removeEventListener?.('change', update);
      } catch {
        /* older engines */
      }
      observer?.disconnect();
    };
  }, []);
  return reduced;
}

/* ------------------------------------------------------------------ series encoding */

export const SERIES_COUNT = 8;

/** Colour of series slot `index` (0-based). Slots follow the entity, never its rank. */
export function seriesColor(index: number): string {
  return `var(--c9-s${(((index % SERIES_COUNT) + SERIES_COUNT) % SERIES_COUNT) + 1})`;
}

/** Ink for a label printed inside a fill of that slot. */
export function onSeriesColor(index: number): string {
  return `var(--c9-on-${(((index % SERIES_COUNT) + SERIES_COUNT) % SERIES_COUNT) + 1})`;
}

export const MARKER_SHAPES = ['circle', 'square', 'triangle', 'diamond', 'triangle-down', 'cross'] as const;
export type MarkerShape = (typeof MARKER_SHAPES)[number];

export function markerShape(index: number): MarkerShape {
  return MARKER_SHAPES[index % MARKER_SHAPES.length] ?? 'circle';
}

/** Dash patterns used when a line chart has four or more series, so lines differ without colour. */
const DASHES: (string | undefined)[] = [undefined, '7 4', '2 4', '11 4 2 4', '15 5', '5 3 1 3 1 3'];

export function seriesDash(index: number, seriesCount: number): string | undefined {
  return seriesCount >= 4 ? DASHES[index % DASHES.length] : undefined;
}

/** Path for a marker centred on (x, y). `r` is the radius of the equivalent circle. */
export function markerPath(shape: MarkerShape, x: number, y: number, r: number): string {
  switch (shape) {
    case 'circle':
      return `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
    case 'square': {
      const s = r * 0.9;
      return `M${n(x - s)} ${n(y - s)}h${n(s * 2)}v${n(s * 2)}h${n(-s * 2)}Z`;
    }
    case 'triangle': {
      const s = r * 1.25;
      return `M${n(x)} ${n(y - s)}L${n(x + s * 0.95)} ${n(y + s * 0.72)}H${n(x - s * 0.95)}Z`;
    }
    case 'triangle-down': {
      const s = r * 1.25;
      return `M${n(x)} ${n(y + s)}L${n(x + s * 0.95)} ${n(y - s * 0.72)}H${n(x - s * 0.95)}Z`;
    }
    case 'diamond': {
      const s = r * 1.3;
      return `M${n(x)} ${n(y - s)}L${n(x + s)} ${n(y)}L${n(x)} ${n(y + s)}L${n(x - s)} ${n(y)}Z`;
    }
    case 'cross': {
      const s = r * 1.15;
      const t = r * 0.42;
      return `M${n(x - t)} ${n(y - s)}h${n(t * 2)}v${n(s - t)}h${n(s - t)}v${n(t * 2)}h${n(-(s - t))}v${n(s - t)}h${n(-t * 2)}v${n(-(s - t))}h${n(-(s - t))}v${n(-t * 2)}h${n(s - t)}Z`;
    }
  }
}

/* ------------------------------------------------------------------ legend */

export interface LegendItem {
  label: string;
  color: string;
  /** line = stroke key with its marker (line charts); swatch = filled square (bars, pies). */
  kind: 'line' | 'swatch';
  marker?: MarkerShape;
  dash?: string;
}

export function Legend({ items, className }: { items: readonly LegendItem[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <ul className={cx('flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] leading-tight text-ink', className)}>
      {items.map((item, i) => (
        <li key={`${item.label}-${i}`} className="inline-flex items-center gap-1.5">
          {item.kind === 'line' ? (
            <svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true" className="shrink-0">
              <path d="M1 6H29" fill="none" stroke={item.color} strokeWidth="2" strokeLinecap="round" strokeDasharray={item.dash} />
              <path d={markerPath(item.marker ?? 'circle', 15, 6, 3.6)} fill={item.color} stroke="var(--c9-plot)" strokeWidth="1.25" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
              <rect x="0.5" y="0.5" width="11" height="11" rx="3" fill={item.color} />
            </svg>
          )}
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ tooltip */

export interface TipRow {
  label: string;
  value: string;
  color?: string;
}

export interface Tip {
  /** Anchor in the container's CSS pixels. */
  x: number;
  y: number;
  title?: string;
  rows: TipRow[];
}

/** Floating read-out. It enhances, never gates: every value it shows is also in the screen-reader table. */
export function ChartTooltip({ tip, width }: { tip: Tip | null; width: number }) {
  if (!tip) return null;
  const flip = tip.x > width / 2;
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 min-w-28 max-w-60 rounded-xl border border-line bg-surface px-3 py-2 text-[13px] leading-snug text-ink shadow-raised"
      style={{ left: flip ? undefined : tip.x + 14, right: flip ? width - tip.x + 14 : undefined, top: Math.max(0, tip.y), transform: 'translateY(-50%)' }}
    >
      {tip.title ? <p className="mb-1 font-semibold text-ink">{tip.title}</p> : null}
      <ul className="space-y-0.5">
        {tip.rows.map((row, i) => (
          <li key={`${row.label}-${i}`} className="flex items-center gap-2">
            {row.color ? <span aria-hidden="true" className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: row.color }} /> : null}
            <span className="min-w-0 flex-1 text-muted">{row.label}</span>
            <span className="tabular font-semibold text-ink">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ accessible data table */

export function SrTable({ caption, columns, rows }: { caption: string; columns: readonly string[]; rows: readonly (readonly (string | number)[])[] }) {
  // The visually hidden box is a div: a <table> ignores `width: 1px` and would widen the page on phones.
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={`${c}-${i}`} scope="col">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) =>
                i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}>{cell}</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ exam figure frame */

export interface ExamFigureProps {
  title: string;
  hideTitle?: boolean;
  legend?: ReactNode;
  /** Screen-reader table or description, rendered after the drawing. */
  data?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** The frame every exam visual shares: a typeset title, an optional legend, the drawing, then the data for AT. */
export function ExamFigure({ title, hideTitle, legend, data, className, children }: ExamFigureProps) {
  return (
    <figure className={cx('c9-chart relative m-0 w-full min-w-0 text-ink', className)}>
      {hideTitle ? null : (
        <figcaption className="mb-3 text-balance font-display text-[15px] font-bold leading-snug tracking-tight text-ink sm:text-base">
          {title}
        </figcaption>
      )}
      {legend ? <div className="mb-3">{legend}</div> : null}
      {children}
      {data}
    </figure>
  );
}

/** Pointer position inside an SVG, in viewBox units (the drawing may be scaled by CSS). */
export function svgPoint(event: { clientX: number; clientY: number; currentTarget: Element }, viewWidth: number, viewHeight: number): { x: number; y: number } {
  const svg = event.currentTarget instanceof SVGSVGElement ? event.currentTarget : event.currentTarget.closest('svg');
  const rect = (svg ?? event.currentTarget).getBoundingClientRect();
  const sx = rect.width > 0 ? viewWidth / rect.width : 1;
  const sy = rect.height > 0 ? viewHeight / rect.height : 1;
  return { x: (event.clientX - rect.left) * sx, y: (event.clientY - rect.top) * sy };
}
