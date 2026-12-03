/**
 * A plan or map drawn from a declarative MapSpec: listening map-labelling questions and Writing Task 1 maps.
 *
 * The drawing is SVG; the letter badges (A-J) are an HTML overlay so that, when `onLetterClick` is given, they are
 * real <button>s: focusable, operable with Enter and Space, and large enough to tap.
 */
import { useId, useMemo } from 'react';
import { cx } from '@/lib/cx';
import { n } from './geometry';
import { describeMap, layoutMap, type MapLabel, type MapLayout } from './mapLayout';
import { MapPatterns, MapShapes } from './MapShapes';
import { useWidth } from './shared';
import type { MapSpec, MapsSpec } from './types';

export interface MapDiagramProps {
  spec: MapSpec;
  /** Show the A-J answer positions (default true). Turn off to use a lettered map as a plain picture. */
  showLetters?: boolean;
  /** The currently selected letter. */
  highlightLetter?: string;
  /** Makes the letters buttons. */
  onLetterClick?: (letter: string) => void;
  /** Review mode: letter -> the name to reveal beside that letter. */
  answers?: Record<string, string>;
  /** Accessible name. Defaults to a description built from the map's labels. */
  label?: string;
  className?: string;
}

const TONE: Record<MapLabel['tone'], string> = {
  ink: 'var(--c9-map-ink)',
  muted: 'var(--c9-map-muted)',
  road: 'var(--c9-map-muted)',
  water: 'var(--c9-map-water-ink)',
  area: 'var(--c9-map-area-ink)',
};

function LabelText({ label }: { label: MapLabel }) {
  const halo = label.halo === 'none' ? undefined : label.haloColor ?? (label.halo === 'road' ? 'var(--c9-map-road)' : 'var(--c9-map-halo)');
  const y0 = label.y - ((label.lines.length - 1) * label.lineHeight) / 2;
  const text = (
    <text
      textAnchor="middle"
      fontSize={n(label.size)}
      fontWeight={label.weight}
      fontStyle={label.italic ? 'italic' : undefined}
      letterSpacing={label.kind === 'line' ? '0.02em' : undefined}
      fill={TONE[label.tone]}
      stroke={halo}
      strokeWidth={halo ? 3.5 : undefined}
      transform={label.angle ? `rotate(${n(label.angle)} ${n(label.x)} ${n(label.y)})` : undefined}
    >
      {label.lines.map((line, i) => (
        <tspan key={i} x={n(label.x)} y={n(y0 + i * label.lineHeight)} dy="0.35em">{line}</tspan>
      ))}
    </text>
  );
  if (label.kind !== 'answer') return text;
  // A revealed answer sits in a pill so it reads as feedback, not as part of the original map.
  const b = label.box;
  return (
    <g>
      <rect x={n(b.x + 1)} y={n(b.y + 2)} width={n(b.w - 2)} height={n(b.h - 4)} rx={n(Math.min(11, (b.h - 4) / 2))} className="fill-surface stroke-good" strokeWidth="1.5" />
      {text}
    </g>
  );
}

/** Review answers listed under the map, for small screens where pills on the map would collide. */
function AnswerList({ badges, answers, highlight }: { badges: readonly { letter: string }[]; answers: Record<string, string>; highlight?: string }) {
  const rows = badges.filter((b) => answers[b.letter]);
  if (rows.length === 0) return null;
  return (
    <ol aria-label="Answers" className="mt-3 grid list-none grid-cols-2 gap-1.5 p-0">
      {rows.map((b) => (
        <li
          key={b.letter}
          className={cx(
            'flex min-h-10 min-w-0 items-center gap-2 rounded-2xl border px-2 py-1.5 text-[13px] font-semibold leading-tight text-ink',
            b.letter === highlight ? 'border-good bg-good-soft' : 'border-line bg-surface',
          )}
        >
          <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand font-display text-xs font-extrabold text-on-brand">{b.letter}</span>
          <span className="sr-only">Position {b.letter}: </span>
          <span className="min-w-0">{answers[b.letter]}</span>
        </li>
      ))}
    </ol>
  );
}

function Compass({ at }: { at: NonNullable<MapLayout['compass']> }) {
  const { x, y, r } = at;
  const k = r * 0.3;
  return (
    <g>
      <circle cx={n(x)} cy={n(y)} r={n(r)} fill="var(--c9-map-icon-bg)" stroke="var(--c9-map-building-edge)" strokeWidth="1.2" />
      <path d={`M${n(x)} ${n(y - r + 3)}L${n(x + k)} ${n(y)}H${n(x - k)}Z`} className="fill-bad" />
      <path d={`M${n(x)} ${n(y + r - 3)}L${n(x + k)} ${n(y)}H${n(x - k)}Z`} fill="var(--c9-map-building-edge)" />
      <text x={n(x)} y={n(y - r - 5)} textAnchor="middle" fontSize="12" fontWeight={800} fill="var(--c9-map-ink)" stroke="var(--c9-map-halo)" strokeWidth="3">N</text>
    </g>
  );
}

