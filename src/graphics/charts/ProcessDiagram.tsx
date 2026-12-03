/**
 * Process diagram for Writing Task 1. "linear" snakes numbered step cards across the page; "cycle" sets them round
 * a ring with curved arrows (or, where a ring cannot fit, in a column with a return arrow). Everything is drawn in
 * one SVG from a pure layout (processLayout.ts), so arrows always meet their cards exactly.
 */
import { useMemo } from 'react';
import { n } from './geometry';
import { Glyph, PROCESS_ICON_PATHS, processIconPath } from './icons';
import { CARD_PAD, DETAIL_LINE, DETAIL_STYLE, ICON_TILE, LABEL_LINE, LABEL_STYLE, layoutProcess, type Arrow, type StepCard } from './processLayout';
import { ExamFigure, useWidth } from './shared';
import type { ExamChartProps, ProcessSpec } from './types';

const ACCENT = 'var(--c9-s1)';

function Card({ card, step }: { card: StepCard; step: ProcessSpec['steps'][number] }) {
  const centred = card.variant === 'centred';
  const tileX = centred ? card.x + card.w / 2 - ICON_TILE / 2 : card.x + CARD_PAD;
  const tileY = card.y + CARD_PAD;
  const textX = card.variant === 'wide' ? tileX + ICON_TILE + 12 : centred ? card.x + card.w / 2 : card.x + CARD_PAD;
  const textH = card.labelLines.length * LABEL_LINE + (card.detailLines.length ? 4 + card.detailLines.length * DETAIL_LINE : 0);
  // Wide cards centre the text block against the icon tile; the others start it under the tile.
  const textTop = card.variant === 'wide' ? card.y + (card.h - textH) / 2 : tileY + ICON_TILE + 10;
  const anchor = centred ? 'middle' : 'start';
  const known = step.icon !== undefined && step.icon in PROCESS_ICON_PATHS;
  return (
    <g>
      <rect x={n(card.x)} y={n(card.y)} width={n(card.w)} height={n(card.h)} rx="16" className="fill-surface-2 stroke-line" strokeWidth="1" />
      <rect x={n(tileX)} y={n(tileY)} width={ICON_TILE} height={ICON_TILE} rx="11" fill={ACCENT} opacity="0.13" />
      {known ? (
        <Glyph d={processIconPath(step.icon)} x={tileX + 8} y={tileY + 8} size={ICON_TILE - 16} color={ACCENT} strokeWidth={1.9} />
      ) : (
        <circle cx={n(tileX + ICON_TILE / 2)} cy={n(tileY + ICON_TILE / 2)} r="4" fill={ACCENT} opacity="0.7" />
      )}
      <circle cx={n(tileX)} cy={n(tileY)} r="10.5" fill="var(--c9-step)" stroke="var(--surface-2)" strokeWidth="2" />
      <text x={n(tileX)} y={n(tileY)} dy="0.35em" textAnchor="middle" fontSize="11.5" fontWeight={800} fill="var(--c9-on-step)" className="c9-num">
        {card.index + 1}
      </text>
      <text x={n(textX)} y={n(textTop)} textAnchor={anchor} fontSize={LABEL_STYLE.size} fontWeight={700} className="fill-ink">
        {card.labelLines.map((line, i) => (
          <tspan key={i} x={n(textX)} dy={i === 0 ? LABEL_LINE - 4.5 : LABEL_LINE}>{line}</tspan>
        ))}
      </text>
      {card.detailLines.length ? (
        <text x={n(textX)} y={n(textTop + card.labelLines.length * LABEL_LINE + 4)} textAnchor={anchor} fontSize={DETAIL_STYLE.size} className="fill-muted">
          {card.detailLines.map((line, i) => (
            <tspan key={i} x={n(textX)} dy={i === 0 ? DETAIL_LINE - 4.5 : DETAIL_LINE}>{line}</tspan>
          ))}
        </text>
      ) : null}
    </g>
  );
}

function ArrowMark({ arrow }: { arrow: Arrow }) {
  return (
    <g>
      <path d={arrow.d} fill="none" className="stroke-muted" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1.5 0L-8 -4.8L-8 4.8Z" className="fill-muted" transform={`translate(${n(arrow.tip.x)} ${n(arrow.tip.y)}) rotate(${n(arrow.tip.angle)})`} />
    </g>
  );
}

function describe(spec: ProcessSpec): string {
  const steps = spec.steps.map((s, i) => `${i + 1}, ${s.label}`).join('; ');
  return `Process diagram: ${spec.title}. ${spec.steps.length} steps${spec.layout === 'cycle' ? ' in a repeating cycle' : ' in order'}: ${steps}.`;
}

export function ProcessDiagram({ spec, className, hideTitle }: ExamChartProps<ProcessSpec>) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const L = useMemo(() => layoutProcess(spec.steps, spec.layout, width), [spec, width]);
  return (
    <ExamFigure
      title={spec.title}
      hideTitle={hideTitle}
      className={className}
      data={
        <ol className="sr-only">
          {spec.steps.map((s, i) => (
            <li key={i}>{s.label}{s.detail ? `: ${s.detail}` : ''}</li>
          ))}
          {spec.layout === 'cycle' ? <li>The cycle then starts again at step 1.</li> : null}
        </ol>
      }
    >
      <div ref={ref}>
        <svg role="img" aria-label={describe(spec)} viewBox={`0 0 ${L.width} ${L.height}`} className="h-auto w-full">
          {L.mode === 'ring' && L.centre && L.ring ? (
            <ellipse cx={n(L.centre.x)} cy={n(L.ring.cy)} rx={n(L.ring.rx)} ry={n(L.ring.ry)} fill="none" className="stroke-line-strong" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
          ) : null}
          {L.mode === 'ring' && L.centre ? (
            <g className="text-faint">
              <Glyph d={PROCESS_ICON_PATHS.recycle} x={L.centre.x - 15} y={L.centre.y - 24} size={30} strokeWidth={1.6} />
              <text x={n(L.centre.x)} y={n(L.centre.y + 24)} textAnchor="middle" fontSize="12" fontWeight={600} className="fill-muted">Repeats</text>
            </g>
          ) : null}
          {L.arrows.map((a, i) => (
            <ArrowMark key={i} arrow={a} />
          ))}
          {L.cards.map((card) => {
            const step = spec.steps[card.index];
            return step ? <Card key={card.index} card={card} step={step} /> : null;
          })}
        </svg>
      </div>
    </ExamFigure>
  );
}
