/**
 * One step on the trail: a cloud stepping stone with a round button on it and a label card on the open side.
 * Done steps are filled with their skill colour and carry a tick (and the best score); the next step glows and
 * pulses; every step can be opened (no locks).
 */
import { memo } from 'react';
import { Link } from 'react-router';
import { Check } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { cx, SkillScope } from '@/ui';
import type { NodeStatus } from '../logic/progress';
import type { Pt } from '../logic/geometry';
import { KIND_META } from './kinds';

export interface TrailNodeProps {
  status: NodeStatus;
  at: Pt;
  /** Position along the whole path (1-based) and the total, for the accessible name. */
  step: number;
  total: number;
  onOpen?: (status: NodeStatus) => void;
}

/** A small cloud for the button to stand on (decorative). */
function Stone({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 100 46" className="pointer-events-none absolute left-1/2 top-[52%] w-[104px] -translate-x-1/2" aria-hidden="true">
      <path d="M20 44a16 16 0 0 1-3-31.6A22 22 0 0 1 56 7a16 16 0 0 1 24 9.5A14 14 0 0 1 82 44Z" fill="var(--art-near-cloud-shade)" transform="translate(0 2)" />
      <path
        d="M20 44a16 16 0 0 1-3-31.6A22 22 0 0 1 56 7a16 16 0 0 1 24 9.5A14 14 0 0 1 82 44Z"
        fill={lit ? 'var(--art-near-cloud)' : 'color-mix(in oklab, var(--art-near-cloud) 72%, var(--art-sky-2))'}
      />
    </svg>
  );
}

/** Space between a step's centre and its label card. */
const GAP = 42;

function pctLabel(best: number | null): string | null {
  return best === null ? null : `${Math.round(best * 100)}%`;
}

export const TrailNode = memo(function TrailNode({ status, at, step, total, onOpen }: TrailNodeProps) {
  const { node, state } = status;
  const meta = KIND_META[node.kind];
  const Icon = meta.icon;
  const done = state === 'done';
  const next = state === 'next';
  const labelRight = at.x <= 50;
  const score = pctLabel(status.best);
  const stateText = done ? (score ? `Done, best ${score}` : 'Done') : next ? 'Up next' : 'Not started';
  const disc = next ? 'size-[68px]' : 'size-14';

  return (
    <SkillScope skill={node.skill} className="contents" data-node={node.id} data-state={state}>
      <div className="absolute" style={{ left: `${at.x}%`, top: at.y }} data-node-anchor>
        <Link
          to={node.to}
          onClick={() => onOpen?.(status)}
          aria-label={`Step ${step} of ${total}: ${node.title}. ${meta.label}${node.meta ? `, ${node.meta}` : ''}. ${stateText}.`}
          aria-current={next ? 'step' : undefined}
          className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none"
        >
          <span className="relative block">
            <Stone lit={done || next} />
            {next && (
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-skill/50 animate-pulse-ring" />
            )}
            <span
              className={cx(
                'relative grid place-items-center rounded-full transition-transform duration-200 group-hover:-translate-y-0.5 group-active:scale-95',
                'group-focus-visible:ring-4 group-focus-visible:ring-brand/60',
                disc,
                done || next
                  ? 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-raised'
                  : 'border-2 border-line bg-surface text-skill shadow-card',
                next && 'shadow-glow ring-4 ring-surface/80',
              )}
            >
              <Icon aria-hidden="true" className={next ? 'size-7' : 'size-6'} strokeWidth={2.2} />
              {done && (
                <span className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full border-2 border-surface bg-good text-white shadow-card animate-pop">
                  <Check aria-hidden="true" className="size-3.5" strokeWidth={3.4} />
                </span>
              )}
            </span>
          </span>
        </Link>
        {next && (
          <div
            aria-hidden="true"
            className={cx('pointer-events-none absolute -translate-y-[78%]', labelRight ? 'right-[30px] sm:right-[40px]' : 'left-[30px] sm:left-[40px]')}
          >
            <Mascot mood="wave" size={60} animated />
          </div>
        )}
      </div>

      {/* Label card on the open side of the trail. It spans from the step to the trail's edge (so it can never
          overflow on a phone) and hugs the step, up to 15rem wide. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute flex -translate-y-1/2"
        style={labelRight
          ? { left: `calc(${at.x}% + ${GAP}px)`, right: 12, top: at.y }
          : { right: `calc(${100 - at.x}% + ${GAP}px)`, left: 12, top: at.y, justifyContent: 'flex-end' }}
      >
        <Link
          to={node.to}
          tabIndex={-1}
          onClick={() => onOpen?.(status)}
          className={cx(
            'pointer-events-auto block w-fit min-w-0 max-w-[15rem] rounded-2xl border px-3 py-2 shadow-card backdrop-blur-md transition-colors',
            next ? 'border-skill/50 bg-surface/95' : 'border-line/70 bg-surface/85 hover:bg-surface/95',
            labelRight ? 'text-left' : 'text-right',
          )}
        >
          <span className={cx('flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-skill-ink', !labelRight && 'justify-end')}>
            {next ? 'Up next' : meta.label}
            {done && score && <span className="rounded-full bg-good-soft px-1.5 py-px text-[11px] normal-case tracking-normal text-good-ink tabular">{score}</span>}
          </span>
          <span className="mt-0.5 line-clamp-2 font-display text-[15px] font-bold leading-snug text-ink">{node.title}</span>
          {node.meta && <span className="mt-0.5 block truncate text-xs text-muted">{node.meta}</span>}
        </Link>
      </div>

    </SkillScope>
  );
});
