import { useId } from 'react';
import './art.css';

/** Shared palette for the artwork: the token colours plus the few extra tones illustration needs. */
export const C = {
  ink: 'var(--art-ink)',
  cloud: 'var(--art-cloud)',
  cloud2: 'var(--art-cloud-2)',
  cloudShade: 'var(--art-cloud-shade)',
  cloudLine: 'var(--art-cloud-line)',
  blush: 'var(--art-blush)',
  shadow: 'var(--art-shadow)',
  paper: 'var(--art-paper)',
  paperLine: 'var(--art-paper-line)',
  brand: '#6d5ef5',
  brandLight: '#8b7dff',
  brandDeep: '#4636c9',
  brandPale: '#c9c2ff',
  sky: '#38bdf8',
  skyDeep: '#0ea5e9',
  pink: '#fb7185',
  pinkDeep: '#e11d48',
  sun: '#fbbf24',
  sunLight: '#fde68a',
  sunDeep: '#f59e0b',
  orange: '#fb923c',
  mint: '#34d399',
  mintDeep: '#10b981',
  white: '#ffffff',
} as const;

/** A document-unique id prefix that is safe inside `url(#...)` references (React ids contain punctuation). */
export function useUid(prefix: string): string {
  const raw = useId();
  return `c9${prefix}${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
}

/** `url(#id)` helper. */
export const ref = (id: string): string => `url(#${id})`;

/** Join class names (kept local so the art layer has no dependency on the UI kit). */
export function cls(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export { clamp } from './geom';

/** Small deterministic PRNG (mulberry32) so decorative scatter is stable between renders and in tests. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Four-point sparkle path centred on (cx, cy) with outer radius r. */
export function sparklePath(cx: number, cy: number, r: number): string {
  const k = r * 0.26;
  const f = (n: number) => Number(n.toFixed(2));
  return (
    `M${f(cx)} ${f(cy - r)}Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}` +
    `Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)}Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}` +
    `Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)}Z`
  );
}

/** Five-point star path centred on (cx, cy). */
export function starPath(cx: number, cy: number, outer: number, inner = outer * 0.48): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push(`${(cx + Math.cos(rad) * r).toFixed(2)} ${(cy + Math.sin(rad) * r).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

interface SparkleProps {
  x: number;
  y: number;
  r: number;
  fill?: string;
  opacity?: number;
  className?: string;
}

/** One four-point sparkle, the accent used across all artwork. */
export function Sparkle({ x, y, r, fill = C.sun, opacity, className }: SparkleProps) {
  return <path d={sparklePath(x, y, r)} fill={fill} opacity={opacity} className={className} />;
}

/** A fluffy flat-bottomed cloud outline (three bumps) fitted into the box (x, y, w, h). */
export function cloudPath(x: number, y: number, w: number, h: number): string {
  // Authored on a 100 x 60 grid, then scaled.
  const sx = w / 100;
  const sy = h / 60;
  const p = (px: number, py: number) => `${(x + px * sx).toFixed(1)} ${(y + py * sy).toFixed(1)}`;
  const r = (rx: number) => `${(rx * sx).toFixed(1)} ${(rx * sy).toFixed(1)}`;
  return (
    `M${p(18, 60)}A${r(18)} 0 0 1 ${p(16.1, 24.1)}A${r(24)} 0 0 1 ${p(60.1, 12.9)}` +
    `A${r(17)} 0 0 1 ${p(84.8, 25.1)}A${r(17.5)} 0 0 1 ${p(82.5, 60)}Z`
  );
}
