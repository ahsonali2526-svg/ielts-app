/**
 * Small hand-drawn previews of each Task 1 visual type (line, bar, pie, table, mixed, process, map) on a soft tile.
 * Decorative: the card always names the type in text as well. Colours follow the surrounding skill scope.
 */
import { memo, type ReactNode } from 'react';
import { cx } from '@/ui';

const AXES = <path d="M9 7v29h40" fill="none" className="stroke-line-strong" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />;

const DRAWINGS: Record<string, ReactNode> = {
  line: (
    <>
      {AXES}
      <path d="M13 21l8 2 8-6 8 4 9-5" fill="none" className="stroke-skill-ink/45" strokeWidth={2.25} strokeDasharray="3 3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 31l8-6 8 3 8-12 9-6" fill="none" className="stroke-skill" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={46} cy={10} r={2.6} className="fill-skill stroke-surface" strokeWidth={1.2} />
    </>
  ),
  bar: (
    <>
      {AXES}
      {[
        [13, 22, 'fill-skill'], [19, 14, 'fill-skill/45'], [27, 26, 'fill-skill'], [33, 18, 'fill-skill/45'], [41, 12, 'fill-skill'],
      ].map(([x, h, c]) => (
        <rect key={String(x)} x={Number(x)} y={35 - Number(h)} width={5} height={Number(h)} rx={1.6} className={String(c)} />
      ))}
    </>
  ),
  pie: (
    <>
      <circle cx={28} cy={22} r={15} className="fill-skill/25" />
      <path d="M28 22L28 7A15 15 0 0 1 42.27 26.64Z" className="fill-skill stroke-surface" strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M28 22L42.27 26.64A15 15 0 0 1 23.36 36.27Z" className="fill-skill-ink/55 stroke-surface" strokeWidth={1.5} strokeLinejoin="round" />
      <circle cx={28} cy={22} r={15} fill="none" className="stroke-surface" strokeWidth={1.5} />
    </>
  ),
  table: (
    <>
      <rect x={7} y={7} width={42} height={30} rx={4.5} className="fill-surface stroke-line-strong" strokeWidth={1.75} />
      <path d="M11.5 7h33a4.5 4.5 0 0 1 4.5 4.5V15H7v-3.5A4.5 4.5 0 0 1 11.5 7z" className="fill-skill" />
      <path d="M7 22.5h42M7 29.75h42M21 15v22M35 15v22" className="stroke-line-strong" strokeWidth={1.25} />
      {[[11, 18.75], [25, 18.75], [39, 18.75], [11, 26], [25, 26], [39, 26], [11, 33.25], [25, 33.25], [39, 33.25]].map(([x, y], i) => (
        <rect key={i} x={x} y={(y ?? 0) - 1} width={i % 3 === 0 ? 7 : 6} height={2} rx={1} className={i % 3 === 0 ? 'fill-muted/50' : 'fill-skill/55'} />
      ))}
    </>
  ),
  mixed: (
    <>
      {AXES}
      {[[13, 12], [21, 18], [29, 14], [37, 22]].map(([x, h]) => (
        <rect key={x} x={x} y={35 - (h ?? 0)} width={6} height={h} rx={1.6} className="fill-skill/40" />
      ))}
      <path d="M16 18l8-4 8 6 8-11 7 3" fill="none" className="stroke-skill" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" />
      {[[16, 18], [24, 14], [32, 20], [40, 9]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r={2.2} className="fill-skill stroke-surface" strokeWidth={1.1} />
      ))}
    </>
  ),
  process: (
    <>
      <path d="M44 28c0 7-4 9-16 9s-16-2-16-9" fill="none" className="stroke-skill-ink/40" strokeWidth={1.75} strokeDasharray="2.5 2.5" strokeLinecap="round" />
      <path d="M12 30.5l-2.3-3.4h4.6z" className="fill-skill-ink/45" />
      <circle cx={12} cy={20} r={6.5} className="fill-skill" />
      <circle cx={28} cy={20} r={6.5} className="fill-skill/70" />
      <circle cx={44} cy={20} r={6.5} className="fill-skill/40" />
      <path d="M19.5 20h3.5M35.5 20h3.5" className="stroke-skill-ink" strokeWidth={2} strokeLinecap="round" />
      <path d="M23.4 17.6l2.4 2.4-2.4 2.4M39.4 17.6l2.4 2.4-2.4 2.4" fill="none" className="stroke-skill-ink" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.6 20.2l1.7 1.7 3.2-3.4" fill="none" className="stroke-surface" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  map: (
    <>
      <rect x={6} y={6} width={44} height={32} rx={5} className="fill-skill/12 stroke-line-strong" strokeWidth={1.5} />
      <path d="M6 29c10-5 17 4 27-1s12-8 17-8" fill="none" className="stroke-surface" strokeWidth={5} strokeLinecap="round" />
      <path d="M6 29c10-5 17 4 27-1s12-8 17-8" fill="none" className="stroke-line-strong" strokeWidth={1} strokeDasharray="2 2.5" />
      <rect x={11} y={10} width={11} height={8} rx={1.8} className="fill-skill" />
      <rect x={34} y={29} width={10} height={6} rx={1.6} className="fill-skill/55" />
      <circle cx={37} cy={13} r={3.6} className="fill-good/70" />
      <circle cx={43} cy={15} r={2.8} className="fill-good/55" />
      <path d="M24 33.5c-2.6-3-4-4.9-4-6.6a4 4 0 0 1 8 0c0 1.7-1.4 3.6-4 6.6z" className="fill-bad/80 stroke-surface" strokeWidth={1} />
    </>
  ),
};

export interface VisualThumbProps {
  type: string;
  /** Tile size in px (default 56). */
  size?: number;
  className?: string;
}

export const VisualThumb = memo(function VisualThumb({ type, size = 56, className }: VisualThumbProps) {
  const drawing = DRAWINGS[type] ?? DRAWINGS.bar;
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={cx('grid shrink-0 place-items-center rounded-2xl border border-skill/15 bg-skill-soft', className)}>
      <svg viewBox="0 0 56 44" width={Math.round(size * 0.78)} height={Math.round(size * 0.78 * (44 / 56))} focusable="false">
        {drawing}
      </svg>
    </span>
  );
});