export function MapDiagram({ spec, showLetters = true, highlightLetter, onLetterClick, answers, label, className }: MapDiagramProps) {
  const [ref, width] = useWidth<HTMLDivElement>(600);
  const uid = `c9m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const L = useMemo(() => layoutMap(spec, width, { showLetters, answers }), [spec, width, showLetters, answers]);
  const here = spec.features.find((f) => f.kind === 'you-are-here');
  const interactive = Boolean(onLetterClick) && L.badges.length > 0;
  const name = label ?? describeMap(spec, showLetters);
  const badges = [...L.badges].sort((a, b) => a.letter.localeCompare(b.letter));
  const badgeStyle = (b: (typeof badges)[number]) => ({ left: `${b.left}%`, top: `${b.top}%`, width: L.badgeSize, height: L.badgeSize, fontSize: Math.round(L.badgeSize * 0.5) });
  // Pills drawn on the map are invisible to assistive technology, so a picture-only map reads them out here.
  const revealed = answers && L.answersInline && !interactive
    ? ` Answers: ${badges.filter((b) => answers[b.letter]).map((b) => `${b.letter}, ${answers[b.letter] ?? ''}`).join('; ')}.`
    : '';

  return (
    <div className={cx('c9-chart w-full', className)}>
      <div
        ref={ref}
        className="relative w-full"
        role={interactive ? 'group' : 'img'}
        aria-label={interactive ? `${name} Choose a letter.` : `${name}${revealed}`}
      >
        <svg viewBox={`0 0 ${L.width} ${L.height}`} className="h-auto w-full select-none" aria-hidden="true">
          <defs>
            <clipPath id={`${uid}-clip`}>
              <rect x="0.5" y="0.5" width={L.width - 1} height={L.height - 1} rx="18" />
            </clipPath>
          </defs>
          <MapPatterns id={uid} />
          <g clipPath={`url(#${uid}-clip)`}>
            <rect width={L.width} height={L.height} fill="var(--c9-map-land)" />
            <MapShapes spec={spec} layout={L} patternId={uid} />
          </g>
          <rect x="0.5" y="0.5" width={L.width - 1} height={L.height - 1} rx="18" fill="none" stroke="var(--c9-map-frame)" strokeWidth="1" />

          {L.labels.map((l) => (
            <LabelText key={l.key} label={l} />
          ))}

          {here && here.kind === 'you-are-here' ? (
            <g>
              <circle className="c9-ping fill-bad" cx={n(here.x * L.scale)} cy={n(here.y * L.scale)} r="7" />
              <circle cx={n(here.x * L.scale)} cy={n(here.y * L.scale)} r="6" className="fill-bad" stroke="var(--c9-map-icon-bg)" strokeWidth="2.5" />
            </g>
          ) : null}
          {L.compass ? <Compass at={L.compass} /> : null}
        </svg>

        {badges.map((b) =>
          onLetterClick ? (
            <button
              key={b.letter}
              type="button"
              className="c9-letter"
              style={badgeStyle(b)}
              data-selected={b.letter === highlightLetter}
              aria-pressed={b.letter === highlightLetter}
              aria-label={answers?.[b.letter] ? `Position ${b.letter}: ${answers[b.letter]}` : `Position ${b.letter}`}
              onClick={() => onLetterClick(b.letter)}
            >
              {b.letter}
            </button>
          ) : (
            <span key={b.letter} className="c9-letter" style={badgeStyle(b)} data-selected={b.letter === highlightLetter} aria-hidden="true">
              {b.letter}
            </span>
          ),
        )}
      </div>
      {answers && !L.answersInline ? <AnswerList badges={badges} answers={answers} highlight={highlightLetter} /> : null}
    </div>
  );
}

/** One or two maps with captions: side by side on desktop, stacked on phones. */
export function MapsView({ spec, className, hideTitle }: { spec: MapsSpec; className?: string; hideTitle?: boolean }) {
  return (
    <figure className={cx('c9-chart m-0 w-full min-w-0', className)}>
      {hideTitle ? null : (
        <figcaption className="mb-3 text-balance font-display text-[15px] font-bold leading-snug tracking-tight text-ink sm:text-base">{spec.title}</figcaption>
      )}
      <div className={cx('grid gap-5', spec.maps.length > 1 && 'md:grid-cols-2')}>
        {spec.maps.map((m, i) => (
          <div key={i} className="min-w-0">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              {spec.maps.length > 1 ? (
                <span aria-hidden="true" className="grid h-5 min-w-5 place-items-center rounded-full bg-surface-3 px-1.5 text-xs font-bold text-muted">{i + 1}</span>
              ) : null}
              {m.caption}
            </p>
            <MapDiagram spec={m.spec} showLetters={false} label={`${m.caption}. ${describeMap(m.spec, false)}`} />
          </div>
        ))}
      </div>
    </figure>
  );
}
